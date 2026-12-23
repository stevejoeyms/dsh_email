## Context
workflow 的 trace 已含 version/methodRelease/route/count/limit/steps{action,scope,sections,methods,hash,attempts,ms,failed}，但 engine 只保存最近一轮到 task.trace。业务材料已在 Task 中：versions、review/previousReviews（issues/answers/selected/answerFacts）、confirmed、pendingGaps、supplements、issueHistory（cross-round 变更）、checklist 的 local/delivery。

## Goals / Non-Goals
- Goals：一封邮件内可追溯问题全生命周期与每次运行；分类（模型/规则/成稿缺口/发送提醒）明确；不存请求响应正文。
- Non-Goals：原文调试开关；跨邮件聚合统计；改版历史搜索。

## Decisions
1. **业务台账派生不另存**：context.ts 增纯函数 `buildLedger(task)`，从既有字段按时间与版本组装条目：审核问题（轮次、来源组、引文、回答事实、是否勾选、应用版本）、处理历史状态迁移、pendingGaps 与本地占位符（成稿缺口）、delivery 提醒（发送提醒）。同一 sig 跨轮出现自动成链，并标注最近状态（引用 issueHistory）。派生保证与清单一致、无双写不一致；条目上限按轮截取最近 300 条。
2. **来源标记**：workflow 审核时给 candidates 标记来源组（dimensions 分组名；确定性规则命中如 collectionRisk 标「规则」），prompts.js judge 解析保留首个命中候选的 from。台账分类：from=规则 或本地确定性检查 → 规则；pendingGaps/本地占位符 → 成稿缺口；delivery/routingOnly → 发送提醒；其余审核问题 → 模型。
3. **技术台账追加**：Task 增 `traces?: { runId, at, action, trace }[]`（上限 20 轮，FIFO）。engine 每次 run 完成（成功或 review 部分失败返回 checkpoint 时）追加；保留 task.trace 为最近一轮兼容现有显示。workflow step 记录增 at（开始时间戳）；trace.route 已含实际模型（resolveRoute 结果），思考档位随 route/effort 记录，不另取。
4. **展示**：ContextPanel 增「台账」与「运行记录」两节（前端子代理）：台账按版本倒序、问题聚类展示生命周期链；运行记录列每轮 action/模型/档位/总耗时/失败步数，展开显示步骤 action·attempts·ms·failed，不显示请求响应正文。清除按钮清空 Task.traces 并新建版本？直接 patch 清空即可（台账派生数据随任务删除而消失为既有语义）。
5. **隐私**：trace 只存现有摘要字段；台账引文为稿内已有引用，随任务本地存储（既有明文工作区声明覆盖）。

## Acceptance Criteria
- AC-L01 业务可追溯：任一问题可看到来源轮次、引文、回答、勾选状态、实际应用版本与后续复审结论。
- AC-L02 再次出现可解释：同一问题复现时台账能串出此前回答/保留/跳过状态与变化原因（引用 issueHistory 与 judge why 摘要）。
- AC-L03 分类明确：模型/规则/成稿缺口/发送提醒四类可区分；抄送仅提醒不入正文。
- AC-L04 技术可追溯：多次运行（含失败重试、切换版本）后仍可查看各轮模型/档位、步骤耗时、尝试与失败；重开历史不丢；不含请求响应正文与凭据。
- AC-L05 隔离与清除：仅本邮件记录；清除运行记录后不影响稿件与审核；清除任务连带消失（既有语义）。

## Risks / Trade-offs
- 派生台账依赖 previousReviews 保留范围（现仅最近归档在 engine 触发审核时追加），长任务台账轮次可能不全；接受为渐进增强，design 标注。
- traces 增大任务 JSON 体积：上限 20 轮、每步仅摘要字段，可控。

## Migration / Rollback
Task.traces 为新增可选字段。回滚即还原相关文件；字段被忽略。
