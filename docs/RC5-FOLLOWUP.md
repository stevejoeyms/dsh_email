# RC5 试用反馈与 MVP 方案（输入文档）

2026-12-22 · 基线 mail-2.4-rc4（ae0b2fc）+ 未提交的六项变更 · 试用包 0.2.4-rc.1（link/tgz 均指向当前 package/）
来源：用户在真实 DSH 桌面 profile 试用后的 8 条反馈。调研证据取自本机 `~/.dsh/profiles/desktop/email-copilot/mail.sqlite`（用户试用的合成样本任务）与代码走读。

## 用户决策（22 日试用当晚确认）

- **产品原则：简约至上。** UI 只做决策必需，诊断类信息不上界面。
- **#3 已定**：右侧「业务台账 / 运行记录」整块**移除展示**，底层记录全保留（issueHistory 注入 judge 的跨轮机制、buildLedger 派生、traces 都不动）。
- **#6 已定**：模板功能**移入 backlog**（与个人习惯绑定，后续再议）。
- **#4 已定**：P0 修复后，用 **Qwen3.8-Flash（effort=low）结合真实链路对完整测试集做 e2e 回归**（cases-mvp 48 道回归题 + round2 18 道模型题），本轮三个新案例补进 cases-mvp。
- **#1 已定**：采用方案 A——输入卡上方分段控件「直接起草 / 先对齐再写」+ 一行场景提示（见 docs/align-entry-options.html 方案 A），随本批变更实施。
- **#2 方向已定（22 日晚二次确认）**：新增「公共规范参考示例」类别——预设风格的示例从权威公开写作标准（军队/政府/监管机构出版物）提炼，槽位化、逐条标注来源；本人示例红线（逐字校验+用户确认）不变。用户已确认随本批变更一起实施；实施后跑 A/B 验证增量。

## 逐条结论与方案

### 1. 引导模式入口不直接（UX，待确认方案）

现状：撰写 tab 内两个小 pill「直接输出 / 引导模式」，是实现概念不是用户概念。
进行中：产出 HTML 方案对比页（3–4 个入口设计变体 + 现状基线，含推荐），用户确认后再改 `src/mail/Home.tsx`。
约束不变：默认直接起草、不自动切换、引导模式=多轮问答→理解卡→显式「生成邮件」。

### 2. 预设风格差异与基础 sample（产品事实 + 改进）

事实：4 套预设（标准/简洁直接/正式稳重/温和友好，`src/mail/data.ts`）各只有 4–6 条短规则，差异偏形容词性（仅 concise 有结构规则「结论第一段；3 项以上才编号」）。预设无示例。
分点/逐行能力来自 base-writing-capabilities 的基础表达规则（`package/prompts.js` composition 段），对所有风格生效——规则层面有了，模型遵循度未测。

**「示例红线」说明**：style-examples 变更确立的不变式——风格卡里的每条示例必须是①从用户本人样本语料中**逐字命中**的连续片段（解析层强校验），②经用户确认保存，③注入生成时标注「仅供参考节奏段落，不是事实或承诺」。这条线防三件事：捏造"本人风格"（few-shot 的价值就是像本人，通用示例会稀释成"像模型"）；事实污染（编造示例可能夹带日期/金额/承诺被模型带进正文）；隐私（示例随卡长期保存，必须可溯源到用户自己的语料）。预设内置通用示例没有语料可逐字校验，要为它开校验例外、并新增「通用示例（非本人）」类别与隔离规则——即推翻已确认的产品决策，故本轮不做。
MVP（已按用户决策更新）：新增「公共规范参考示例」类别，示例来自权威公开标准而非凭空编写。

**来源映射（已核实存在且可用）**：
| 预设 | 权威来源 | 版权/许可 | 可提炼内容 |
|---|---|---|---|
| 简洁直接 | 美军 BLUF 标准（AR 25-50 / AFH 33-529 Tongue and Quill）；SEC《A Plain English Handbook》（Appendix B 有 before/after 对照）；欧委会《How to write clearly》（KISS、句≤20 词、删套话清单） | 美联邦出版物=公有领域；EU 允许署名复用 | 结论先行开头骨架、冗长→精简对照、赘词删除 |
| 标准 | 美国联邦《Federal Plain Language Guidelines》（主动语态、用"you"直呼读者、一段一事、must 表要求） | 公有领域 | 基础表达骨架、语态/称呼示例 |
| 正式稳重 | Tongue and Quill 官方函件结构（目的-背景-事项-期限）；GOV.UK Style Guide（规范书面语、克制客套："usually no need to say please"） | 公有领域；GOV.UK=OGL 署名 | 正式函件分段骨架、客套边界 |
| 温和友好 | Mailchimp Content Style Guide（voice & tone 原则）——**CC BY-NC 许可，只借鉴原则改写规则，不收录原文**；配合 Plain Language 的直呼读者原则做槽位示例 | 受限，仅借鉴 | 规则措辞灵感，示例从公有领域来源提炼 |

**示例形态**：以槽位化骨架为主（`Please approve [事项] by [日期].`——结构不受版权保护、天然零事实污染、与调研的脱敏锚点形态一致）；少量公有领域来源可收逐字短摘录。每条带 `source` 标注（如「标准·BLUF（美军）」）。

**实施五处**：① `StyleExample` 加 `source?/builtin?` 字段，预设卡在 `data.ts` 内置 examples（每预设 2–3 条）；② 校验分层——本人示例仍走语料逐字校验，builtin 示例走构建期静态检查（有来源、槽位格式、正则拦截具体人名/日期/金额）；③ 注入复用 `selectStyleExamples`，系统提示对 builtin 单独标注「公共规范参考示例：供结构节奏参考，非本人风格、非事实或承诺」；④ StylePage 预设卡示例只读展示+来源小字+可停用（不可编辑删除）；⑤ 预设规则同批改写为可执行条款（引用同一批来源：BLUF 结论首句、3 项以上才编号、句≤20 词、主动语态、一段一事、克制 please）。许可清单进 `THIRD-PARTY.txt`。

**验证**：A/B 试写复用 research-report 的 C/D 组设计（C=规则 only vs D=规则+标准示例），并入 round2 回归；若 D 无增益则回退纯规则。

**边界**：不做整封模板库（#6 已入 backlog）；不动本人示例红线；builtin 示例短小（≤200 字同规）。

**调研依据（两份既有调研均已论证过此 topic）**：
- `docs/Gemini调研.md:97-131`：个人风格四路线 S1 原始 few-shot（否决：污染）/S2 RAG（否决：小样本无必要）/S3 纯 Style Card（弱点：「易滑向按标签造句的通用礼貌腔」——即本次 #2 的预设同质化担忧）/S4 双层 Style Card + 去词化分桶骨架（推荐）。**「标准」供给的调研形态是规则层的「行业标准基线」**：稀疏 Persona（样本<2 封）显式回退「全局 Style Card + 行业标准基线」，严禁凑数——即标准兜底走规则，不造通用示例。PersonalBench 证据：推理期个性化方法全部远低于人类作者基线，纯 Profile Extraction 存在 LLM 裁判循环论证——风格克隆价值有限，重点是切 AI 腔 + 显性结构 + 零污染。
- `docs/research-report-2026-12-04.md`：[S-18]（:97）「可编辑 Style Card 优先，少量脱敏锚点作增量候选，而非默认无限增加示例」= 昨晚 style-examples 决策的调研出处；:191 Claude 事故「按五封邮件初始化风格仍产生企业黑话，并**声称引用不存在的示例**」= 逐字校验红线的调研出处（#8 的修复须保留该防线）；:527-539 脱敏锚点示例 `Could you confirm [SCOPE] by [DATE] so we can align with [TEAM]?`——调研中「通用示例」的具体形态是**从本人真实句子蒸馏的槽位化骨架**，占位符仅属示例结构、不入事实台账，而非凭空编写的整段范文；:1043-1053 A/B/C/D/E 实验组设计（C=B+StyleCard、D=C+少量脱敏锚点、E=仅 few-shot）与证伪条件（D 无增益则选纯规则）——本条 MVP 的 A/B 直接复用此设计；:395 Grok 对照「脱敏后 few-shot 明显优于 Style Card」——示例有真实增量，前提是脱敏。
- Phase 2 候选（本轮不做）：把「逐字短示例」升级为「去词化槽位骨架」（Gemini S4 / report §6 锚点形态）——仍源自本人语料不破红线，防污染更强、保留句法节奏。另记录 gap：调研的四层防御中，第三层 L0 实体差集审计（草稿实体必须 ⊆ 源材料实体）当前插件未实现，第一层以「模型侧剔除指令+逐字校验+用户确认」近似替代。

### 3. 业务台账/运行记录（已定：移除展示，保留底层）

澄清：跨轮不重复问的机制在模型侧（issueHistory 注入 judge），不依赖右侧 UI；台账 UI 只是可解释性展示，运行记录（模型/耗时/重试）是诊断信息，当前无消费场景。
试用数据证明机制本身在工作：Q1 案例两条 history 均正确迁移为 resolved，终轮 0 问题。
**决定**：按简约至上原则，`ContextPanel.tsx` 移除 `LedgerTraces` 展示块（含「清除运行记录」按钮）；底层数据与纯函数（buildLedger、traces 记录、issueHistory）全部保留，供模型侧上下文与后续诊断使用。引导对话期右侧仍渲染 Inputs（输入区），不再渲染台账区。

### 4. prompt 优化后对既有测试集是否回归（验证事实 + 计划）

如实：昨晚只跑了机械回归——`methods:check`、`tsc`+build、单测 49/49、浏览器假模型全量、两轮视觉。真实模型回归集（cases-mvp 48 道公开回归题 + round2 18 道模型题 + rubric 判据）因无凭据未跑，已记录在 RC4-HANDOVER 第 4 节。本轮用户发现的 5/8 两条正落在该未验证区。
**计划（已定）**：P0 修复后，用 Qwen3.8-Flash（effort=low）走真实链路对完整测试集做 e2e 回归；把本轮三个新案例（改稿引入重复、重叠引文合并、提取容错）补进 cases-mvp。

### 5. Q1 packaging 案例：改完推荐后下一轮仍出问题（缺陷·改稿质量）

现场还原（mail.sqlite，task 443d45be，v1→v3）：
- v1 结尾只问时间不直接要报价 → review 提出问题 → 用户接受修改；
- **revise 生成的 v2 在结尾新增 "Please send the quote as soon as possible."，而第一段已有 "it would help to receive your quote as soon as possible"——重复是改稿自己引入的**（v2 asap×2）；
- v2 review 指出重复 → 修改 → v3 asap×1，终审 0 问题，两条 history 均 resolved。
结论：跨轮机制按设计工作（未重问已决问题、正确收敛）；破坏「一轮改完就干净」预期的是 revise 只看授权引文范围、不检查替换文本与全文其余部分的一致性。
MVP：revise 提示词加硬规则——生成替换文本前核对全文其余部分是否已有相同请求或近似措辞，替换文本自身必须避免引入重复（不得为此扩大授权范围）。补测试案例：结尾弱请求修复后不得与首段重复。
改动：`package/prompts.js` revise 段 + cases-mvp。

### 6. 日常模板（已移入 backlog）

用户决策：与个人习惯绑定，放 backlog，本轮不实施。原始设想存档：模板 = 首页场景入口 chips（需求确认 / UAT 确认 / 进度同步等），点击预填结构骨架与要点提示，走既有撰写管线；另有「从定稿存为模板」（脱敏提醒）。先例：首页「会议纪要同步」虚构材料预填。变量槽等复杂形态 phase 2 再议。

### 7. v2.4 timeline 案例：三个问题无法一起重新生成，报「引文重叠」（缺陷·确定性）

现场还原（task 82d1f16d）：review 出 3 个问题，其中两个 confirm 问题引文分别为
`"we'll make sure all the bugs you reported are fixed"`（无句号）与 `"...fixed."`（带句号）——同一句、两个独立决定（范围界定 vs 是否随周五发布），judge 按「同句独立风险不得合并」规则正确保留两项；但 `package/edits.js: locate()` 对选中项做两两范围重叠检查，子串关系必炸，只能「分次选择」；而分次改第一处后第二处引文在新稿中已不存在，实际死路。
MVP：revise 输入构建时确定性合并——选中项按引文在草稿中的 span 分组，重叠/嵌套的并为一组：合并 quote = 并集子串（原文连续片段，天然通过 locate），problem/fix 逐条拼接并标注原编号，模型对合并 span 出一个替换；成功后组内每条原问题分别记 `modified` 历史。授权语义不变（并集仍是用户勾选的范围）。
改动：server 端 revise 输入构建（`package/workflow.js`/`prompts.js`），`edits.js` 校验保留作最后防线；契约测试：嵌套引文（带/不带句号）选中后合并为单 span。

### 8. 风格提取没反应，跑了两次（缺陷·校验容错）

代码走读：`package/prompts.js` extract 分支对 examples 做 all-or-nothing 校验（`list(rawExamples, ...)`：任一条不满足逐字命中/≤200 字/语言枚举即 `valid()` 抛错）→ `workflow.js` repair 重试最多 3 次（真实模型每次 30–90s）→ 最终失败 toast「模型返回格式或引文不符」。10 封样本 + 新增示例要求使输出更长、更容易有一条示例不逐字命中，用户看到的是长时间转圈后失败，感知为「没反应」。本机 styles 里只有 4 张预设卡，与两次失败一致。
MVP：examples 改为逐条过滤——rules 仍严格校验（失败才重试）；示例只保留通过逐字/长度/语言校验的条目，不合规静默丢弃、不触发重试、不整体失败；返回保留数，UI 提示「示例提取 N 条」。
改动：`package/prompts.js` extract 分支 + `src/mail/StylePage.tsx` 提示；契约测试：示例含不合规项时 rules 正常返回、坏示例被丢弃。

## 优先级与执行顺序

| 级别 | 项 | 内容 | 状态 |
|---|---|---|---|
| P0 | #7 | revise 重叠引文确定性合并 | 已完成：`openspec/changes/fix-revise-overlap-and-consistency`（verification.md） |
| P0 | #8 | 提取示例校验改逐条过滤 | 已完成：`openspec/changes/fix-extract-example-tolerance`（verification.md） |
| P0 | #5 | revise 全文一致性规则 + 案例 | 已完成：同上 change；R5a 真实回归 4/4 |
| P0 | #4 | Qwen3.8-Flash low · 完整测试集 · 真实链路 e2e 回归 | 已执行：48 回归 + round2 18 + round5 3 = 69 题，见 `docs/verification/v025/REPORT.md`（5 题模型输出技术失败、1 题待澄清，已记录） |
| P1 | #1 | 引导入口改版 | 已完成：`openspec/changes/trial-ux-pass`（方案 A） |
| P1 | #3 | 移除台账/运行记录 UI，底层保留 | 已完成：同上 change |
| P2 | #2 | 预设内置公共规范参考示例（槽位化+来源标注）+ 规则可执行化改写 + C/D 组 A/B | 已完成：`openspec/changes/preset-standard-examples`；C/D 真实对照未跑（见其 verification.md） |
| backlog | #6 | 场景模板 | 已入 backlog |

2026-12-23 执行补记：实跑真实模型时发现并修复两处提示词问题——extract 提示词在上一批重写中丢失六项 key 白名单（弱模型返回非法 key 必失败重试），revise 提示词需明确「fix/comment 示例措辞重复时须改写不得照抄」（R5a 首跑复现旧缺陷）。另：回归中 4 题因模型输出在中文串内用未转义半角引号导致 JSON 语法错误，已在 `parse()` 加宽松修复（复跑 4/4 通过）；`pairs P4b` 为既有校验与用户显式要求「正文加抄送行」冲突（`addsHeader` 拒绝），记录待定。详见 `docs/verification/v025/REPORT.md`。

建议按 OpenSpec 流程开三个变更：`fix-revise-overlap-and-consistency`（#7+#5）、`fix-extract-example-tolerance`（#8）、`trial-ux-pass`（#1 入口（确认后）+ #3 移除展示）。执行顺序 P0 → 回归 → P1。

## 调研方法与证据位置

- 任务现场：`~/.dsh/profiles/desktop/email-copilot/mail.sqlite` workspace 表（3 个试用任务：v2.4 timeline、Q1 packaging、官网改版评审会·引导模式）。
- 代码：`package/edits.js`（locate 重叠检查）、`package/prompts.js`（judge history 规则 45 行、extract 校验 248–270 行、valid 136 行）、`package/workflow.js`（repair 重试 109–157 行、零候选跳过 judge 225 行）、`src/mail/context.ts`（history 纯函数）、`src/mail/engine.ts`（167/258/470 接线）、`src/mail/ReviewPanel.tsx`（184–186 状态记录）、`src/mail/data.ts`（预设卡 43–91 行）、`src/mail/StylePage.tsx`（提取调用 642–643 行）。
- 引导模式案例（343e01bf）运行正常：align×2 → write → review 零候选，无缺陷记录。
