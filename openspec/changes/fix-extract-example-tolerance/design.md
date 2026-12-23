## Context
extract 提示词要求模型同时返回六项规则与至多 3 个表达示例（`examples[{text,lang,scene,key}]`）。现状解析（`package/prompts.js` extract 分支）：rules 严格校验六键完整唯一；examples 走 `list(rawExamples, …)` all-or-nothing 校验（text 非空且 ≤200 字、lang 枚举、scene 字符串、key 合法、`corpus.includes(squash(text))`），任一条不合规即 `valid()` 抛错。`package/workflow.js` 的 step 对 parse 失败置 `repair=true` 并抛 `MailError(…, true)`，最多 3 次尝试后失败，界面 toast「模型返回格式或引文不符」。examples 是风格卡的增强信息，不应让其瑕疵连累已成立的六项规则。

## Goals / Non-Goals
- Goals：extract 在示例部分不合规时仍能成功返回规则并保留合规模例（#8）；用户能知道实际提取了几条示例。
- Non-Goals：不放宽 rules 校验；不改变示例红线（仍须逐字来自样本语料）；不改变示例字段白名单与上限 3；不改 import/保存流程与数据格式。

## Decisions
1. **校验分层**：rules 保持原有严格校验与失败重试路径；examples 改为逐条过滤——`examples` 非数组按 `[]` 处理；逐条检查 `text(e.text)`、`e.text.length <= 200`、`['中文','English'].includes(e.lang)`、`str(e.scene)`、`!e.key || keys.includes(e.key)`、`corpus.includes(squash(e.text))`；不合规条目静默丢弃，不抛错、不触发重试。
2. **去重与上限**：对通过过滤的条目按 `squash(e.text)` 去重（保留首条），再 `slice(0, 3)`。先过滤后截断，避免坏条目占用 3 个名额；输出仍按白名单映射 `{text, lang, scene, key?}`。
3. **保留数**：返回值结构不变 `{rules, examples}`，保留数即 `examples.length`；`StylePage.tsx` 导入 `onDone` 时 `toast(\`示例提取 ${(candidates ?? []).length} 条\`)`。
4. **测试调整**：既有 AC-SE 用例中断言「伪造摘录抛错」改为「伪造摘录被丢弃、rules 正常返回」，并补充过滤边界契约。

## Acceptance Criteria
- AC-X01 示例逐条过滤：rules 合法时，examples 中伪造（不逐字命中样本）、超 200 字、lang 非法、key 非法、空 text 的条目被静默丢弃，合规模例保留；不抛错、不触发 repair 重试。
- AC-X02 rules 仍严格：rules 缺失、键非法/重复、非 6 项等仍抛 invalid，走既有重试与失败提示。
- AC-X03 上限与去重：按规范化文本去重后最多保留 3 条；`examples` 缺失或非数组返回 `[]`；合规示例超过 3 条时取前 3 条不报错。
- AC-X04 保留数与界面提示：extract 返回 `{rules, examples}`；导入完成后界面提示「示例提取 N 条」。

## Risks / Trade-offs
- 模型输出整体质量差时可能提取到 0 条示例而用户只看到 toast；规则仍可用，用户可手动添加示例删除/补充（既有 UI）。
- 逐条过滤意味着部分不合规示例静默消失而非提示用户逐条原因——与「不打断提取」的目标一致，避免重试长延迟。
- 真实模型下的提取成功率与示例命中质量需真实模型验证（见 verification.md）。

## Migration / Rollback
无数据迁移；回滚还原 `package/prompts.js` extract 分支与 `src/mail/StylePage.tsx` 提示。
