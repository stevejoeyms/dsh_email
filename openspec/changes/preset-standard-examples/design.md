## Context
4 张预设风格卡在 `src/mail/data.ts`（standard/concise/formal/warm），原规则为形容词式表述、无示例；`src/mail/engine.ts` 的 `selectStyleExamples(card, lang, sceneText)` 负责按语言过滤、场景计分、上限 3 选示例；`package/prompts.js` 把 `input.styleExamples` 统一注入一段「## 表达示例（仅供节奏…）」。`src/mail/store.tsx` 加载工作区时直接用存储的 styles（用户试用后已有 4 张旧预设卡），预设卡此前从不在原卡上编辑（改规则后另存为自定义）。本人示例红线：extract 解析只保留逐字命中样本语料的示例；builtin 示例没有语料可校验，必须走独立的静态检查与来源标注。

## Goals / Non-Goals
- Goals：为 4 套预设各提供 2–3 条权威公开标准提炼的槽位化「公共规范参考示例」，逐条标注来源（注明「原则提炼」）；预设规则改写为可执行条款；注入与 UI 分层且不改本人示例红线；旧工作区无缝获得新预设定义。
- Non-Goals：不把示例当作事实或承诺、不进 pendingGaps；不新增通用示例类别给用户卡；不做整封模板库（#6 backlog）；不改 `selectStyleExamples` 的筛选参数（除非测试暴露必要问题）。

## Decisions
1. **数据模型**：`StyleExample` 增 `source?: string; builtin?: boolean`。预设示例 `builtin: true`、`enabled: true`、稳定 id（`std-*`/`con-*`/`for-*`/`warm-*`）、`source` 字符串以「…（原则提炼）」结尾；每预设中英各至少 1 条，确保按 lang 过滤后池子不为空；文本 ≤200 字，只含 `[slot]` 槽位，无数字、货币、链接/邮箱、具体人名。
2. **来源与许可**：公开标准（美军 AR 25-50 / Tongue and Quill、SEC A Plain English Handbook、美国联邦 Federal Plain Language Guidelines、GOV.UK Style Guide、欧盟委员会 How to write clearly）为规则与骨架的提炼依据；Mailchimp 仅借鉴原则、不收录原文；来源与许可写进 `package/THIRD-PARTY.txt`（build.mjs 追加静态段）。
3. **校验分层**：用户示例仍由 `parse('extract')` 逐条语料逐字校验并逐条过滤；builtin 示例由 `test/presets.test.mjs` 在构建/测试期静态检查（esbuild bundle `src/mail/data.ts` 后动态 import）：白名单来源、`builtin===true`、id 唯一、中英均有、≤200 字、至少一个合法 `[slot]`、禁数字 `\p{Nd}`/货币符号/URL/邮箱/常见具体人名；另验证 `mergePresetStyles` 幂等、保留停用并剥离自建卡上的 builtin/source（builtin 只信任内置数据）。
4. **注入分层**：`package/prompts.js` 把 `styleExamples` 拆为 `!builtin` 与 `builtin` 两组：用户示例沿用「## 表达示例（仅供节奏、段落、分点、开场和收尾参考，不是事实、承诺或当前材料）」；builtin 另起「## 公共规范参考示例（供结构节奏参考，非本人风格、非事实或承诺）」，行内 `[lang·scene·source] text`。
5. **迁移与持久化**：`mergePresetStyles(stored)` 以 `PRESETS` 为底重建预设卡（rules/desc/examples 用新定义），仅继承旧卡同 id 示例的 `enabled !== false` 状态；自建卡（mine/custom）不动但剥掉示例上的 builtin/source 字段。`store.tsx` 在 `load` 分支替换 `styles` 前调用之。StylePage 中预设卡示例只能启停且直接 `setStyles` 持久化到该预设卡（不可编辑删除）；`copyAsCustom` 复制预设时剥掉 builtin/source（成为普通可编辑示例）。
6. **规则可执行化**：预设规则改写为可检查条款（结论首句/请求点明、3 项以上才编号、句长上限、主动语态直呼读者、一段一个中心、请求只用一次请/please、删空泛客套）。

## Acceptance Criteria
- AC-P01 预设公共规范参考示例静态检查：4 张预设各有 2–3 条示例、中英各至少 1 条、`builtin: true`、`source` 在白名单且注明「原则提炼」、id 唯一、≤200 字、至少一个 `[slot]`、无数字/货币/链接/邮箱/常见具体人名。
- AC-P02 旧工作区加载合并：以 PRESETS 新定义为底，保留用户已停用示例的 enabled=false，新增示例默认启用；mine/custom 卡不被覆盖且示例剥除 builtin/source；合并幂等；无存储/styles 缺失时返回完整预设。
- AC-P03 注入分层：用户示例仅在「## 表达示例…」段，builtin 仅在「## 公共规范参考示例（供结构节奏参考，非本人风格、非事实或承诺）」段且行内带来源；仅一类示例时不出现另一段。
- AC-P04 预设卡展示与启停：StylePage 预设卡表达示例区标题「公共规范参考示例」、来源小字、只读文本、只有启停按钮（无编辑/删除/新增）；停用持久化到当前预设卡；重新加载后停用状态保留；复制为自定义后示例无 builtin 标记且可编辑。
- AC-P05 不破红线：extract 用户示例仍逐字校验并过滤（AC-SE/AC-X01～X03 不回归）；`selectStyleExamples` 仍按语言/场景/上限 3 选取。

## Risks / Trade-offs
- 预设示例可能被模型照搬措辞而非只借结构；注入段明示「非事实或承诺」并只引用少量（≤3），真实效果以 C/D 对照回归验证（D 无增益回退纯规则）。
- 预设规则改写会改变所有使用预设或旧预设卡（加载即更新）的成稿倾向，真实模型成稿变化需 #4 回归验证。
- 用户已自定义过的预设规则存储在原卡时会被新规则覆盖——既有设计里预设规则不就地保存（保存即另存自定义），风险低。
- 3A/3C 无需数据迁移；本变更加载合并幂等，回滚只需还原文件（旧工作区数据不被破坏）。

## Migration / Rollback
无破坏性迁移；`mergePresetStyles` 只读旧存储并在内存重建。回滚：还原代码与构建产物即可。
