# 验证记录：trial-ux-pass

日期：2026-12-23。基线：mail-2.4-rc4（ae0b2fc）+ 前序未提交变更。

## 已验证

- `npm run build`（tsc + esbuild）通过；`npm test` 59/59 通过；`npm run test:browser` 全量通过，其中新增/更新断言：
  - AC-U01：撰写 tab 出现「直接起草 / 先对齐再写」分段控件，默认 `aria-pressed=true` 在「直接起草」，切换后两档提示文案分别显示；审核 tab 不再出现该控件；模式切换不清空输入（既有输入保留）；
  - AC-U04：审核面板与页面中无「业务台账 / 运行记录」文案；`tasks[0].traces` 仍写入（底层保留）；
  - AC-U05：可选优化（optional）默认不勾选；「全选（不含可选优化）」只勾非 optional；手动勾选 optional 后点「取消全选」保留该 optional；
  - AC-A（既有）引导模式路径「先对齐再写 → 按默认 → 理解卡 → 生成邮件」仍通过。
- `src/mail/ContextPanel.tsx` 已无 `LedgerTraces`/台账渲染与 `buildLedger` 导入；`src/mail/context.ts` 的 `buildLedger`/`issueHistory*`、`src/mail/engine.ts` 的 `appendTrace`/`traces` 未删。
- 真实模型回归（48+18+3 题，Qwen3.8-Flash · low，见 `docs/verification/v025/REPORT.md`）：无界面相关回归；R5b 的「合并后单条修改」在真实流程正常返回。
- 评审跟进：kimi 指出 Home 在审核 tab 仍携带 `mode:'align'` 字段，已改为仅 `mode==='write'` 时传 `mode`（engine 原已 `input.mode === 'align' && !review`），重新 build + 浏览器测试通过。

## AC 对照

- AC-U01 分段控件与提示行、默认直接起草：browser 断言 + 既有 AC-A 路径。
- AC-U02/AC-U03 回归（默认直接起草、对齐路径、清空重置、切换不清空）：既有 browser 用例 + 新增断言。
- AC-U04 移除台账/运行记录展示、底层保留：browser 断言 + 源码核对。
- AC-U05 全选不含可选优化、取消全选保留手勾 optional：browser 断言。

## 未验证 / 已知项

- 视觉细节（间距、暗色/窄屏）未做独立截图轮次；沿用既有桌面 1260 视口浏览器测试。
- kimi 指出的上一批既有项（ReviewPanel 历史徽标仅按 sig 取首条、纯空格回答 truthy）未在本批修复，记为已知项。
