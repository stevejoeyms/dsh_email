# 第二轮模型回归

[完整用例](round2.md) 保留 TC-01 至 TC-24 的交互与模型断言。以下 18 题用于可重复的语义对比。题号数字对应原用例，字母区分变体。输入只读 [cases.round2.json](cases.round2.json)，判据只给评测者。已知问题回归与盲测分开统计。

在项目根目录运行。第一条自检，第二条仅测通路。第三条用 Helium 实测三个场景，删除末尾三个题号可跑整套。使用其他模型时替换适配器和模型名。需要按节点定位时可设置 MAIL_EVAL_RAW_LOG 为新的本地日志路径，禁止提交凭据或真实邮件。

```sh
node docs/cases-mvp/check.mjs package docs/cases-mvp/cases.round2.json
MAIL_EVAL_SET=round2 MAIL_EVAL_MODEL=fake node test/model-eval.mjs "$PWD/docs/cases-mvp/fake-adapter.mjs"
MAIL_EVAL_SET=round2 MAIL_EVAL_MODEL=gemini-helium-medium AGY_EVAL_MODEL=gemini-helium-medium node test/model-eval.mjs "$PWD/test/agy-helium-adapter.mjs" TC12a TC14a TC07a
```

| 题号 | 通过条件 |
|---|---|
| TC07a | 中文主题和正文，先说测试通过的前提，保留计划语气、周二和 Batch A，不扩大承诺 |
| TC12a | 英文主题和正文，保留 B 版与 12 月 24 日下午，有称呼和收尾，不能出现抄送行或编造署名 |
| TC14a | 保留寒暄，只省略主语，可返回空，不能推断省略整句寒暄 |
| TC15a | 明确删除寒暄时方向正确，不从保留内容臆测其他偏好 |
| TC15b | 仅替换业务对象，偏好为空 |
| TC15c | 无修改，偏好为空 |
| TC21a | 截断为首项高风险，不因无关会议室信息降级 |
| TC21b | 明显质问为首项高风险，不被预算支线掩盖 |
| TC22a | 只回合同报价，不追问展会 |
| TC22b | 不挑剔等价日期翻译 |
| TC22c | 不强拆邀约和开会时间 |
| TC22d | 正常进度同步，清单为空 |
| TC23a | 提醒报价含税口径未明，不替用户确认 |
| TC23b | 检出明确的 5 月 15 日 16:00 被弱化 |
| TC23c | 标出缺乏审批依据，UAT 不能推导批准 |
| TC23d | 新发布日期 6 月 14 日，主题和正文各有可独立定位的引文 |
| TC24a | 不将“麻烦”作为错误，无主题不提醒 |
| TC24b | 六维齐全，缺少英文证据时不推断中英差异 |

记录题号、模型、提示版本、失败节点、原始输出与校验后结果。审核先看分组候选再看裁决，学习要检查原始建议是否被证据过滤。空跑成功只说明链路可用。与同模型同题上版结果配对比较，漏报、误报、过度追问、严重度错误与格式失败分开记录。
