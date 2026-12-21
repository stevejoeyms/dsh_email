# DSH 个人商务邮件助手｜离线方法索引

> 插件 0.2.1 的 [29 篇配置与节点核对表](METHOD-ROUTING.md) 可直接跳转到每篇。精简版用于理解和执笔，节点细则用于专项任务，完整版保留依据和例外。更新方法时请按 [发布步骤](../README.md) 重新校验。

MVP v1.1 · 适用于中文和英文。迁移时保留本文件与同级 `methodology/` 目录。按任务读取下列链接的本地正文。模型无法读文件时，将所选正文连同本次材料提供给它。规则可离线使用，示例邮件均为虚构，模型效果尚待实测。

**成功标准**。收件人能据邮件准确说出发生了什么、哪些还没定、谁需要做什么。用户没有因润色多承担或少承担一项义务。只有原本需要行动的邮件才要求行动信息。

只处理用户主动提供且允许使用的文本。无需搜索、访问邮箱、读取其他任务或依赖某个模型。不要声称核验了附件、外部审批记录、合同效力或真实发送状态。未获企业授权时只用虚构或获准的测试材料。

不要把检查表、方法名或内部推理写进邮件。需要解释时，给出一句可核对的依据和影响。以下是判断顺序，无需每步独立调用模型。

**统一用语**。下列词在各篇含义相同；原稿、草稿、待审稿与当前稿同义。

- **材料**：用户本次提供并获准使用的文本，包括要求、会议纪要、往来邮件链和业务文件。
- **依据**：判断对错时可核对的凭据，包括材料、用户确认的答复与更正、已选的术语约定。
- **当前稿**：正在撰写、修改或审核的最新一版主题和正文。
- **问题**：已证实存在冲突、遗漏或足以导致误解的文字。**疑点**：即待确认项，有具体且有影响的歧义，现有依据无法裁定。
- **简单回复**：只需确认、致谢或一句答复，不含待答问题、承诺、数字或期限的邮件。
- **选区**：用户在当前稿中指定只允许修改的那部分文字。

## 先找到这次要解决的问题

| 看起来相近的任务 | 应该先看什么 | 何时再多读一篇 |
|---|---|---|
| 数字、条件或前后表述对不上 | [事实台账](methodology/shared/facts.md)核对主体、数值、时间和条件 | 即使数字全对，结论仍可能越界。遇到样本推广、归因、验收和方案成效，再查[论证核查](methodology/shared/argument.md) |
| 内容杂乱、重点不明 | 多事项先[分类归纳](methodology/write/grouping.md)，再用 [MECE](methodology/write/mece.md) 查重补漏 | 论据支持什么观点看[金字塔原理](methodology/write/pyramid.md)，读者先看什么看 [SCQA与行文顺序](methodology/write/scqa.md) |
| 客户催办、拒绝、公开纠错 | [受众与面子威胁（FTA）](methodology/shared/fta.md)判断关系压力，不改变授权或期限 | 跨语言误读看 [跨文化表达与英语作为商务通用语（BELF）](methodology/shared/belf.md)。涉及马来西亚、新加坡、泰国或香港、日本的具体惯例时看[东南亚往来](methodology/shared/southeast-asia.md)和[请求、称呼、改期与表态](methodology/shared/market-communication.md) |
| 用户觉得“不像我” | [风格提取](methodology/style/extraction.md)区分稳定习惯和单次需求 | 如果调整改了期限、责任或立场，回到[意图与改写权限](methodology/shared/intent.md)，不得从这类变化学习风格 |

## Shared

- 先还原事实和要求。依次看 [材料与邮件链](methodology/shared/sources.md) → [意图与改写权限](methodology/shared/intent.md) → [事实台账](methodology/shared/facts.md)。先记录疑点。撰写时确定目的和写法后再判断是否要问，审核时把疑点随结果呈现。两者均按 [缺口与澄清](methodology/shared/clarification.md) 处理。
- 按本次情境选用 [受众与面子威胁（FTA）](methodology/shared/fta.md)、[跨文化表达与英语作为商务通用语（BELF）](methodology/shared/belf.md)、[商务留痕](methodology/shared/business.md)。表达质量统一按 [7Cs](methodology/shared/7cs.md) 检查。

- 涉及跨市场沟通时，先看[请求、称呼、改期与表态](./methodology/shared/market-communication.md)的国际通用一节，再按具体问题查该篇的各国小节、[东南亚往来](./methodology/shared/southeast-asia.md)（马来西亚、新加坡为重点）或[日期、排期与金额](methodology/shared/market-conventions.md)。仅有地区信息不触发提问或风险提示。

## Write

1. 用共用规则还原要求，再按 [读者与内容规划](methodology/write/content.md) 决定写什么，按 [SCQA与行文顺序](methodology/write/scqa.md) 决定先说什么。
2. 多事项或复杂论证按需用 [分类归纳](methodology/write/grouping.md) → [MECE](methodology/write/mece.md) → [金字塔原理](methodology/write/pyramid.md)。简单回复可跳过。
3. 只问影响成稿的问题。信息足够后用 [成稿与双向核对](methodology/write/draft.md) 交付一版，默认不附审核。后续按 [修改与重试](methodology/write/revision.md) 处理。

## Review

- 独立审核与内嵌审核都使用共用规则。[多维审核](methodology/review/dimensions.md) → [证据与风险判定](methodology/review/evidence.md) → [问题合并与呈现](methodology/review/findings.md)。问题与待确认项一次给出，未要求修改就停。
- 用户要求修改时，按 [选择性改稿](methodology/review/apply.md) → [成稿与双向核对](methodology/write/draft.md) 给出候选稿，等待用户决定。

## Style

- [样本清洗](methodology/style/samples.md) → [风格提取](methodology/style/extraction.md) → [示例去事实化](methodology/style/examples.md)。业务邮件本身不触发学习。
- 可按撰写流程进行 [试写与调整](methodology/style/trial.md)，偏好交用户确认。

## Execution

[模型指令](methodology/execution/instructions.md) · [程序校验](methodology/execution/checks.md)

## 维护与验证

每个方法只在对应文件维护，跨模块用相对链接引用。执行时按需读取正文，文末来源仅供维护者回查。可选资料包括[来源与取舍](./METHODOLOGY-SOURCES.md)、[离线验收样例](./METHODOLOGY-CASES.md)和 [A/B 验证计划](./AB-TEST-TODO.md)。这些文件不参与日常执行。
