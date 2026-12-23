# 验证记录：review-cross-round

日期：2026-12-22。

## 已验证

- `npm test` 49/49 通过，其中 AC-B/H 用例断言 judge 提示词含 history 状态语义（answered/modified/resolved/kept/skipped 定义）、「resolved 或 kept 且依据未变不得换说法再问」「skipped 不等于永久豁免」等规则。
- `npm run test:browser` 全量通过（含既有审核回答/跳过/重新审核场景回归）。
- `npm run build` 通过。
- 实现接线：ReviewPanel 的 answer/clearAnswer 按 skip/keep/fact 调 recordIssueState、清除时调 removeIssueHistory；问题项按 issueSig 匹配显示状态标签（已答待应用/已修改待复核/已解决/已保留/已跳过）；engine 复审注入 historyForJudge，复审完成经 applyReviewHistory 迁移，接受修改稿经 applyAcceptedHistory 标 modified。签名归一化与 prompts.js norm 保持一致（空白与标点全删、小写）。

## AC 对照

- AC-H01 已答待应用/已修改待复核不重问：judge 提示词规则已测（文本断言）；真实模型是否遵守未验证。
- AC-H02 复审迁移（消失→resolved、复现→modified+reason、kept/skipped 保留）：纯函数实现完成，无独立单测断言，列部分验证。
- AC-H03 五状态与标签：界面接线完成；视觉截图未单独覆盖状态标签渲染（两轮视觉走的是撰写/对齐/风格/台账路径），列部分验证。
- AC-H04 签名一致性：norm 两处同式实现，契约用例覆盖解析层；跨轮 sig 匹配无专门用例。
- AC-H05 跨邮件隔离：状态存于单任务，无浏览器断言，列未验证。

## 未验证

- 端到端浏览器场景（回答→应用→复审不重复、新事实冲突再提示、skip 后再列）未补，真实模型遵守度未测。
- checkpoint 随 history 变化失效：review 计划消息含 history，摘要随之变化（构造上成立），无专门测试断言。
