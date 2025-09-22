class SoftAdDetector {
    constructor() {
        this.apiBase = 'https://lhus1.nekonull.me/p-softad';
        this.taskSubmitUrl = this.apiBase + '/v1/submit_task';
        this.taskStreamUrl = this.apiBase + '/v1/task_stream';
        this.useStreaming = true; // Enable streaming by default
        this.currentTaskId = null;
        this.levelsList = null;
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
        this.displayLevelsList(); // Show levels on page load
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
        this.levelsList = document.getElementById('levelsList');
        this.progressSection = document.getElementById('progressSection');
        this.progressFill = document.querySelector('.progress-fill');
        this.countdownText = document.getElementById('countdownText');
        this.countdownInterval = null;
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
        this.displayLevelsList(); // Reset levels to normal state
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
        this.displayLevelsList(); // Reset levels to normal state when starting new analysis
        
        // Show progress bar and start countdown
        this.progressSection.style.display = 'block';
        this.resultSection.style.display = 'none';
        this.progressFill.style.width = '0%';
        this.startCountdown();
        
        await this.analyzeContentStream(content);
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
            this.progressSection.style.display = 'none';
            this.stopCountdown();
            this.currentTaskId = null;
        }
    }

    parseResponse(responseText) {
        try {
            const data = JSON.parse(responseText);
            return {
                level: data.level || 0,
                level_name: data.level_name || '无推广',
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
            level: /(?:等级|级别|level)[:：]\s*(\d)/i,
            confidence: /(?:置信度|confidence)[:：]\s*(低|中|高|low|medium|high)/i,
            advertiser: /(?:广告主|广告商|推广|品牌)[:：]\s*([^\n]+)/i,
            target: /(?:目标|受众|群体)[:：]\s*([^\n]+)/i
        };

        const levelMatch = text.match(patterns.level);
        const confidenceMatch = text.match(patterns.confidence);
        const advertiserMatch = text.match(patterns.advertiser);
        const targetMatch = text.match(patterns.target);

        const level = levelMatch ? parseInt(levelMatch[1]) : 0;

        return {
            level: level,
            level_name: this.getLevelName(level),
            confidence: confidenceMatch ? confidenceMatch[1] : 'medium',
            reasoning: text,
            ad_advertiser: advertiserMatch ? advertiserMatch[1].trim() : null,
            ad_target: targetMatch ? targetMatch[1].trim() : null
        };
    }

    displayResult(result) {
        this.verdictText.textContent = result.level_name;
        this.verdictText.className = `verdict-text level-${result.level}`;
        
        this.confidenceBadge.textContent = this.getConfidenceText(result.confidence);
        this.confidenceBadge.className = `confidence-badge ${result.confidence}`;
        
        this.reasoningContent.innerHTML = this.formatReasoning(result.reasoning);
        
        // Display levels list with identified level highlighted
        this.displayLevelsList(result.level);
        
        // Hide advertiser and target info if level is 0
        const detailGrid = document.querySelector('.detail-grid');
        if (result.level === 0) {
            detailGrid.style.display = 'none';
        } else {
            detailGrid.style.display = 'grid';
            this.advertiserInfo.textContent = result.ad_advertiser || '未识别';
            this.targetInfo.textContent = result.ad_target || '未识别';
        }
        
        this.resultSection.style.display = 'block';
    }

    displayStreamResult(result) {
        if (result.error) {
            this.showMessage(`分析失败: ${result.error}`);
            this.setLoadingState(false);
            return;
        }

        // Hide progress bar and stop countdown when streaming starts
        if (this.progressSection.style.display === 'block') {
            this.progressSection.style.display = 'none';
            this.stopCountdown();
        }

        // Show result section if it's the first update
        if (this.resultSection.style.display === 'none') {
            this.resultSection.style.display = 'block';
        }

        // Update verdict
        this.verdictText.textContent = result.level_name;
        this.verdictText.className = `verdict-text level-${result.level}`;
        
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
        
        // Update levels list when level is determined
        if (result.level !== undefined) {
            this.displayLevelsList(result.level);
        }
        
        // Update advertiser and target info, hide if level is 0
        const detailGrid = document.querySelector('.detail-grid');
        if (result.level === 0) {
            detailGrid.style.display = 'none';
        } else {
            detailGrid.style.display = 'grid';
            if (result.ad_advertiser) {
                this.advertiserInfo.textContent = result.ad_advertiser;
            }
            if (result.ad_target) {
                this.targetInfo.textContent = result.ad_target;
            }
        }
        
        // Note: Removed automatic scrolling to preserve user's scroll position
    }

    getLevelName(level) {
        const levelNames = {
            0: '无推广',
            1: '轻度植入',
            2: '明确广告',
            3: '隐蔽软文',
            4: '恶意误导'
        };
        return levelNames[level] || '未知';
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

    displayLevelsList(identifiedLevel = null) {
        const levelDefinitions = [
            {
                level: 0,
                name: '无推广',
                description: '纯粹信息/观点分享',
                characteristics: '文章内容完全基于事实、经验或独立观点进行阐述。不存在任何形式的产品、品牌、服务或机构的推介。',
                purpose: '提供价值、分享知识、表达观点、引发讨论。',
                keywords: '我个人觉得、据XX数据显示、一般来说、试用了好几款',
                example: '一篇客观评测不同品牌空气炸锅的文章，结论是没有绝对第一，各有优劣。'
            },
            {
                level: 1,
                name: '轻度植入',
                description: '内容为主，推广为辅',
                characteristics: '文章核心是提供有价值的内容（如攻略、教程、知识科普），推广信息作为内容的一部分自然出现，并非文章首要目标。',
                purpose: '以优质内容建立信任，间接提升品牌好感或产品认知。',
                keywords: '我自己在用、搭配XX产品效果更好、这里推荐一个我常用的',
                example: '一篇详细的《新手露营必备清单》攻略，在"炊具"部分提到"我用的XX品牌的炉头，很轻便耐用"，并附上链接。'
            },
            {
                level: 2,
                name: '明确广告',
                description: '告知式推广',
                characteristics: '文章的核心目的就是推广，且开宗明义或明确告知读者此为广告、合作内容。内容围绕产品/品牌的优点展开，但意图公开透明。',
                purpose: '直接进行产品宣传、品牌曝光或获取销售线索。',
                keywords: '本文为品牌合作、广告、赞助、感谢XX品牌提供',
                example: '标题为《XX品牌全新一代手机体验报告》的合作文章，开头明确标注"合作出品"。'
            },
            {
                level: 3,
                name: '隐蔽软文',
                description: '伪装式推广',
                characteristics: '文章的核心目的是推广，但故意模仿Level 0或Level 1的内容形式，试图隐藏其商业意图，让读者在无戒备心理下接受营销信息。',
                purpose: '在读者未察觉的情况下影响其心智或行为，规避广告审查。',
                keywords: '通篇以"小编亲测"、"朋友推荐"、"最近爆火"等第三方或亲身经历的口吻叙述，回避"广告"标识',
                example: '一篇以《震惊！25岁女生体检出结节，医生建议她换掉这件日常用品》为标题的文章，内容实则为某品牌净水器的广告。'
            },
            {
                level: 4,
                name: '恶意误导',
                description: '虚假/欺诈性信息',
                characteristics: '在Level 3的基础上，不仅隐藏意图，还包含无法证实的虚假数据、捏造的用户案例、夸大甚至欺诈性的宣传',
                purpose: '通过欺骗手段实现转化或销售。',
                keywords: '百分百有效、独家内部渠道、稳赚不赔、几天见效、彻底根治',
                example: '一篇伪装成养生科普的文章，宣传某种未经科学验证的保健品能"根治糖尿病"。'
            }
        ];

        let levelsHTML = '';
        levelDefinitions.forEach(levelDef => {
            const isIdentified = identifiedLevel !== null && levelDef.level === identifiedLevel;
            const levelId = `level-${levelDef.level}`;
            
            levelsHTML += `
                <div class="level-item ${isIdentified ? 'identified' : ''} ${identifiedLevel !== null && !isIdentified ? 'grayed-out' : ''}">
                    <div class="level-header" onclick="toggleLevel('${levelId}')">
                        <div class="level-title">
                            <span class="level-number">Level ${levelDef.level}</span>
                            <span class="level-name">${levelDef.name}</span>
                            ${isIdentified ? '<span class="identified-badge">识别结果</span>' : ''}
                        </div>
                        <span class="toggle-icon" id="${levelId}-icon">▼</span>
                    </div>
                    <div class="level-content" id="${levelId}">
                        <div class="level-description">
                            <strong>描述：</strong>${levelDef.description}
                        </div>
                        <div class="level-characteristics">
                            <strong>特征：</strong>${levelDef.characteristics}
                        </div>
                        <div class="level-purpose">
                            <strong>目的：</strong>${levelDef.purpose}
                        </div>
                        <div class="level-keywords">
                            <strong>判断关键词：</strong>${levelDef.keywords}
                        </div>
                        <div class="level-example">
                            <strong>示例：</strong>${levelDef.example}
                        </div>
                    </div>
                </div>
            `;
        });

        this.levelsList.innerHTML = levelsHTML;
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
        this.displayLevelsList(); // Reset levels to normal state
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
        this.displayLevelsList(); // Reset levels to normal state
        this.contentInput.focus();
    }

    clearResults() {
        this.verdictText.textContent = '';
        this.confidenceBadge.textContent = '';
        this.reasoningContent.innerHTML = '';
        this.advertiserInfo.textContent = '';
        this.targetInfo.textContent = '';
        // Reset detail grid visibility
        const detailGrid = document.querySelector('.detail-grid');
        if (detailGrid) {
            detailGrid.style.display = 'grid';
        }
    }

    startCountdown() {
        let timeLeft = 30;
        let startTime = Date.now();
        this.countdownText.textContent = timeLeft;
        
        this.countdownInterval = setInterval(() => {
            const elapsed = Date.now() - startTime;
            const progress = Math.min((elapsed / 30000) * 100, 100);
            this.progressFill.style.width = `${progress}%`;
            
            const newTimeLeft = Math.max(30 - Math.floor(elapsed / 1000), 0);
            if (newTimeLeft !== timeLeft) {
                timeLeft = newTimeLeft;
                this.countdownText.textContent = timeLeft;
            }
            
            if (progress >= 100) {
                clearInterval(this.countdownInterval);
                this.countdownInterval = null;
            }
        }, 50); // Update every 50ms for smooth animation
    }
    
    stopCountdown() {
        if (this.countdownInterval) {
            clearInterval(this.countdownInterval);
            this.countdownInterval = null;
        }
        this.progressFill.style.width = '100%';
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

// Global function for toggling level content
function toggleLevel(levelId) {
    const content = document.getElementById(levelId);
    const icon = document.getElementById(levelId + '-icon');
    
    if (content.style.display === 'none' || content.style.display === '') {
        content.style.display = 'block';
        icon.textContent = '▼';
        icon.style.transform = 'rotate(0deg)';
    } else {
        content.style.display = 'none';
        icon.textContent = '▶';
        icon.style.transform = 'rotate(-90deg)';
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