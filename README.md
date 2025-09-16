# 软文检测器 (Soft Ad Detector)

基于 AI 技术的智能软文识别工具，帮助用户快速识别隐蔽的商业推广内容。

## 🌟 功能特性

- **智能检测**: 使用先进的 AI 模型分析文本内容，识别是否为软文
- **实时分析**: 支持流式响应，实时显示分析结果
- **多维度评估**: 从商业意图、内容客观性、结构伪装性等多个维度进行分析
- **置信度评估**: 提供低、中、高三个级别的置信度评估
- **广告主识别**: 自动识别潜在的广告主和目标人群
- **响应式设计**: 支持桌面和移动设备访问
- **简洁易用**: 界面简洁，操作直观

## 📁 项目结构

```
is-it-soft-ad/
├── main.py              # FastAPI 后端服务器
├── script.js            # 前端 JavaScript 逻辑
├── index.html           # 前端页面
├── style.css            # 样式文件
└── prompt.json          # AI 提示词配置
```

## 🚀 快速开始

### 环境要求

- Python 3.11
- uv (Python 包管理器)
- Node.js (用于前端依赖)
- OpenAI API Key

### 安装依赖

```bash
uv sync
```

### 配置环境变量

参见 .env.example


### 启动服务

```bash
# 使用 uv 启动后端服务
uv run python main.py

# 服务将在 http://localhost:8000 启动
```

访问 `http://localhost:8000` 即可使用软文检测器。

## 🔧 技术栈

### 后端
- **FastAPI**: 现代化的 Python Web 框架
- **OpenAI API**: AI 文本分析能力
- **GCRA 算法**: 请求速率限制
- **Uptrace**: 性能监控和可观测性

### 前端
- **原生 JavaScript**: 纯 JavaScript 实现的前端逻辑
- **CSS3**: 现代化的样式设计
- **Marked.js**: Markdown 解析库
- **Server-Sent Events (SSE)**: 实时数据流传输

## 📊 API 接口

### 主要端点

- `POST /v1/submit_task` - 提交分析任务
- `GET /v1/task_stream/{task_id}` - 获取分析结果流
- `GET /` - 主页
- `GET /health` - 健康检查

### 请求示例

```javascript
// 提交任务
const response = await fetch('/v1/submit_task', {
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
    },
    body: JSON.stringify({
        content: '需要分析的文本内容...'
    })
});

// 获取任务ID后连接到流
const eventSource = new EventSource(`/v1/task_stream/${taskId}`);
```

## 🛡️ 速率限制

- **请求限制**: 30 次/分钟，最大突发 5 次
- **字符限制**: 1,000,000 字符/分钟
- 使用 GCRA 算法实现精确的速率控制

## 📝 分析维度

系统从以下维度分析文本是否为软文：

1. **商业意图与上下文分析**
   - 品牌提及是否为必要背景信息
   - 是否存在明显的推广倾向
   - 是否试图影响消费决策

2. **内容客观性分析**
   - 是否以推广为核心目的
   - 是否只陈述优点而回避缺点
   - 是否使用大量主观性赞美词汇

3. **结构伪装性分析**
   - 是否为"伪装-转折-推广"模式
   - 结尾是否有明确的行动号召

4. **来源与披露分析**
   - 是否明确标注广告性质
   - 发布者身份是否可疑

## 🎯 使用场景

- **内容审核**: 帮助编辑识别隐蔽的商业推广内容
- **学术研究**: 分析媒体内容中的商业影响因素
- **个人使用**: 识别网络文章中的软文内容
- **教育用途**: 培养批判性思维和媒体素养

## 🤝 贡献指南

欢迎提交 Issue 和 Pull Request！

1. Fork 本仓库
2. 创建功能分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 创建 Pull Request

## 📄 许可证

本项目采用 MIT 许可证 - 查看 [LICENSE](LICENSE) 文件了解详情。

## 🔗 相关链接

- [源代码](https://github.com/jerrylususu/is-it-soft-ad)
- [问题反馈](https://github.com/jerrylususu/is-it-soft-ad/issues)

## 🙏 致谢

感谢所有为本项目做出贡献的开发者和用户。

---

**免责声明**: 本工具仅作为辅助分析工具使用，分析结果仅供参考，不构成专业的法律或商业建议。