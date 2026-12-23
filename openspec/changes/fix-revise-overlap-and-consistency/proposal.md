## Why
RC5 真实试用暴露两处改稿缺陷（#7、#5，见 docs/RC5-FOLLOWUP.md）：

1. 审核可能对同一句给出多个独立问题（judge 规则「同一引文内的独立风险不得合并」），两项引文完全相同或互相嵌套（如带/不带句号）。用户一并勾选后点「生成修改稿」，`package/edits.js` 的 `locate()` 以「引文重叠，请分次选择」拒绝；分次修改时第一处改完第二处引文即在新稿中消失，实际是死路（v2.4 timeline 案例）。
2. revise 只按选中引文局部生成替换文本，不核对全文其余部分。Q1 packaging 案例中改稿把结尾弱请求改成 "Please send the quote as soon as possible."，与首段已有的 "it would help to receive your quote as soon as possible" 重复，破坏了「一轮改完就干净」的预期。

## What Changes
- **revise 重叠引文确定性合并（service 端）**：revise 执行前把同一字段内相互重叠/嵌套/相同的勾选引文合并为一组——合并 quote 取并集连续子串（原文逐字、天然可通过唯一性校验），problem/fix/why/comment 按原顺序带 `(1)(2)` 编号拼接，level 取组内最高档，id 取组内第一条；合并项由模型给出一个替换文本。单条组原样不变；互不重叠与跨字段不合并。合并前的逐项校验（id 唯一、routingOnly 拒绝、引文唯一出现）与 `locate()` 的重叠报错保留为最后防线，授权范围不扩大。
- **revise 提示词全文一致性规则**：生成替换文本前通读全文其余部分，核对是否已有相同请求、相同信息或近似措辞；替换后不得与全文其余内容重复或冲突，不得为消除重复改动 quote 范围外文字；problem 带 `(1)(2)` 编号的合并项须在同一替换文本中逐条解决全部编号问题。
- **客户端不改**：应用修改稿仍按原勾选问题逐条记 `modified` 历史（既有 `applyAcceptedHistory`）。
- 新增真实模型回归案例：结尾弱请求修复后不得与首段重复；嵌套引文合并不再报「引文重叠」。

## Capabilities
### New Capabilities
无。
### Modified Capabilities
- mail-review：审核修改（授权替换）——重叠/嵌套勾选引文的确定性合并（AC-R01～AC-R04）。
- mail-review：授权替换——revise 全文一致性规则（AC-C01～AC-C02）。

## Impact
`package/edits.js`（共享 span 解析 + 新增 `mergeSelected`）、`package/workflow.js`（revise 分支先合并再 locate）、`package/prompts.js`（revise 提示词）、`test/core.test.mjs`（契约测试）、`docs/cases-mvp`（新案例）；`package/client.js` 由构建重生成，前端逻辑未改。
