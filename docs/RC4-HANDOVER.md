# RC4 后续六项变更交接文档

日期：2026-12-22  
仓库：`dsh-email-copilot`，分支 `local-original`  
基线：`ae0b2fc` Freeze mail-2.4-rc4 after targeted review and rewrite regression（前序 `cd30886`）  
状态：实现完成、本地验证通过，**未提交、未推送、未发布**（等用户确认）  
整体方案：`docs/RC4-OVERALL-PLAN.md`；输入：`docs/RC4-FOLLOWUP.md`

## 1. 做了什么（六个 OpenSpec 变更，顺序即依赖顺序）

目录均在 `openspec/changes/`，每项含 `.openspec.yaml`、`proposal.md`、`design.md`、`tasks.md`、`verification.md`。

1. `dedupe-review-issues`（AC-D01–D06）
   - judge 改按事实/用户决定/修改目的合并；等级取最高，`why` 合并依据，`fix` 写明关联位置；同句独立风险（如时间+预算）禁止合并；等价选项按含义只留一个、保留更清晰原标签。
   - 解析层兜底：`norm()` 去空白+标点并小写，去重键 `quote.trim()+'|'+norm(problem)`；碰撞保留最高等级、选项并集按 `norm(label)` 去重；judge 回填来源 `from`。
   - 方法来源：`docs/methodology/review/findings.md`（R03）精简版+节点细则已改，完整版未动故 `summary_of` 哈希不变；`package/methods.generated.js` 已重新发布（仅 R03 两段变化）。
   - 授权不变式：每个问题仍只有一个逐字 `quote`、唯一可定位、无重叠（多引文合并方案已否决）。

2. `align-intent-write`（AC-A01–A06）——「直接输出 / 引导模式」
   - 新增动作 `align`（角色 `理解`），`package/index.js` run 白名单已加 `align`；输出 `{saying, questions[{q,options[{label,isDefault?}]}], brief|null, ready}`，≤3 题、每题 2–4 选项、≤1 默认；`ready=true` 必须带 brief `{purpose,audienceAction,approach,facts[],undecided[]}`。
   - 默认仅限写法策略，禁止替用户确认日期/批准/赔偿/折扣/责任/承诺。
   - 状态 `Task.align {turns,brief,briefVersion,epoch,state:'talking'|'ready'|'generating',error?}`；`epoch+runId` 防迟到结果覆盖；ready 后发新消息即清空 brief 待重判；生成仅经显式「生成邮件」→ 既有 `execute(id,'write')`。
   - Brief 以来源标签注入 `contextFor`：`引导模式·表达策略（非事实）`、`引导模式·已确认事实`、`引导模式·仍未定（不得编造）`，附 `alignTurns`。
   - ready 时回填 `Task.understanding`（purpose/已确认事实/gaps=undecided），右侧「理解」页才不卡骨架屏。

3. `style-examples`（AC-SE01–SE06）
   - `StyleCard.examples?`：`StyleExample {id,text,lang:'中文'|'English',scene,key?,enabled}`。
   - 提取除规则外返回 ≤3 条候选示例：文本 ≤200 字且去空白后须逐字出现在样本语料中（解析层校验）。
   - `selectStyleExamples(card,lang,sceneText)`（`src/mail/engine.ts`，试写/撰写/改写共用）：仅启用、语言优先（「沿用原稿」每语言至多 1）、场景关键词计分、上限 3；以 `input.styleExamples` 注入，系统提示标注「仅供节奏、段落、分点、开场和收尾参考，不是事实、承诺或当前材料」。
   - `GenSnapshot.exampleIds` / `Proposal.exampleIds` 记录实际引用；试写与措辞说明显示引用数；停用/删除后新请求不再传入。
   - UI（`StylePage.tsx`）：导入后手动添加/编辑/启停/删除、场景与六键关联、保存/复制为自定义均携带 examples。

4. `review-cross-round`（AC-H01–H05）
   - `IssueHistoryItem {sig,problem,quote,state,versionId,updatedAt,reason?}`，五状态：`answered/modified/resolved/kept/skipped`。
   - 签名 `quote.trim()+'|'+normIssueText(problem)`，归一化与 `package/prompts.js: norm` 一致（两端同式，改一处必须改两处）。
   - 纯函数在 `src/mail/context.ts`：`recordIssueState`、`removeIssueHistory`、`applyAcceptedHistory`、`applyReviewHistory`、`historyForJudge`（上限 100；已解决只送最近 20）。
   - judge 新增 history 规则：resolved/kept 且依据未变不得换说法再问；仍有风险/复现/撤回/新材料冲突可再列并在 `why` 说明；answered/modified 按当前稿核对；skipped ≠ 永久豁免。
   - `ReviewPanel.tsx`：跳过/保留/事实答复时记状态，撤销答复时移除，问题行显示状态标签。

5. `mail-ledger-trace`（AC-L01–L05）
   - 业务台账 `buildLedger(task)`（`context.ts`，派生视图、避免双写不一致）：条目 `{sig,kind,problem,quote,versionId,state?,summary}`，`kind ∈ 模型/规则/成稿缺口/发送提醒`，上限 300，覆盖历次 review、当前问题、已确认项、history、pendingGaps、清单、交付。
   - 候选来源：`workflow.js` 给候选打 `from`（分组 scope 以 `+` 连接，兜底 `模型`；确定性 `collectionRisk` 为 `规则`），judge 结果在 parse 层回填。
   - 技术痕迹：step 记录新增 `at`（开始时间戳）；`appendTrace` 保留 `Task.traces` 最近 20 轮 `{runId,at,action,trace}`，`route` 含实际模型/努力档位（`resolveRoute`）。只记摘要，不存完整请求/响应。
   - UI（`ContextPanel.tsx` 的 `LedgerTraces`）：业务台账倒序 + 运行记录可展开步骤行 +「清除运行记录」；align 对话期（无 understanding）也渲染 Inputs 与台账区。

6. `base-writing-capabilities`（AC-B01–B04）
   - 基础表达段（`package/prompts.js:9` `composition` 开头）：一段一中心、短邮件直接说事、并列事项逐行/项目符号、禁「第一，……第二，……」串讲与连接词堆砌、尊重明确格式、保留「第一季度」等真实序数、场景方法定内容顺序、风格仅调口吻句式排版。
   - `reviewCriteria` 新增基础校对（错别字/重复、英文拼写语法、标点、日期数字格式、专名术语一致；保护产品名/缩写/引文/用户术语/正确品牌名；区分硬错误与可选润色）与收件人视角（首读能答目的/行动/主体/前提；歧义须给具体误读+最小改法；纯通知不强加行动/期限）。

## 2. 改了哪些文件（21 个已跟踪文件，+1485/−110；另有未跟踪项）

- 服务端：`package/prompts.js`、`package/workflow.js`、`package/index.js`（白名单加 `align`）、`package/methods.generated.js`（构建发布产物，勿手改）、`package/client.js`（`npm run build` 生成，勿手改）。
- 前端：`src/mail/types.ts`、`engine.ts`、`context.ts`、`blocks.ts`、`store.tsx`、`Home.tsx`（直接输出/引导模式切换）、`Workspace.tsx`（`AlignPanel`、示例引用说明）、`StylePage.tsx`、`ReviewPanel.tsx`、`ContextPanel.tsx`。
- 方法与文档：`docs/methodology/review/findings.md`、`docs/cases-mvp/README.md`（第五轮验收点）、`README.md`（示例隐私说明）。
- 测试：`test/core.test.mjs`（新增 AC-D/AC-A parse/AC-SE/AC-B·H 契约/AC-L，共 49）、`test/browser.mjs`（假模型 align 分支 + AC-A 场景）。
- 未跟踪：`docs/RC4-FOLLOWUP.md`（输入）、`docs/RC4-OVERALL-PLAN.md`、`docs/RC4-HANDOVER.md`（本文件）、六个新变更目录。
- 注意：`test/model-eval.mjs` 的 diff（`MAIL_EVAL_SKIP_CLARIFY`、`general_write`/`write_review`、输出 `skippedClarify`）是本轮开始前既有的无关改动，全程未触碰，接手时保留原样勿回滚。

## 3. 已验证证据（独立复跑，非实现时自签）

- `npm run methods:check` 通过。
- `npm run build`（`tsc --noEmit` + tailwind/esbuild）通过。
- `npm test`：**49 pass / 0 fail**（基线 44）。
- `npm run test:browser`：全量通过，含 `AC-A align brief then explicit generate passed`。
- 两轮视觉检查（独立截图轮次，桌面 1260 + 窄屏 400，走通首页模式切换并保留输入、对齐问答→「按默认」保留已选→理解卡→「生成邮件」→成稿含台账/运行记录、风格导入→空状态→手动添加示例→已启用卡）：第一轮发现 3 个真缺陷并修复——①理解页骨架屏（engine 回填 understanding）、②对齐期右侧栏无内容（ContextPanel 加分支）、③「按默认」丢失已选（`textWithDefaults()`）；第二轮复查确认修复。临时脚本 `test/visual-tmp.mjs` 已删除，无残留。
- Haiku 子代理逐篇核查 29 篇方法与运行时路由一致：仅 E02 按设计不注入（`docs/METHOD-ROUTING.md:59`）；S02 规则「多项行动逐行列，单项不列序号」仍在（`docs/methodology/style/extraction.md:22`）；S03 节点细则为内部片段核查、只输出规则（`examples.md:11`），实现兼容（候选单独返回、逐字校验、用户确认后才保存）。

各变更的 AC 勾选完成度（`tasks.md` 已勾/未勾）：dedupe 6/0、align 8/1、style-examples 9/2、review-cross-round 5/3、mail-ledger-trace 8/1、base-writing-capabilities 7/1。未勾项即下方未验证项。

## 4. 未验证项（不要冒充已验证）

- 真实模型效果（本轮无凭据，未跑）：judge 语义去重在 RC4 场景 1 的实际表现；引导模式多轮追问质量与承诺类默认拦截；风格示例「仅规则 vs 规则+示例」对照与停用示例端到端排除；跨轮 judge 遵守不重问；基础表达/基础校对/收件人视角准确率；台账/痕迹在真实延迟与重试下的呈现。须用宿主临时配置 + 合成输入小规模实测，结果分开记录「模拟点击」与「模型效果」。
- 缺失的端到端断言（实现已接线，靠核心测试+视觉抽查覆盖）：align 纠正后旧理解失效全断言、失败重试、重开恢复、跨邮件隔离；history 状态转移纯函数断言；台账两轮成链/清除记录点击；试写示例计数显示值。
- 方法运行层：W03–W05 实际触发频率、X02–X05 信号正则在真实邮件上的准确度、R01/R02/R03 实际分组、基础表达与既有风格样本兼容性。
- 已知限制（非本轮引入）：Shell `min-w-[760px]`，400px 窄屏会裁切首页与右侧栏；align 对话列本身可读、选项可换行。未在本轮处理。

## 5. 接手者须知（坑与约定）

- 项目铁律（`AGENTS.md`）：改 `src` 后必须 `npm run build`，**勿手改 `package/client.js`**；跑 `npm test` 与 `npm run test:browser`；宿主集成仅用临时配置与合成输入；不得把测试模型/样本/凭据/真实用户历史打入安装包。
- 无独立开发服务器：正式路径是 DSH 插件（构建后 `package/` 为插件根，`npm pack ./package` 打包，经 DSH 插件管理导入，侧栏打开）。浏览器测试用 `test/browser.mjs` 的内存假模型（可直接在本机 Chrome 跑）；`test/dsh.mjs` 面向独立无凭据 DSH web profile，临时 HOME/DSH_HOME + `MAIL_FIXTURE=1` + `test/provider` 适配器，带令牌的 URL 只放本地环境变量、禁止写入文档。
- 应用渲染在宿主 shadow root 内：Playwright locator 可穿透，但 `page.evaluate` 里 `document.querySelector(...)` 找不到应用 DOM——等待渲染结果一律用 locator（曾因此误判 AC-A 超时耗了多轮）。
- 方法维护：改某篇精简版/节点细则后跑 `npm run methods:publish`（完整版一字未改则 `summary_of` 仍有效；若改完整版须同步更新哈希与 version）。
- 归一化 `norm` 在 `package/prompts.js` 与 `src/mail/context.ts` 两端各有一份且须一致；签名/去重任何一端变更测试会红。
- OpenSpec 收尾惯例：正式归档时把各变更 AC 并入 `openspec/specs/mail-*.md`；本轮按约定未归档、未发布。
- 建议下一步：用户确认后提交（21 个文件 + 六个变更目录 + 两份 RC4 文档一并提交，`test/model-eval.mjs` 既有改动需单独确认归属再决定是否同提交）；随后按第 4 节做真实模型小规模实测并回填各 `verification.md`。

## 6. 快速复现命令

```sh
npm run methods:check
npm run build
npm test            # 期望 49 pass / 0 fail
npm run test:browser  # 需本机 Chrome，期望全量通过含 AC-A
git status --porcelain  # 期望 21 个 M + 未跟踪的 RC4 文档与六个变更目录
```
