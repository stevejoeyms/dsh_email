# RC4 后续整体方案

2026-12-22 · 基线 mail-2.4-rc4（ae0b2fc）· 输入 docs/RC4-FOLLOWUP.md
执行方式：一个总方案、六个 OpenSpec 变更，按依赖顺序连续实施；保留 RC4 验收证据，不改基线事实。模型由主代理定（Opus 5.5），测试执行与文档杂活派 Haiku 子代理，前端 UI/UX 改动派专用子代理，主代理复核后合入。

## 变更划分与顺序

| # | OpenSpec 变更 | 内容 | 主要文件 | 状态 |
|---|---|---|---|---|
| 1 | dedupe-review-issues | 同轮问题与选项去重 | package/prompts.js、test/core.test.mjs | 实施中（提示词+解析+契约测试已落地，待全量验证） |
| 2 | align-intent-write | 「先对齐意图再写」多轮入口：选择题、Brief 理解展示、点击生成才成稿 | src/mail/Home.tsx、Workspace.tsx、engine.ts、types.ts、context.ts；package/prompts.js、workflow.js | 待实施（行为已由用户确认） |
| 3 | style-examples | 风格规则 + 表达示例（Few-shot）：卡片示例字段、展示编辑、按语言/场景选取引用、S02/S03 等方法论逐篇核对 | src/mail/StylePage.tsx、types.ts、engine.ts；package/prompts.js；docs/methodology | 待实施 |
| 4 | review-cross-round | 跨轮识别已处理问题：已答待应用/已改待复核/已解决/明确保留/暂时跳过五态，复审不重复追问，变化时说明原因 | src/mail/types.ts、context.ts、engine.ts、ReviewPanel.tsx；package/prompts.js、workflow.js | 待实施 |
| 5 | mail-ledger-trace | 业务台账（问题/回答/勾选/修改/复审可追溯）与技术台账（多步 trace 串联、版本/模型/耗时/重试，默认不存完整请求响应） | src/mail/engine.ts、store 相关、History.tsx、Workspace.tsx；package/workflow.js | 待实施 |
| 6 | base-writing-capabilities | 基础表达（自然易读、避免串讲）、基础校对（错漏/拼写/标点/日期数字/术语）、收件人视角检查 | package/prompts.js；docs/methodology（如需新增规则走 methods:publish） | 待实施 |

顺序理由：1 先行（清单正确是一切追溯的地基）；2 行为规格已确认、价值直接；3 依赖现有风格卡结构、与 2 的撰写上下文衔接；4/5 依赖 1 的合并后问题身份才能稳定追踪；6 为提示词/方法层校准，需配真实模型小规模验证，放最后统一评测。

## 每个变更的统一做法（本地 OpenSpec 标准）
- 目录 `openspec/changes/<name>/`：`.openspec.yaml`、`proposal.md`（outcome/范围/非目标/假设）、`design.md`（备选与取舍、不变量、失败恢复）、`tasks.md`（AC 与验证任务对应）、`verification.md`（实际结果与未验证项）。归档时把 AC 并入 `openspec/specs/`。
- 实施：主代理定数据结构与核心链路（types/prompts/workflow/engine/store）；前端 UI/UX（Home 对齐模式界面、StylePage 示例管理、台账展示）派子代理，主代理复核合入；测试执行、方法论清单核对、文档回填等杂活派 Haiku 子代理并复核产出。
- 验证：每变更跑 `npm run methods:check`、`npm test`、`npm run test:browser`，改 src 后 `npm run build`（不手改 package/client.js）；真实模型验证用临时配置+合成输入小规模进行，模拟点击与模型效果分开记录，未做项写明。
- 新增验收场景统一纳入 docs/cases-mvp/README.md 复用测试集说明。
- 工作区既有修改 `test/model-eval.mjs`（评测入口扩展）归属已核对为既有评测工作，全程原样保留、不覆盖。

## 关键设计约束（贯穿各变更）
- 修改授权不扩大：合并/追踪不改变「只有本人勾选且有引文才可改」；模型建议、回答、跳过均不等于风险消除。
- 按邮件隔离任务与历史；迟到结果不覆盖新版本（runId/版本校验）。
- 台账与 trace 只记发生了什么及依据，不存完整请求响应；原文调试仅本地显式开启并可清除，排除凭据。
- 风格示例只存用户确认后的脱敏短例，不保存导入样本原文；禁用/删除后新请求不引用。
- 对齐模式默认项只代表写法策略，禁止替用户确认日期、批准、赔偿、责任等承诺事实。
