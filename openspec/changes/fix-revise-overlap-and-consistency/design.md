## Context
审核固定三组并行产出 candidates，judge 按「按事实、用户决定与修改目的合并；同一引文内的独立风险不得合并」输出清单；用户勾选后由 revise 动作生成局部替换（`package/edits.js` 的 `locate`/`applyEdits` 只信任本次原稿与勾选项，强制每项唯一可定位且两两不重叠，模型只返回 `{edits:[{id,replacement}]}`）。`package/prompts.js:40` 的 revise 提示词只规定「仅替换 quote 范围、不越权」，未要求替换文本与全文其余部分核对一致性。客户端 `src/mail/engine.ts` 构建 revise 输入（`selected` 含 case 的 problem/fix/why 与 `comment`），`acceptProposal` 按原勾选问题逐条 `applyAcceptedHistory` 记 `modified`。

## Goals / Non-Goals
- Goals：同句多问题一并勾选可一次改完（#7）；改稿替换文本不与全文其余部分重复或冲突（#5）；授权边界、逐字替换、校验最后防线与历史记录语义不变。
- Non-Goals：不做跨字段合引文；不修改审核/裁决的分项规则（同句独立风险仍分列）；不允许模型整封重写；不改前端与数据格式。

## Decisions
1. **合并发生在服务端 revise 执行前，客户端输入原样。** 在 `package/edits.js` 抽出单条 span 解析 `spanFor`（与 `locate` 共用：非空/唯一 id、逐字段唯一命中、重复引文报错），新增纯函数 `mergeSelected(input)`：
   - 校验与 locate 一致：`selected` 非数组/空/重复 id 原样返回交由 locate 抛「请选择修改项」；`routingOnly` 先于合并拒绝（否则合并后可绕过「发送设置不参与正文修改」）；单条 quote 定位失败按既有报错抛出。
   - 同一字段内 `a.start < b.end && b.start < a.end` 视为重叠（含完全相等与嵌套），以传递闭包分组；相邻不合并，跨字段不合并。
   - 多条组生成合并项：`id` 取组内第一条（原 id 唯一，不与未合并项冲突）、`level` 取最高档、`quote = fieldText.slice(minStart, maxEnd)`（连续并集，子串唯一则并集唯一）、`problem`/`fix`/`why`/`comment` 按原顺序以 `(1)…(2)…` 编号拼接（空字段不占编号但仍保留原序号）、其余字段丢弃。单条组保留原对象。
   - 返回顺序按组内第一条在原 `selected` 中的出现顺序；无合并时返回原 input 引用。
2. **`locate()` 保留为最后防线。** `package/workflow.js` revise 分支：`input = mergeSelected(input); locate(input)`。之后 `prompt('revise', input)` 与 `parse→applyEdits(input, v)` 都使用合并后的 input；模型对合并 id 返回一个 replacement，`applyEdits` 的 id 匹配、数量一致、字段白名单、正文非空、不得增删邮件头校验全部不变。
3. **历史语义不变。** 合并只影响发给模型的 selected；客户端 `review.selected` 仍为原问题 id 列表，应用修改稿时 `applyAcceptedHistory` 对每条原问题记 `modified`（AC-R04）。合并项的替换同时覆盖组内全部问题，符合「已改待复核」的状态含义。
4. **提示词两条硬规则（`package/prompts.js:40`）**：
   - 全文一致性：生成替换文本前通读当前稿全文其余部分，核对是否已有相同请求、相同信息或近似措辞；替换后不得与全文其余内容重复或冲突，不得重复表述已有请求，也不得为消除重复改动 quote 范围外文字（授权边界优先，局部无解时保持局部最小改法）。
   - 合并条目：`problem` 带 `(1)(2)` 编号的 selected 条目表示多个问题共用同一 quote 范围，`replacement` 须逐条解决全部编号问题，不得只处理其一。

## Acceptance Criteria
- AC-R01 重叠/嵌套/相同引文合并：同一字段内重叠的勾选引文在 revise 前合并为一条：quote 为并集连续子串，problem/fix 带 `(1)(2)` 编号，id 为组内第一条；模型只需对该 id 返回一个 replacement，结果正确应用到并集范围。
- AC-R02 非重叠与跨字段不合并：互不重叠的引文逐条保留；同一批可同时有合并组与单条项；数量与原文一致。
- AC-R03 授权与校验不放松：合并前仍做逐项校验（routingOnly 拒绝、引文必须唯一出现、重复/定位不唯一报错）；`locate()` 对重叠输入的报错保留；applyEdits 字段/数量/邮件头校验不变；替换只作用于并集范围，范围外逐字保留。
- AC-R04 历史按原问题逐条：应用修改稿时每个原勾选问题分别记 `modified`（前端既有机理不变）。
- AC-C01 revise 提示词含全文一致性硬规则：生成前通读全文其余部分，不得引入重复/冲突，不得为消除重复越权改动。
- AC-C02 revise 提示词要求合并编号条目在同一 replacement 中逐条解决全部问题。

## Risks / Trade-offs
- 合并项的问题文本变长（编号拼接），模型需在同一 replacement 里处理多个问题；质量依赖真实模型，契约层只保证管路正确（真实模型回归见 cases-mvp 新案例与 verification.md）。
- 「全文一致性」要求模型读取 selected 之外的正文；模型可能因此越界产出大段替换，`applyEdits` 只接受 quote 范围内的替换，越界输出会在解析/校验层被拒或仅局部生效（不扩大权限）。
- merged id 取组内第一条：若模型误用第二条的 id 返回 edit，`applyEdits` 找不到匹配 id → 报「修改范围错误」→ 既有有限重试；提示词要求「对应原id」，selected 中只出现合并后的 id，风险低。

## Migration / Rollback
无数据迁移；回滚还原 `package/edits.js`、`package/workflow.js`、`package/prompts.js` 三处改动。提示词变化使旧 review checkpoint 的 judge 摘要失效，属既有摘要机制。
