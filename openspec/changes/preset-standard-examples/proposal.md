## Why
RC5 反馈 #2（见 docs/RC5-FOLLOWUP.md 与 docs/RC5-FOLLOWUP.md 的来源映射表）：4 套预设风格卡（标准/简洁直接/正式稳重/温和友好）各只有 4–6 条偏形容词性的规则、没有示例，模型无从参考「简洁」「正式」具体长什么样，也易滑向通用礼貌腔。用户已确认方向：新增「公共规范参考示例」类别——示例从权威公开写作标准（美军 BLUF AR 25-50 / Tongue and Quill、SEC《A Plain English Handbook》、美国联邦《Federal Plain Language Guidelines》、GOV.UK Style Guide、欧盟委员会《How to write clearly》；Mailchimp 仅借鉴原则不收录原文）提炼为槽位化骨架，逐条标注来源；本人示例红线（语料逐字校验+用户确认）不变。

## What Changes
- `src/mail/types.ts`：`StyleExample` 增加 `source?: string; builtin?: boolean`。
- `src/mail/data.ts`：4 张预设卡内置 2–3 条公共规范参考示例（中英各至少 1 条、槽位化 `[slot]`、≤200 字、`builtin: true`、`source` 注明「原则提炼」）；预设规则同批改写为可执行条款（结论首句、3 项以上才编号、句长上限、主动语态、一段一事、克制 please、删空泛客套）；新增 `mergePresetStyles(stored)` 供加载时以新定义重建预设卡（保留用户停用开关、剥离自建卡上的内置标记）。
- `package/prompts.js` 注入分层：用户示例仍注入「## 表达示例（仅供节奏、段落、分点、开场和收尾参考，不是事实、承诺或当前材料）」；builtin 示例单独注入「## 公共规范参考示例（供结构节奏参考，非本人风格、非事实或承诺）」，行内带 source。`engine.ts` 的 `selectStyleExamples` 筛选逻辑不变。
- `src/mail/StylePage.tsx`：预设卡示例只读展示 + 来源小字 + 只能停用/启用（不可编辑删除），停用直接持久化到当前预设卡；复制为自定义时剥离 builtin/source（转为普通示例）。
- `src/mail/store.tsx`：加载工作区时对 styles 调 `mergePresetStyles`（旧预设卡自动获得新规则与新示例，用户已停用的示例保留停用）。
- `build.mjs`：`package/THIRD-PARTY.txt` 追加公开标准来源与许可说明。
- 静态检查（`test/presets.test.mjs`）：白名单来源、有槽位、≤200 字、禁数字/货币/链接邮箱/常见人名、中英均有、ID 唯一、`mergePresetStyles` 幂等与停用保留、自建卡剥离 builtin。

## Capabilities
### New Capabilities
无。
### Modified Capabilities
- mail-preferences：预设风格卡的公共规范参考示例与可执行规则（AC-P01～AC-P05）。

## Impact
`src/mail/types.ts`、`data.ts`、`StylePage.tsx`、`store.tsx`、`package/prompts.js`、`build.mjs`、`package/THIRD-PARTY.txt`（构建生成）、`test/presets.test.mjs`、`test/core.test.mjs`、`test/browser.mjs`、`package/client.js`（构建生成）。真实模型下「仅规则 vs 规则+标准示例」C/D 对照组并入 #4 回归。
