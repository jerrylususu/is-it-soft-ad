from dotenv import load_dotenv
load_dotenv()


import json
import toml
import os
import time
import uuid
from datetime import datetime, timedelta
from typing import Dict, Optional

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel
import openai
from partial_json_parser import loads, Allow
import asyncio
import uptrace
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor

uptrace.configure_opentelemetry(
    # DSN will be read from UPTRACE_DSN environment variable
    service_name=os.getenv("OTEL_SERVICE_NAME", "myservice"),
    service_version=os.getenv("OTEL_SERVICE_VERSION", "1.0.0"),
    deployment_environment=os.getenv("DEPLOYMENT_ENVIRONMENT", "production"),
)

app = FastAPI(title="Soft Ad Detection API", version="1.0.0")

FastAPIInstrumentor.instrument_app(app)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


from ratelimit import limits, sleep_and_retry

# Rate limiters
@sleep_and_retry
@limits(calls=1000000, period=60)  # 1M characters per minute
def check_character_rate_limit(content_length: int = 1):
    return True

@sleep_and_retry
@limits(calls=30, period=60)  # 30 requests per minute
def check_request_rate_limit():
    return True

# In-memory task storage
task_storage: Dict[str, Dict] = {}


class ContentRequest(BaseModel):
    content: str


class TaskSubmissionRequest(BaseModel):
    content: str


class TaskSubmissionResponse(BaseModel):
    task_id: str
    message: str


class SoftAdResponse(BaseModel):
    level: int
    level_name: str
    confidence: str
    reasoning: str
    ad_advertiser: Optional[str] = None
    ad_target: Optional[str] = None


def get_level_name(level: int) -> str:
    level_names = {
        0: "无推广",
        1: "轻度植入",
        2: "明确广告",
        3: "隐蔽软文",
        4: "恶意误导"
    }
    return level_names.get(level, "未知")


def load_prompt():
    try:
        with open("prompt.toml", "r", encoding="utf-8") as f:
            prompt_data = toml.load(f)
            return prompt_data["prompt"]["system"], prompt_data["prompt"]["before_text"], prompt_data["prompt"]["after_text"]
    except:
        return "你是一个资深的媒体编辑和事实核查员。", "", ""


@app.post("/v1/submit_task")
async def submit_task(request: Request, task_request: TaskSubmissionRequest):
    content_length = len(task_request.content)
    
    # Check request count rate limit (30 per minute)
    try:
        check_request_rate_limit()
    except Exception as e:
        raise HTTPException(status_code=429, detail=f"Request rate limit exceeded (30/minute). {str(e)}")
    
    # Check character count rate limit (1M per minute)
    try:
        for _ in range(content_length):
            check_character_rate_limit()
    except Exception as e:
        raise HTTPException(status_code=429, detail=f"Character rate limit exceeded (1M/minute). {str(e)}")
    
    task_id = str(uuid.uuid4())
    
    # Store task data
    task_storage[task_id] = {
        "content": task_request.content,
        "status": "pending",
        "created_at": time.time()
    }
    
    return TaskSubmissionResponse(
        task_id=task_id,
        message="Task submitted successfully"
    )


@app.get("/v1/task_stream/{task_id}")
async def stream_task_result(task_id: str):
    if task_id not in task_storage:
        raise HTTPException(status_code=404, detail="Task not found")
    
    task_data = task_storage[task_id]
    system_prompt, before_text, after_text = load_prompt()
    full_prompt = f"{before_text}\n\n{task_data['content']}\n\n{after_text}"
    
    # Update task status
    task_data["status"] = "processing"
    
    async def generate_task_stream():
        try:
            client = openai.OpenAI(
                base_url=os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1"),
                api_key=os.getenv("OPENAI_API_KEY", "your-api-key-here")
            )
            
            response = client.chat.completions.create(
                model=os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": full_prompt}
                ],
                temperature=0,
                stream=True
            )
            
            accumulated_text = ""
            in_json_block = False
            json_content = ""
            
            for chunk in response:
                if chunk.choices and len(chunk.choices) > 0 and chunk.choices[0].delta.content is not None:
                    content = chunk.choices[0].delta.content
                    accumulated_text += content
                    
                    # Check if we're entering a JSON code block
                    if "```json" in accumulated_text and not in_json_block:
                        in_json_block = True
                        json_start = accumulated_text.find("```json") + 7
                        json_content = accumulated_text[json_start:]
                    elif in_json_block:
                        json_content += content
                        
                        # Try to parse the partial JSON
                        try:
                            # Remove trailing ``` if present
                            clean_json = json_content
                            if clean_json.endswith("```"):
                                clean_json = clean_json[:-3]
                            
                            # Parse partial JSON
                            partial_data = loads(clean_json, Allow.ALL)

                            # Convert to SoftAdResponse format
                            level = partial_data.get("level", 0)
                            stream_response = {
                                "level": level,
                                "level_name": get_level_name(level),
                                "confidence": partial_data.get("confidence", "medium"),
                                "reasoning": partial_data.get("reasoning", ""),
                                "ad_advertiser": partial_data.get("ad_advertiser"),
                                "ad_target": partial_data.get("ad_target"),
                                "partial": True
                            }
                            

                            yield f"data: {json.dumps(stream_response, ensure_ascii=False)}\n\n"

                            # VERY HACKY BUT WITHOUT IT THE SSE WONT WORK...???
                            await asyncio.sleep(0.001)
                            
                        except:
                            print("Error in streaming")
                            pass
            
            # Send final complete response
            try:
                # Extract final JSON from accumulated text
                final_text = accumulated_text.strip()
                if final_text.startswith("```json"):
                    final_text = final_text[7:]
                if final_text.startswith("```"):
                    final_text = final_text[3:]
                if final_text.endswith("```"):
                    final_text = final_text[:-3]
                final_text = final_text.strip()
                
                final_data = json.loads(final_text)
                level = final_data.get("level", 0)
                final_response = {
                    "level": level,
                    "level_name": get_level_name(level),
                    "confidence": final_data.get("confidence", "medium"),
                    "reasoning": final_data.get("reasoning", "No reasoning provided"),
                    "ad_advertiser": final_data.get("ad_advertiser"),
                    "ad_target": final_data.get("ad_target"),
                    "partial": False
                }
                
                yield f"data: {json.dumps(final_response, ensure_ascii=False)}\n\n"
                
            except json.JSONDecodeError:
                # Fallback for non-JSON responses
                fallback_response = {
                    "level": 0,
                    "level_name": "无推广",
                    "confidence": "medium",
                    "reasoning": accumulated_text,
                    "ad_advertiser": None,
                    "ad_target": None,
                    "partial": False
                }
                yield f"data: {json.dumps(fallback_response, ensure_ascii=False)}\n\n"
            
            # Remove task from storage when complete
            del task_storage[task_id]
            yield "data: [DONE]\n\n"
            
        except Exception as e:
            # Remove task from storage even on error
            if task_id in task_storage:
                del task_storage[task_id]
            
            import traceback
            traceback.print_exc()

            error_response = {
                "error": str(e),
                "partial": False
            }
            yield f"data: {json.dumps(error_response, ensure_ascii=False)}\n\n"
            yield "data: [DONE]\n\n"
    
    return StreamingResponse(
        generate_task_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Headers": "*",
        }
    )


@app.get("/")
async def serve_index():
    return FileResponse("public/index.html")

@app.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.utcnow().isoformat()}

# Mount static files at root to serve all files from public directory
app.mount("/static", StaticFiles(directory="public"), name="static")

# Create individual routes for static files to serve them from root
@app.get("/script.js")
async def serve_script():
    return FileResponse("public/script.js", media_type="application/javascript")

@app.get("/style.css")
async def serve_style():
    return FileResponse("public/style.css", media_type="text/css")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
