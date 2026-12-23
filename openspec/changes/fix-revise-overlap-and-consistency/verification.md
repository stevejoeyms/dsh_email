# 验证记录：fix-revise-overlap-and-consistency

日期：2026-12-23。基线：mail-2.4-rc4（ae0b2fc）+ 前序未提交变更。

## 已验证

- `npm run methods:check` 通过；`npm test` 59/59 通过，其中：
  - AC-R01~R03：嵌套引文（带/不带句号）与相同引文合并为单条（并集 quote、`(1)(2)` 编号 problem/fix/why/comment、最高 level、id 取组内首条），单条与不相交项保持原样；三区间传递重叠并为连续并集，仅相接不并；
  - AC-R03：`locate()` 对重叠输入仍抛「引文重叠，请分次选择」；routingOnly 拒绝不因合并绕过；`applyEdits` 对原成员 id/未知 id/数量不符整体拒绝（原子）；
  - AC-C01/AC-C02：revise 提示词含全文一致性、合并编号逐条解决、fix/comment 示例不得照抄等契约断言。
- `npm run build`（tsc + esbuild）通过；`npm run test:browser` 全量通过（含既有审核修改/回退场景，确认合并未改变前端授权与历史记录路径）。
- 新增真实模型回归题 `docs/cases-mvp/cases.round5.json` 的 R5a（改稿不再与首段重复）、R5b（嵌套引文合并），判据见 `rubric.round5.md`；Qwen3.8-Flash · low 真实链路结果见 `docs/verification/v025/REPORT.md`：
  - R5a 修提示词前 1 次复现旧缺陷（照抄 fix 示例导致 “as soon as possible” 两处）；加“fix、comment 示例措辞仅供参考，重复须改写”后 4/4 通过（含 3 次稳定性复跑）；
  - R5b 4/4 单条并集 edit、无「引文重叠」报错，替换句收窄承诺范围（2 次写成“confirmed in scope for Friday's v2.4”边界措辞，已记录）。

## AC 对照

- AC-R01 重叠/嵌套/相同引文合并：`mergeSelected` + 契约用例 + R5b。
- AC-R02 非重叠与跨字段不合并：契约用例（单批合并组+单条、跨字段、相接不并）。
- AC-R03 授权与校验不放松：`locate()` 报错保留、routingOnly 拒绝、原子 `applyEdits` 用例 + 浏览器回归。
- AC-R04 历史按原问题逐条：客户端 `applyAcceptedHistory` 未改，浏览器审核修改场景回归通过。
- AC-C01/AC-C02 revise 提示词：契约断言 + R5a 实测。

## 未验证 / 已知项

- #5 防重复是提示词约束，不是解析层确定性校验；模型个别采样仍可能照抄示例（修后 4/4 未见，但不外推）。
- 合并项按设计不保留单条的 `options`/`from` 元数据（revise 提示词不消费；历史仍由客户端原 `review.selected` 记录）——kimi 评审提示，已记录为有意取舍。
- 合并后编号文本较长时的真实模型处理质量，仅由 R5b 小样本观察。
