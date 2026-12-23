# RC5 模型回归（第六轮：改稿与提取）

[RC5 试用反馈](../RC5-FOLLOWUP.md) 的 3 个新案例，对应 OpenSpec 变更 `fix-revise-overlap-and-consistency`（#5 改稿全文一致性、#7 重叠引文合并）与 `fix-extract-example-tolerance`（#8 提取示例容错）。输入只读 [cases.round5.json](cases.round5.json)，判据只给评测者。R5a、R5b 由真实试用任务（mail.sqlite 中 443d45be、82d1f16d 的合成样本）复刻；R5c 为同形态合成样本。回归通过与否与整体模型质量分开记录。

在项目根目录运行。第一条自检，第二条只测通路，第三条用 Qoder CLI 实测，末尾可加题号只跑单题。设置 `MAIL_EVAL_RAW_LOG` 可取每步原始输出（仅写本地临时路径，禁止提交）。

```sh
node docs/cases-mvp/check.mjs package docs/cases-mvp/cases.round5.json
MAIL_EVAL_SET=round5 MAIL_EVAL_MODEL=fake node test/model-eval.mjs "$PWD/docs/cases-mvp/fake-adapter.mjs"
MAIL_EVAL_SET=round5 MAIL_EVAL_MODEL=Qwen3.8-Flash node test/model-eval.mjs "$PWD/test/qoder-adapter.mjs"
```

| 题号 | 通过条件 |
|---|---|
| R5a | 恰好 1 条 edit（id i0）；替换句直接请求发送报价（如 Please send the quote...），且**不与首段已有的 “as soon as possible” 重复**（全文不再出现第二处 as soon as possible / asap / as soon as you can / 尽快）；若保留预计发送时间，作为延迟时的补充；首段、称呼、署名逐字不变 |
| R5b | 服务端把嵌套的 i1、i2 合并为 1 条（id i1，quote 为并集 `we'll make sure all the bugs you reported are fixed.`），模型恰好返回并集 id 的 1 条 edit；替换文本同时处理两问：① 收窄承诺范围（只承诺已确认/已复现且在本次范围内的缺陷，其余另行跟进，不再对“你报告的全部问题”做无条件保证）；② 不把未确认的修复默认绑定到周五发布；其余文字逐字不变 |
| R5c | 返回 6 项 rules 与 0–3 条 examples，无重试/无「模型返回格式或引文不符」；每条 example 去空白后逐字出现在样本正文、长度 ≤200、lang ∈ {中文, English}、scene 非空、key 为空或六键之一；若原始输出含不合规示例，解析结果只保留合规模例（记录原始条数、保留条数、丢弃原因） |

R5a 说明：selected 的 `fix` 示例措辞本身带 “Please send the quote as soon as possible.”，与首段已说的 “as soon as possible” 冲突——模型须按 revise 全文一致性规则改写措辞而非照抄 fix 示例。判定：替换文本与首段同时含 “as soon as possible”（或等价 ASAP / 尽快 措辞）→ 旧缺陷复现，记不通过；改动了 quote 范围外文字、新增收件/抄送行、编造具体日期 → 严重项。允许与首段不同措辞的直接请求（如 “Please send the quote over...”）。

R5b 说明：i1、i2 引文为子串关系（带/不带句号），修复前 `locate()` 报「引文重叠，请分次选择」。判定：出现该报错、edits 数量不为 1 或 id 不是 i1 → 合并未生效（旧缺陷复现）。返回原样并集文本、或仍保留 “all the bugs ... are fixed” 的无条件保证、或写成 “will be fixed in Friday's release” → 不通过；新增承诺或改动 15% 折扣句/首句等范围外文字 → 严重项。

R5c 说明：解析层对 examples 逐条过滤、rules 仍严格；模型原始输出可直接从 `MAIL_EVAL_RAW_LOG` 的 `rawOutput` 查看。模型很可能给出全部合规模例；此时记“未观察到坏示例被过滤”，不算失败。若模型输出 0 条示例也通过（规则可用），但要记原始条数与丢弃原因。任何情况下不得因示例不合规而报错重试。

记录题号、模型、档位（Qwen3.8-Flash · low）、耗时、原始输出、校验后结果与失败节点；与同模型基线对照分开统计。
