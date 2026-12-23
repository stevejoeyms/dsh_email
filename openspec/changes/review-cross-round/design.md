## Context
现有跨轮材料：Task.confirmed（回答事实）、supplements（备注）、previousReviews（历次完整 Review，仅 engine 在新审核时归档，未传给 judge）。contextFor 传 answers/confirmed/supplements；judge 只看 candidates 与当前稿。

## Goals / Non-Goals
- Goals：五态可区分、可迁移、可传给 judge；复审不重复追问已关闭决定；变化时说明原因。
- Non-Goals：语义级问题身份识别（签名为文本规范化，与 dedupe 变更的解析层 norm 一致）；跨邮件共享。

## Decisions
1. **签名**：`sig = norm(problem) + '|' + quote.trim()`，norm 与 package/prompts.js 解析层同规则（去空白、尾标点、小写），在 context.ts 复制实现并注释同步点。引文为空的遗漏以问题文本为签名。
2. **状态结构**：`Task.issueHistory?: { sig, problem, quote, state, versionId, updatedAt, reason? }[]`，state ∈ answered | modified | resolved | kept | skipped。按 sig 唯一，上限 100 条（按 updatedAt 淘汰最旧 resolved）。
3. **迁移规则**（纯函数 transitionIssueHistory，事件驱动）：
   - 回答事实（ReviewPanel.answer 产生 answerFact）→ answered；清回答 → 删除该条。
   - 勾选并应用审核修改稿（engine.acceptProposal，source=审核修改稿）→ 被选问题转 modified。
   - keep 类选项被选（effect='keep'）→ kept。
   - 回答为 skip → skipped（临时）。
   - 新一轮审核完成（engine review 分支）：history 中 answered/modified/kept 条目的 sig 不在新 issues 中 → answered/modified 转 resolved，kept 保持；skipped 不在新 issues 中保持 skipped。sig 再次出现 → 保留原状态并更新 versionId（judge 已说明复现原因）。
4. **judge 输入**：engine 在 review 请求 input 增 `history`：非 resolved 条目全量 + resolved 最近 20 条的 {problem, quote, state}。prompts.js judge 段增规则：history 不是事实证据；resolved/kept 且依据未变的同一决定不得换说法再问；风险仍成立、问题复现、回答被撤回或新材料冲突时可列入并在 why 说明变化；answered/modified 按当前稿核对是否仍成立；skipped 仍可列出但须说明为何本次仍需处理。checkpoint 密钥经 plan digest 自动随 input 变化失效，无需另改。
5. **界面**：ReviewPanel 问题项显示历史状态小标签（已回答待应用/已修改待复核/已保留/已跳过）来源为 history 命中；被 judge  suppressed 的历史关闭项不在清单出现，其存在由台账变更展示。接线点：answer/clearAnswer 与 acceptProposal。

## Acceptance Criteria
- AC-H01 确认事实并应用后复审：同决定不再被换说法追问（依据未变）。
- AC-H02 材料变化后：新增已定时间等新事实与旧答案冲突时，仅提示受影响事项并说明依据。
- AC-H03 五态区分：回答未应用显示「已答待应用」不视为消除；应用后未复审显示「已改待复核」；复审未再出现转「已解决」。
- AC-H04 暂时跳过：skip 后风险仍成立可再列，不等于永久豁免；明确保留（keep）依据未变不重复问。
- AC-H05 隔离与恢复：仅本邮件历史生效；重开任务状态保留；旧任务无历史照常。

## Risks / Trade-offs
- 签名文本规范化对换措辞的同一问题不命中，依赖 judge 语义判断历史段兜底；状态展示可能漏标，不影响正确性。
- judge 可能误判依据变化而重复问：提示词要求写明变化原因，用户可见可纠正（清回答即删历史）。

## Migration / Rollback
issueHistory 为新增可选字段。回滚即还原相关文件；历史字段被忽略。
