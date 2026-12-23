# 验证记录：preset-standard-examples

日期：2026-12-23。基线：mail-2.4-rc4（ae0b2fc）+ 前序未提交变更。

## 已验证

- `npm run build` 通过（tsc + esbuild；`package/THIRD-PARTY.txt` 重新生成，追加公开标准来源与许可说明：GOV.UK OGL v3.0 链接、CC BY-NC 4.0 链接及“仅提炼原则/仅借鉴原则改写规则、不收录原文”）。`npm test` 59/59 通过：
  - `test/presets.test.mjs` AC-P01：四张预设卡内置示例 2–3 条、中英至少各 1 条、`builtin:true`、来源白名单且标“原则提炼”、槽位 `[ ]` 合法、长度 ≤200 码点、无具体人名/日期/金额/URL/邮箱等事实；
  - AC-P02：`mergePresetStyles` 以新 `PRESETS` 为底合并旧工作区（按预设 id + 示例 id），保留用户 `enabled:false`，自建卡剥离 `builtin/source`，连续执行幂等；
  - AC-P03：`prompt()` 对 builtin 示例单独成段「## 公共规范参考示例（供结构节奏参考，非本人风格、非事实或承诺）」并带 `source`，不混入「## 表达示例」。
- `npm run test:browser` 全量通过，含 AC-P04：预设示例区标题「公共规范参考示例」、来源小字、只读文本、点「已启用/已停用」直接持久化并刷新保持；`copyAsCustom` 剥离 `builtin/source`。
- 真实模型回归（Qwen3.8-Flash · low，69 题，见 `docs/verification/v025/REPORT.md`）无本变更引入的回归；预设示例在正常撰写链路经 `engine.ts:157 selectStyleExamples` 注入（含 write/rewrite/trial）。

## AC 对照

- AC-P01 内置示例静态检查 + 规则改写：`presets.test.mjs`。
- AC-P02 合并幂等/停用保留/剥离内置标记：`presets.test.mjs` + `store.tsx` load。
- AC-P03 注入分层契约：`core.test.mjs` AC-P03。
- AC-P04 预设示例只读/来源/启停持久化：browser AC-P04。

## 未验证 / 已知项

- 「规则 only vs 规则+公共规范参考示例」的 C/D 真实模型对照（AC 中的效果验证）未跑；仅合入静态与注入契约层。
- CC BY-NC 4.0 非商用限制与“原则提炼是否构成演绎”需法务口径复核（备份评审 Qwen4-Max 提示）；当前未复制任何原文，仅用槽位化骨架。
- 模型输出无法伪造 `builtin/source`：`parse('extract')` 已按白名单 `{text,lang,scene,key?}` 映射，`mergePresetStyles`/load 再剥离自建卡标记（kimi 评审疑点，核对为不成立）。
