## 1. 引导入口方案 A
- [x] 1.1 AC-U01 `src/mail/Home.tsx`：移除 tab 行内「直接输出 / 引导模式」pill；撰写 tab 输入卡上方加分段控件（直接起草 / 先对齐再写，aria-pressed）+ 场景提示行（两档文案）；审核 tab 隐藏
- [x] 1.2 AC-U02/AC-U03 回归：默认直接起草、对齐问答→理解→生成邮件、清空重置、切换不清空输入

## 2. 移除台账/运行记录展示
- [x] 2.1 AC-U04 `src/mail/ContextPanel.tsx`：删除 LedgerTraces 组件与渲染、移除 buildLedger 导入；保留 Inputs/confirmed 与审核分支
- [x] 2.2 AC-U04 底层保留核对：context.ts buildLedger/issueHistory、engine.ts appendTrace/traces 未改动

## 3. 全选不含可选优化
- [x] 3.1 AC-U05 `src/mail/ReviewPanel.tsx`：bulkIds 排除 optional；toggleAll 只增删 bulkIds 保留手动勾选的 optional；按钮文案/显示条件与 title
- [x] 3.2 AC-U05 `test/browser.mjs`：可选优化不默认勾选、全选只勾非 optional、取消全选保留手勾 optional

## 4. 测试与记录
- [x] 4.1 AC-U01/AC-U04 `test/browser.mjs`：更新 AC-A 点击「先对齐再写」并补断言（aria-pressed、提示切换、审核隐藏）；断言页面无台账/运行记录文案
- [x] 4.2 回归 `npm run build`、`npm test`、`npm run test:browser`，结果写入 verification.md
