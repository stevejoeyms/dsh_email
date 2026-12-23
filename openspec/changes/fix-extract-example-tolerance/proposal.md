## Why
RC5 反馈 #8（见 docs/RC5-FOLLOWUP.md）：用户两次导入约 10 封样本做风格提取，均长时间转圈后失败，感知为「没反应」。代码走读：`package/prompts.js` 的 extract 分支对 examples 做 all-or-nothing 校验（`list(rawExamples, …)`：任一条示例不逐字命中样本、超 200 字或语言非法即 `valid()` 抛错）→ `package/workflow.js` repair 重试至多 3 次（真实模型每次 30–90 秒）→ 最终 toast 失败。10 封样本使输出更长，更容易出现一条不合规示例，而 rules 本身往往成立；用户本机 styles 里只有 4 张预设卡，与两次失败一致。

## What Changes
- **examples 逐条过滤**：extract 解析中，仅保留满足「text 非空且 ≤200 字、lang ∈ {中文, English}、scene 为字符串、key 为空或合法键、去空白后逐字命中样本语料」的示例条目；按规范化文本去重；最多取前 3 条。不合规示例静默丢弃，不抛错、不触发 repair 重试、不导致整体失败；`examples` 缺失或非数组返回空数组。
- **rules 校验保持严格**：六项键完整、唯一、text 为字符串，失败仍抛 invalid 走既有重试与失败提示（示例容错不放宽主输出质量）。
- **返回与界面提示**：extract 返回结构仍为 `{rules, examples}`（保留数即 `examples.length`）；StylePage 导入完成后 toast「示例提取 N 条」。
- 更新既有 AC-SE 契约用例（伪造摘录改为被丢弃、rules 正常返回），新增边界用例。

## Capabilities
### New Capabilities
无。
### Modified Capabilities
- mail-preferences：风格提取的示例校验容错（AC-X01～AC-X04）。

## Impact
`package/prompts.js`（extract 分支示例过滤）、`src/mail/StylePage.tsx`（导入完成提示）、`test/core.test.mjs`（AC-SE 更新 + 新契约）；`package/client.js` 由构建重生成。
