## Context
撰写页 `src/mail/Home.tsx` 的 tab 行由「撰写 / 审核」与 `writeMode` 两个小 pill（直接输出 / 引导模式）混排组成；`start()` 以 `mode: writeMode === 'align' ? 'align' : 'direct'` 路由到既有的 `sendAlign` 或 `execute` 流程（align-intent-write 变更）。`ContextPanel.tsx` 在对齐期与理解后渲染 `Inputs` + `confirmed`（supplements / confirmed）+ `LedgerTraces`（业务台账/运行记录/清除运行记录）；`context.ts` 的 `buildLedger`、`engine.ts` 的 `appendTrace`/`Task.traces` 与 `issueHistory` 独立于展示。`ReviewPanel.tsx` 以 `selectableIds` 控制「全选」，当前含 optional 档；spec mail-review 规定「可选优化默认不选」。

## Goals / Non-Goals
- Goals：#1 采用方案 A 的入口（分段控件 + 一行场景提示）；#3 移除右侧台账/运行记录展示但底层记录与注入全部保留；3C 让「全选」符合「可选优化默认不选」。
- Non-Goals：不改对齐/生成状态机与 `engine.ts` 逻辑；不改 `context.ts` 的台账派生、history 注入、traces 记录；不改审核修改授权；不为已移除的展示新增替代 UI。

## Decisions
1. **3A 分段控件（Home.tsx）**：tab 行恢复只有「撰写 / 审核」+「清空内容和选项」；在 tab 行与输入卡片之间，`mode === 'write'` 时渲染一行：`role="group" aria-label="撰写方式"` 内两个按钮「直接起草」「先对齐再写」（`aria-pressed`，沿用既有分段样式），右侧/换行处为静态灰字提示，文案取方案 A 定稿：直接档「重要邮件（谈延期、请求拍板、写给客户或上级）可先对齐意图再动笔。」；对齐档「发送后先进入问答（每轮 ≤3 题，选项可带默认），确认理解后再点生成。」。切到审核 tab 整行不渲染；`writeMode` 仍为局部 state、默认 `'direct'`，切换不清空输入；「清空内容和选项」仍重置 `writeMode`（既有行为）。
2. **3B 移除展示（ContextPanel.tsx）**：`confirmed` 中删除 `<LedgerTraces task={task} />`，删除 `LedgerTraces` 组件与 `buildLedger` 导入。对齐期（`!u && task.align`）仍渲染 `Inputs` + `confirmed`；审核分支与理解后分支的其余内容不动。底层 `buildLedger`、`Task.traces`、`appendTrace`、`issueHistory` 与 `historyForJudge` 全部不动。
3. **3C 全选范围（ReviewPanel.tsx）**：`bulkIds = selectableIds.filter(非 optional)`；`toggleAll(ids)` 改为——若 ids 全已选中则从 selected 中移除 ids，否则并入 ids（集合去重），不再清空其他手动勾选；按钮仅在 `bulkIds.length > 0` 时显示，`bulkIds` 全选中显示「取消全选」，否则存在可选优化时显示「全选（不含可选优化）」（带 `title` 说明），无 optional 时仍显示「全选」。

## Acceptance Criteria
- AC-U01 撰写入口：撰写 tab 显示分段控件「直接起草 / 先对齐再写」与场景提示行，默认选中「直接起草」（aria-pressed=true），切换后对应提示随之变化；审核 tab 不显示该行。
- AC-U02 既有行为不变：默认直接起草走既有撰写；点「先对齐再写」后发送进入对齐问答→理解卡→「生成邮件」流程不变；切换模式不清空已输入内容；清空后回到直接起草。
- AC-U03 默认不变式：不自动切换模式，引导模式仍需显式「生成邮件」。
- AC-U04 移除台账/运行记录展示：右侧栏不再出现「业务台账」「运行记录」「清除运行记录」；对齐期右侧仍显示 Inputs/补充区；理解后与审核分支正常渲染；底层 traces/issueHistory 仍记录（engine/context 未改）。
- AC-U05 可选优化默认不选：审核完成后所有复选框默认不勾；「全选」只勾选非 optional 的可选问题；手动勾选的 optional 在「取消全选」后保留；只有 optional 时不显示全选按钮。

## Risks / Trade-offs
- 方案 A 为可选路径增加一行常驻 UI（已由用户确认的取舍）；提示行是静态文案，属已知视觉噪音。
- 移除台账/运行记录后，诊断信息只在数据层（可经数据库或后续导出/诊断功能查看）；不影响模型侧 history 注入与改稿授权。
- 「全选」文案在存在可选优化时变为「全选（不含可选优化）」，按钮宽度变化限于顶部小字行；若无 optional 保持原文案，无回归。
- 3A 分段控件与提示行在窄屏下换行（flex-wrap），不改变输入卡高度约束。

## Migration / Rollback
无数据迁移；回滚还原三处前端文件（client.js 由构建还原）。
