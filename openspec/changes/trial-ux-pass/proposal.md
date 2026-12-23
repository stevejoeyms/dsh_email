## Why
RC5 试用反馈（见 docs/RC5-FOLLOWUP.md）：

- **#1 引导模式入口不直接**：撰写 tab 的 tab 行里跟着两个小 pill「直接输出 / 引导模式」，是实现概念不是用户概念，且远离写要求/看材料时的决策时刻。用户已确认方案 A（docs/align-entry-options.html）：输入卡上方独立分段控件「直接起草 / 先对齐再写」+ 一行场景提示。
- **#3 业务台账/运行记录展示无消费场景**：右侧栏展示「业务台账 + 运行记录 + 清除运行记录」，属诊断类信息；按「简约至上」原则移除展示，底层记录（issueHistory、buildLedger、traces）全部保留供模型侧与后续诊断。
- **「可选优化默认不选」不一致**：ReviewPanel 顶部「全选」把 optional 一并勾上，与 spec mail-review「可选优化默认不选」有出入；optional 应逐项手动勾选。

## What Changes
- **3A（#1 方案 A，Home.tsx）**：撰写 tab 行恢复只有「撰写 / 审核」；输入卡片正上方新增分段控件（`直接起草` / `先对齐再写`，`aria-pressed`，容器 `role="group" aria-label="撰写方式"`）+ 常驻静态提示行（直接档：「重要邮件（谈延期、请求拍板、写给客户或上级）可先对齐意图再动笔。」；对齐档：「发送后先进入问答（每轮 ≤3 题，选项可带默认），确认理解后再点生成。」）。审核 tab 隐藏整行；默认 `writeMode='direct'` 不变；切换不清空已输入要求与材料；发送行为、对齐问答与「生成邮件」流程、清空重置逻辑不变。
- **3B（#3，ContextPanel.tsx）**：移除 `LedgerTraces` 展示块（业务台账 / 运行记录 / 清除运行记录按钮）与组件；对齐对话期右侧仍渲染 Inputs + 补充区；审核分支不变。`context.ts` 的 `buildLedger`/`issueHistory` 与 `engine.ts` 的 `traces` 记录保持原样（仅不展示）。
- **3C（全选不含 optional，ReviewPanel.tsx）**：`bulkIds = selectableIds 中非 optional 项`；「全选 / 取消全选」只增删 `bulkIds`（保留用户手动勾选的 optional）；存在可选优化时按钮文案为「全选（不含可选优化）」并带说明；无 `bulkIds` 时不显示全选按钮。

## Capabilities
### New Capabilities
无。
### Modified Capabilities
- mail-workspace：引导模式入口（AC-U01～AC-U03）。
- mail-workspace：右侧栏（移除台账/运行记录展示，底层保留）（AC-U04）。
- mail-review：可选优化默认不选（全选范围）（AC-U05）。

## Impact
`src/mail/Home.tsx`、`src/mail/ContextPanel.tsx`、`src/mail/ReviewPanel.tsx`、`test/browser.mjs`；`package/client.js` 由构建重生成。`context.ts`/`engine.ts` 不改。
