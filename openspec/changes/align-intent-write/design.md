## Context
现有撰写：Home 输入 → engine understand（可能产生 clarify 问题）→ 无问题自动 write。用户确认的新行为要求多轮对齐、理解先行展示、显式点击才生成，且对齐模式须隔离现有「无问题自动出稿」分支。参考「立」：访谈每轮最多 3 问、快捷选项不阻塞自由输入、显式动作才产出版本、旧结果不覆盖新输入。

## Goals / Non-Goals
- Goals：多轮对话推进、每轮维护 Brief、理解展示与成稿解耦、生成只认最新有效 Brief、跨邮件隔离、可恢复。
- Non-Goals：固定轮数/固定字段表；自动成稿；改动直接写与 Review。

## Decisions
1. **新增独立 prompt 动作 `align`，不复用 understand。** understand 的契约是「可安全成稿则 questions 为空」，与对齐模式「先展示理解、等用户点击」冲突。align 输出 `{saying, questions[{q, options[{label, isDefault?}]}], brief|null, ready}`：saying 首轮为困惑点、后续为简短承接；questions ≤3，每题 2–4 选项至多一个默认；ready=true 时必须给出 brief `{purpose, audienceAction, approach, facts[], undecided[]}`。解析层严格校验（package/prompts.js 的 parse），非法走既有有限重试。
2. **状态挂在 Task.align（可选字段）。** `{turns, brief, briefVersion, epoch, state: 'talking'|'ready'|'generating'}`。每发出一轮对话 epoch+1；模型结果落盘前校验 epoch 与 runId，未变才接受，防止旧请求覆盖新理解（沿用 engine 既有 runId 守卫）。用户在 ready 后发新消息：brief 作废（state 回 talking、briefVersion+1 留痕）、生成按钮禁用，直到新一轮 ready。
3. **生成只走显式动作。** `generateFromAlign` 校验 state=ready 且 brief 为当前版本后，把 Brief 作为带来源标记的补充（区分策略选择与用户事实）注入上下文再调既有 write；成功生成恰好一份草稿，失败保留同一 Brief 可重试。manual complexity（简单/复杂）沿用手动优先规则。
4. **结构化通道沿用现有 JSON 约定**（与 understand/review 一致），不引入「立」的围栏信封；模型输出仍是纯 JSON 对象。
5. **界面由前端子代理按此契约实施**：Home 提供「直接输出 / 引导模式」切换（保留输入）；Workspace 对齐区（气泡、问题卡含【默认】标记、选项点选与自由输入合并发送、理解卡、生成按钮、ready 后保留输入框）。视觉沿用现有语言：ui.tsx 的 Btn/Menu 与现有 clarify 选项样式、wash/accent 色、12–15px 字号与既有圆角，不引入新的装饰、动效或布局体系。

## Acceptance Criteria
- AC-A01 直接写与 RC4 一致：默认路径 understand→clarify/write 不变，既有测试全过。
- AC-A02 首次信息充分：直接展示理解，展示前无 write 请求；点击生成前不产生撰写请求。
- AC-A03 多轮推进：按默认/快捷回复（1A 2B）/自由补充均只推进对话；追问不重复已答；默认项不含日期/批准/赔偿/责任等承诺事实。
- AC-A04 理解可改：展示后继续纠正使旧 Brief 失效不可生成，最新理解正确反映更正。
- AC-A05 单次成稿与恢复：点击生成只出一份草稿；重开任务、失败重试、跨邮件隔离成立，后续复审沿用最新意图。
- AC-A06 简单与复杂邮件分别验证（手动复杂度优先）。

## Risks / Trade-offs
- 模型可能过早 ready 或重复追问：prompt 明示就绪判据与「已答不重复」，解析层不做语义兜底；靠真实模型小规模验证（verification.md 记录）。
- 对话轮数无上限：靠「无新关键问题即展示理解」收敛；用户可随时切换直接写（保留输入）。

## Migration / Rollback
Task.align 为新增可选字段，旧任务兼容。回滚即还原相关文件；已存 align 状态的任务在旧代码下被忽略。
