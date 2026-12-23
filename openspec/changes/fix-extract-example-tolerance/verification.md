# 验证记录：fix-extract-example-tolerance

日期：2026-12-23。基线：mail-2.4-rc4（ae0b2fc）+ 前序未提交变更。

## 已验证

- `npm run methods:check` 通过；`npm test` 59/59 通过，其中：
  - AC-SE/AC-X01：伪造摘录（不逐字命中样本）被静默丢弃，六项 rules 正常返回；extract 系统提示词含六项 key 白名单约束（本轮实跑补回并加断言）；
  - AC-X01~X03：超 200 字、非法 lang、非法 key、空 text、非对象条目、缺失/非数组 examples、跨样本拼接被过滤；按 squash 文本去重后取前 3；200 字保留 / 201 字丢弃；rules 非法（缺键、重复键、非 6 项）仍抛 invalid 走既有重试。
- `npm run build` 通过；`npm run test:browser` 全量通过（导入流程）。
- StylePage 导入完成 toast「示例提取 N 条」已接线（`src/mail/StylePage.tsx` onDone）。
- 真实模型 Qwen3.8-Flash · low（R5c + round2 TC24b，见 `docs/verification/v025/REPORT.md`）：
  - 修提示词后 R5c 1 次调用成功：6 项合法 rules + 3 条逐字来自样本的示例，无重试；
  - 修提示词前观察到弱模型返回非法 key（称呼/结构/收尾/格式）导致 3 次重试后失败——原因是上一批 style-examples 重写 extract 提示词时丢了 key 白名单，本轮已补回，这属于本轮真实回归带出的真实缺陷；
  - round2 TC24b（extract）仍出现 1 次「模型返回格式或引文不符」（3 次未过），属真实模型对六项规则的遵循问题，记录不做重试放宽。

## AC 对照

- AC-X01 示例逐条过滤：`package/prompts.js` extract 分支逐条 filter + AC-SE/AC-X01 用例。
- AC-X02 rules 仍严格：AC-X01~X03 用例中的 rules 失败分支。
- AC-X03 上限与去重、examples 非数组返回 []：AC-X01~X03 用例。
- AC-X04 保留数与界面提示：返回结构不变；StylePage toast 已在浏览器测试路径覆盖（不单独断言 toast 文案）。

## 未验证 / 已知项

- 真实模型下“坏示例被过滤且 rules 成功”的巧合现场在 R5c/TC24b 未出现（模型输出要么全合规、要么规则本身非法）；过滤逻辑由契约测试保证。
- 解析层用 squash 空白压缩后匹配，允许示例跨换行，与提示词“120 字以内”上限略宽（解析允许 200 字，属既有契约），未改。
