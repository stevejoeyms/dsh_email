## 1. 状态与迁移（主代理）
- [x] 1.1 AC-H03/H04 types.ts 增 IssueHistoryState 与 Task.issueHistory；context.ts 增 sig/norm 与 transitionIssueHistory 纯函数
- [x] 1.2 AC-H01/H02 engine.ts：review 请求注入 history；复审完成时按新 issues 迁移 answered/modified/kept/skipped；acceptProposal 标记 modified
- [x] 1.3 AC-H01/H02 prompts.js judge 增历史规则（不重复问、变化须说明、skip 非豁免）

## 2. 界面（前端子代理）
- [x] 2.1 AC-H03 ReviewPanel：answer/clearAnswer 接线历史迁移；问题项显示历史状态标签
- [ ] 2.2 两轮视觉检查（桌面与窄屏）并修正

## 3. 测试（Haiku 子代理，主代理复核）
- [ ] 3.1 AC-H01/H02 prompts/workflow 单测：judge 输入含 history、提示词含不重复规则、checkpoint 随 history 变化失效
- [ ] 3.2 AC-H01~H05 浏览器场景：回答→应用→复审不重复；新事实冲突再提示；skip 再列；跨邮件隔离
- [x] 3.3 全量检查与两轮视觉结果写入 verification.md
