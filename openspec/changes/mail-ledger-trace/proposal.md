## Why
同轮与跨轮处理结果目前分散在 versions、previousReviews、confirmed、pendingGaps 与每轮被覆盖的 trace 中，无法回答「这个问题为什么再次出现」；技术侧任务级 trace 只保留最近一轮，理解—规划—撰写—三组审核—裁决—改稿—复审的串联、实际模型/思考档位、耗时与失败重试不可追溯。依据 RC4 后续交接「业务台账 + 技术台账」。

## What Changes
- 业务台账（派生视图）：按邮件与版本串联问题、来源、正文引文、回答、勾选、实际修改与复审结论；区分模型、规则、成稿缺口、发送提醒四类来源；能解释同一问题再次出现的链路。抄送仅提醒，不写进正文（既有约束不变）。
- 技术台账（任务级留痕）：每轮运行的 trace 按时间追加保存（上限截断），串联理解、规划、撰写、审核各组、裁决、改稿、复审步骤，记录版本、实际模型与思考档位、每步耗时、尝试次数、失败与重试。
- 默认不保存完整请求/响应（沿用现有 hash 摘要）；运行记录可清除。原文调试入口不在本变更（仅本地显式开启的考虑另行评估）。
- 范围外：不改审核判定逻辑；不改变 checkpoint 复用规则。

## Capabilities
### New Capabilities
无。
### Modified Capabilities
- mail-workspace：本机工作区——新增台账与运行记录 AC-L01～AC-L05。
- mail-review：当前检查清单——台账展示与问题分类引用同一数据，不新增第二套清单。

## Impact
涉及 package/workflow.js（trace 增起始时刻、候选来源标记）、package/prompts.js（judge 保留来源标记）、src/mail/types.ts（Task.traces）、engine.ts（追加运行记录）、context.ts（buildLedger 派生）、ContextPanel.tsx（台账与运行记录展示，前端子代理）。
