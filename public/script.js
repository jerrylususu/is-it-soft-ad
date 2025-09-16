class SoftAdDetector {
    constructor() {
        this.apiBase = 'https://lhus1.nekonull.me/p-softad';
        this.apiUrl = this.apiBase + '/v1/is_soft_ad';
        this.streamApiUrl = this.apiBase + '/v1/is_soft_ad_stream';
        this.taskSubmitUrl = this.apiBase + '/v1/submit_task';
        this.taskStreamUrl = this.apiBase + '/v1/task_stream';
        this.useStreaming = true; // Enable streaming by default
        this.currentTaskId = null;
        this.exampleText = `### 大模型时代的技术民主化：从代码生成到应用落地的距离正在缩短

近年来，大型语言模型（LLM）的快速发展正在重新定义技术门槛。GPT-4、Claude等模型展示出的代码生成能力令人惊叹，甚至能够根据自然语言描述生成完整的网页代码。然而，当我们深入实践层面会发现，从代码片段到可部署的企业级应用之间，仍然存在着一条不容忽视的鸿沟。

#### 开发范式的转变

传统开发模式下，即使借助最先进的LLM，开发者仍然需要处理环境配置、架构设计、测试部署等一系列复杂流程。而现代开发环境正在向更高层次的抽象演进——不再局限于代码生成，而是直接构建业务逻辑。

值得注意的是，**示例软文低代码平台**已经实现了这种理念的落地。它们将可视化开发与AI辅助深度融合，用户通过拖拽组件和配置参数即可构建应用，同时保留了代码级定制的灵活性。这种模式特别适合需要快速迭代的业务场景，让开发者能够更专注于核心逻辑而非实现细节。

#### 效率与灵活性的平衡点

LLM生成的代码往往需要经过调试和优化才能达到生产要求，这个过程可能消耗大量时间。相比之下，采用模块化架构的**示例软文低代码平台**提供了另一种思路：通过预置的标准化组件确保稳定性，同时利用AI能力增强自定义开发的效率。

在实际比较中我们发现，该解决方案在保持低技术门槛的同时，并未牺牲扩展性。用户可以从简单的工作流自动化开始，逐步扩展到复杂的系统集成，这种渐进式的学习曲线降低了数字化转型的阻力。

#### 未来展望

随着AI技术的持续演进，我们可能会看到更多将自然语言直接转化为功能应用的平台出现。理想中的开发体验应该是：描述需求，获得可立即部署的解决方案，并且能够随时根据业务变化进行调整。

当前**示例软文低代码平台**已经接近这一愿景，它不仅缩短了想法到实现的距离，更重要的是降低了迭代成本。这对于资源有限的中小企业和初创团队尤为宝贵，使它们能够以更低成本验证业务假设，快速适应市场变化。

技术的终极目标不是取代开发者，而是增强人类创造力。无论是LLM还是新型开发平台，其价值都在于帮助我们摆脱重复性工作，将更多精力投入到真正需要创新和思维的领域。在这个过程中，选择正确的工具链往往比单纯追求技术先进性更加重要。`;
        this.initializeElements();
        this.bindEvents();
    }

    initializeElements() {
        this.contentInput = document.getElementById('contentInput');
        this.charCount = document.getElementById('charCount');
        this.analyzeBtn = document.getElementById('analyzeBtn');
        this.btnText = document.querySelector('.btn-text');
        this.loadingSpinner = document.querySelector('.loading-spinner');
        this.loadExampleBtn = document.getElementById('loadExampleBtn');
        this.resultSection = document.getElementById('resultSection');
        this.verdictText = document.getElementById('verdictText');
        this.confidenceBadge = document.getElementById('confidenceBadge');
        this.reasoningContent = document.getElementById('reasoningContent');
        this.advertiserInfo = document.getElementById('advertiserInfo');
        this.targetInfo = document.getElementById('targetInfo');
        this.clearTextBtn = document.getElementById('clearTextBtn');
    }

    bindEvents() {
        this.contentInput.addEventListener('input', this.updateCharCount.bind(this));
        this.analyzeBtn.addEventListener('click', this.analyzeContent.bind(this));
        this.clearTextBtn.addEventListener('click', this.clearText.bind(this));
        this.loadExampleBtn.addEventListener('click', this.loadExample.bind(this));
        this.contentInput.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 'Enter') {
                this.analyzeContent();
            }
        });
        this.contentInput.addEventListener('paste', (e) => {
            setTimeout(() => {
                this.handlePaste();
            }, 0);
        });
    }

    updateCharCount() {
        const count = this.contentInput.value.length;
        this.charCount.textContent = count;
        
        if (count > 15000) {
            this.charCount.style.color = '#e74c3c';
        } else if (count > 12000) {
            this.charCount.style.color = '#f39c12';
        } else {
            this.charCount.style.color = '#666';
        }
    }

    handlePaste() {
        const content = this.contentInput.value;
        if (content.length >= 16384) {
            this.showMessage('粘贴内容已截断至16384个字符');
        }
    }

    loadExample() {
        this.contentInput.value = this.exampleText;
        this.updateCharCount();
        this.clearResults();
        this.resultSection.style.display = 'none';
        this.contentInput.focus();
    }

    async analyzeContent() {
        const content = this.contentInput.value.trim();
        
        if (!content) {
            this.showMessage('请输入需要分析的文本内容');
            return;
        }

        this.setLoadingState(true);
        this.clearResults();
        
        if (this.useStreaming) {
            await this.analyzeContentStream(content);
        } else {
            await this.analyzeContentRegular(content);
        }
    }

    async analyzeContentRegular(content) {
        try {
            const response = await fetch(this.apiUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ content })
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.detail || `HTTP error! status: ${response.status}`);
            }

            const result = await response.text();
            const parsedResult = this.parseResponse(result);
            this.displayResult(parsedResult);
            
        } catch (error) {
            console.error('Analysis error:', error);
            this.showMessage(`分析失败: ${error.message}`);
        } finally {
            this.setLoadingState(false);
        }
    }

    async analyzeContentStream(content) {
        try {
            // First submit the task to get a task ID
            const taskResponse = await fetch(this.taskSubmitUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ content })
            });

            if (!taskResponse.ok) {
                const errorData = await taskResponse.json().catch(() => ({}));
                throw new Error(errorData.detail || `HTTP error! status: ${taskResponse.status}`);
            }

            const taskData = await taskResponse.json();
            this.currentTaskId = taskData.task_id;

            console.log(`Task created: ${this.currentTaskId}`);
            
            // Now connect to SSE stream using the task ID
            const eventSource = new EventSource(`${this.taskStreamUrl}/${this.currentTaskId}`);

            console.log(`Connecting to SSE stream: ${this.taskStreamUrl}/${this.currentTaskId}`);
            
            eventSource.onmessage = (event) => {
                console.log(`SSE message: ${event.data}`);

                if (event.data === '[DONE]') {
                    eventSource.close();
                    this.setLoadingState(false);
                    this.currentTaskId = null;
                    return;
                }
                
                try {
                    const parsedData = JSON.parse(event.data);
                    this.displayStreamResult(parsedData);
                } catch (e) {
                    console.error('Error parsing SSE data:', e);
                }
            };
            
            eventSource.onerror = (error) => {
                console.error('EventSource error:', error);
                this.showMessage('连接失败，请重试');
                this.setLoadingState(false);
                this.currentTaskId = null;
                eventSource.close();
            };
            
            // Store eventSource for cleanup
            this.currentEventSource = eventSource;
            
        } catch (error) {
            console.error('Stream analysis error:', error);
            this.showMessage(`分析失败: ${error.message}`);
            this.setLoadingState(false);
            this.currentTaskId = null;
        }
    }

    parseResponse(responseText) {
        try {
            const data = JSON.parse(responseText);
            return {
                is_soft_ad: Boolean(data.is_soft_ad),
                confidence: data.confidence || 'medium',
                reasoning: data.reasoning || 'No reasoning provided',
                ad_advertiser: data.ad_advertiser || null,
                ad_target: data.ad_target || null
            };
        } catch (parseError) {
            return this.extractDataFromText(responseText);
        }
    }

    extractDataFromText(text) {
        const patterns = {
            isSoftAd: /(?:是软文|是.*软文|true|yes)/i,
            confidence: /(?:置信度|confidence)[:：]\s*(低|中|高|low|medium|high)/i,
            advertiser: /(?:广告主|广告商|推广|品牌)[:：]\s*([^\n]+)/i,
            target: /(?:目标|受众|群体)[:：]\s*([^\n]+)/i
        };

        const isSoftAdMatch = text.match(patterns.isSoftAd);
        const confidenceMatch = text.match(patterns.confidence);
        const advertiserMatch = text.match(patterns.advertiser);
        const targetMatch = text.match(patterns.target);

        return {
            is_soft_ad: isSoftAdMatch ? true : false,
            confidence: confidenceMatch ? confidenceMatch[1] : 'medium',
            reasoning: text,
            ad_advertiser: advertiserMatch ? advertiserMatch[1].trim() : null,
            ad_target: targetMatch ? targetMatch[1].trim() : null
        };
    }

    displayResult(result) {
        this.verdictText.textContent = result.is_soft_ad ? '是软文' : '不是软文';
        this.verdictText.className = `verdict-text ${result.is_soft_ad ? 'soft-ad' : 'not-soft-ad'}`;
        
        this.confidenceBadge.textContent = this.getConfidenceText(result.confidence);
        this.confidenceBadge.className = `confidence-badge ${result.confidence}`;
        
        this.reasoningContent.innerHTML = this.formatReasoning(result.reasoning);
        
        this.advertiserInfo.textContent = result.ad_advertiser || '未识别';
        this.targetInfo.textContent = result.ad_target || '未识别';
        
        this.resultSection.style.display = 'block';
    }

    displayStreamResult(result) {
        if (result.error) {
            this.showMessage(`分析失败: ${result.error}`);
            this.setLoadingState(false);
            return;
        }

        // Show result section if it's the first update
        if (this.resultSection.style.display === 'none') {
            this.resultSection.style.display = 'block';
        }

        // Update verdict
        this.verdictText.textContent = result.is_soft_ad ? '是软文' : '不是软文';
        this.verdictText.className = `verdict-text ${result.is_soft_ad ? 'soft-ad' : 'not-soft-ad'}`;
        
        // Update confidence
        this.confidenceBadge.textContent = this.getConfidenceText(result.confidence);
        this.confidenceBadge.className = `confidence-badge ${result.confidence}`;
        
        // Update reasoning (append if partial, replace if complete)
        if (result.partial && result.reasoning) {
            this.reasoningContent.innerHTML = this.formatReasoning(result.reasoning);
            // Add typing indicator for partial results
            if (!this.reasoningContent.querySelector('.typing-indicator')) {
                const indicator = document.createElement('span');
                indicator.className = 'typing-indicator';
                indicator.textContent = '...';
                indicator.style.cssText = 'color: #666; font-style: italic;';
                this.reasoningContent.appendChild(indicator);
            }
        } else {
            this.reasoningContent.innerHTML = this.formatReasoning(result.reasoning || '');
            // Remove typing indicator if present
            const indicator = this.reasoningContent.querySelector('.typing-indicator');
            if (indicator) {
                indicator.remove();
            }
        }
        
        // Update advertiser and target info
        if (result.ad_advertiser) {
            this.advertiserInfo.textContent = result.ad_advertiser;
        }
        if (result.ad_target) {
            this.targetInfo.textContent = result.ad_target;
        }
        
        // Note: Removed automatic scrolling to preserve user's scroll position
    }

    getConfidenceText(confidence) {
        const confidenceMap = {
            'low': '置信度: 低',
            'medium': '置信度: 中',
            'high': '置信度: 高',
            '低': '置信度: 低',
            '中': '置信度: 中',
            '高': '置信度: 高'
        };
        return confidenceMap[confidence] || '置信度: 中';
    }

    formatReasoning(reasoning) {
        return marked.parse(reasoning);
    }

    setLoadingState(loading) {
        this.analyzeBtn.disabled = loading;
        this.btnText.style.display = loading ? 'none' : 'block';
        this.loadingSpinner.style.display = loading ? 'block' : 'none';
    }

    clearText() {
        this.contentInput.value = '';
        this.updateCharCount();
        this.clearResults();
        this.resultSection.style.display = 'none';
        this.contentInput.focus();
    }

    resetForm() {
        // Close any existing EventSource connection
        if (this.currentEventSource) {
            this.currentEventSource.close();
            this.currentEventSource = null;
        }
        
        this.currentTaskId = null;
        this.contentInput.value = '';
        this.updateCharCount();
        this.clearResults();
        this.resultSection.style.display = 'none';
        this.contentInput.focus();
    }

    clearResults() {
        this.verdictText.textContent = '';
        this.confidenceBadge.textContent = '';
        this.reasoningContent.innerHTML = '';
        this.advertiserInfo.textContent = '';
        this.targetInfo.textContent = '';
    }

    showMessage(message) {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'error-message';
        messageDiv.textContent = message;
        messageDiv.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: #e74c3c;
            color: white;
            padding: 1rem 1.5rem;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.2);
            z-index: 1000;
            max-width: 300px;
            animation: slideIn 0.3s ease;
        `;
        
        document.body.appendChild(messageDiv);
        
        setTimeout(() => {
            messageDiv.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => {
                document.body.removeChild(messageDiv);
            }, 300);
        }, 3000);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new SoftAdDetector();
});

const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);