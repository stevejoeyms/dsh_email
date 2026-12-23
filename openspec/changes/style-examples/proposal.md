## Why
个人风格只传规则时，节奏、分点、开场收尾等表达习惯难以稳定复现。现状：StylePage 导入样本后只存规则与数量，`StyleCard` 无示例字段，engine 日常写作只传规则；S02 原文的「多项行动逐行列，单项不列序号」在运行时提取段被丢失，S03 建议的 2–3 个短示例被运行时段（只输出规则）抵触。依据 RC4 后续交接，个人风格明确采用「风格规则 + 表达示例（Few-shot）」。

## What Changes
- `StyleCard` 增 `examples`：用户确认后的脱敏短示例（文本、语言、场景、关联习惯），支持预览、编辑、补充、停用、删除、确认保存；卡片区分导入邮件数、保存示例数与本次引用数。
- 提取时产出候选短示例（从获准的本人正文摘录，剔除转发、签名、可识别信息、旧事实与旧承诺），用户逐条确认/编辑后才保存；不保存样本原文，不捏造本人示例。旧卡仍可用规则，支持重新导入或手动补充示例。
- 写作时按语言与场景从启用示例中选取少量匹配项传入（试写、正式撰写、重写共用同一选择逻辑）；证据不足只用规则。
- 生成快照记录本次引用的示例 ID；措辞说明可查看实际传入的规则与示例数，未匹配时明确说明。禁用/删除后新请求不再引用。
- 范围外：不保存导入样本原文；不改预设风格的规则结构；方法论逐篇核对单列任务（见 design）。

## Capabilities
### New Capabilities
无。
### Modified Capabilities
- mail-preferences：风格卡——新增示例字段与引用规则 AC-SE01～AC-SE06。

## Impact
涉及 src/mail/types.ts、StylePage.tsx、engine.ts（选择逻辑）、blocks.ts（GenSnapshot 增引用 ID）、package/prompts.js（extract 产出候选示例、write/trial 注入示例）、README 隐私表述更新。归档时并入 openspec/specs/mail-preferences/spec.md。
