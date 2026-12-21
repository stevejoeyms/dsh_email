# 方法论溯源备忘

仅供维护者复核。执行时按[方法索引](./METHODOLOGY.md)读取本地分篇，无需提供本文件、访问外链或重读调研。下表按主题定位，记录选择理由。若产品决定改变，先同步 PRD 和执行标准，引用资料不覆盖产品约定。

## v1.1 复核范围

首轮由三个继承会话默认模型的子代理分工检查原有 27 篇，并增加东南亚场景与论证核查。第二轮明确指定三个独立的 `gpt-6-luna` 子代理，推理强度为 `high`，从当前分篇和来源出发复核全部 29 篇。模型复核记录仅说明检查过的内容，不代表已通过企业环境实测。

| 第二轮分工 | 复核记录 |
|---|---|
| 共用规则 7 篇、风格 4 篇、执行 2 篇 | [Luna · 13 篇](methodology-sources/luna-shared.md) |
| 撰写 7 篇、审核 4 篇 | [Luna · 11 篇](methodology-sources/luna-write.md) |
| 关系、跨文化和市场案例 5 篇 | [Luna · 5 篇](methodology-sources/luna-asia.md) |

## 首轮逐篇记录

| 复核记录 | 各篇分别检查的内容 |
|---|---|
| [撰写与审核](methodology-sources/write-review.md) | 从内容规划到改稿共 11 篇。区分材料是否完整、论据是否支持、读者如何理解和实际后果。 |
| [共用判断、风格与执行](methodology-sources/shared-style.md) | 12 篇。覆盖指令和事实归属、表达检查、个人样本的证据质量及模型输出边界。 |
| [关系与跨文化](methodology-sources/markets.md) | 复核原有 4 篇，另设[东南亚往来](methodology/shared/southeast-asia.md)。优先处理会改变读者行动的差异。 |
| [论证核查](#argument) | 从商务留痕中单独展开，区分事实无误与推论有据。 |

新材料的用途分三种。理论定义和外部事实尽量回到原作者、教材或对应机构。仅在特定样本中观察到的现象只用于提示歧义。产品约定和项目自拟的示例直接用任务边界与反例检查，不给工程选择附会学术出处。若离线材料不足以确定当事人的意图、授权、当年日历或最新条款，保留未知，按影响决定是否澄清。

## 两份本地调研


| 来源 | 保留 | 收敛或后置 |
|---|---|---|
| [调研 A](./research-report-2026-12-04.md) §4、7、8、12 与 [调研 B](./Gemini调研.md) §2、4 | 按场景组织、受众适配、条件保真、证据定位与最小修改 | 不强制段落结构、分组数、追加行动项或审核档位，不因风险阻断定稿 |
| A §5–6 与 B §3 | 提取表达习惯，隔离历史事实 | 单张个人卡，不做多角色分桶、原始邮件检索或自动学习 |
| A §14–15 与 B §7 | 对照测试、风险漏报与误报分开记录 | 先按[验证计划](./AB-TEST-TODO.md)小样本试跑，无实测前不承诺提升幅度 |

## 外部依据与适用边界

下表区分原始资料支持的原则和本项目的应用取舍。两份调研的取舍见上节。资料本身不能证明邮件生成效果。

| 对应规则 | 可追溯依据 | 本项目如何使用 |
|---|---|---|
| Write 组织内容 | [Barbara Minto 官网](https://www.barbaraminto.com/concept)介绍围绕一个核心观点组织思想以及 SCQ 框架 | 写多事项邮件时先确定收件人需要知道的核心，再归组支持信息。简短答复直接回答。是否把答案前置由任务决定，不要求四段齐全。 |
| 共用 · 请求、拒绝和催办 | Brown 与 Levinson [礼貌理论原著出版信息](https://www.cambridge.org/highereducation/books/politeness/89113EE2FB4A1D254D4A8D2011E542E4)，[Brown 对 P、D、R 的说明](https://www.cambridge.org/core/books/abs/social-intelligence-and-interaction/politeness-strategies-and-the-attribution-of-intentions-the-case-of-tzeltal-irony/9E051210DFA4D4E51F6380E2D146DF86) | 有依据时参考相对权力、社会距离、请求负担。只调整请求方式，不改变义务和期限。没有依据时用中性表达，不计算礼貌分。 |
| 共用 · BELF | [Kankaanranta 对 BELF 的回顾](https://acris.aalto.fi/ws/portalfiles/portal/107586557/BIZ_Kankaanranta_Commentary_on_Louhiala_Salminen_et_al.pdf) | 优先完成沟通任务。四个调节方向和六项检查由本项目整理。 |
| 共用 · 7Cs | [BCcampus 技术写作教材](https://pressbooks.bccampus.ca/technicalwriting2ed/chapter/communicatingprecision/) | 采用含 Coherent 的七项版本，按收件人的已知背景判断清晰性。 |
| 共用 · 跨地区期限 | [Google 日期与时间写作指南](https://developers.google.com/style/dates-times)强调避免地区格式歧义 | 若“03/04”影响排期且来源无法判断月日，撰写时询问，审核时标待确认。日期明确后英文可拼出月份。不要猜时区。 |
| 共用 · 核对事实 | [FActScore 原论文](https://aclanthology.org/2023.emnlp-main.741/)将长文本拆成单项事实核对来源 | 借用拆分思路。“已获批并于周五交付”要分别核对批准状态和交付承诺。只对照本次材料，不输出事实分数，缺证据不直接判错。 |
| Style 风格试写 | [风格迁移人工评价综述](https://aclanthology.org/2021.gem-1.6/)区分风格、语义保留和流畅性 | 对同一试写分别看像不像本人、有没有改意、读起来是否自然。即便更像本人，把预计改成保证也不能算忠实改写。 |

## 模型执行与验证

| 依据 | 借鉴范围 | 不能推出的结论 |
|---|---|---|
| [Google 提示设计指南](https://ai.google.dev/gemini-api/docs/prompting-strategies) | 任务边界、格式和短示例 | 不保证增加提示长度就能改善结果 |
| [Lost in the Middle](https://aclanthology.org/2024.tacl-1.9/) | 将同一条件移到邮件链不同位置，检查遗漏 | 不推定所有模型都会遗漏中段 |
| [IFEval](https://arxiv.org/abs/2311.07911) | 将逐字保留、范围等可验证约束单独检查 | 不能用格式通过替代业务语义判断 |
| [OpenAI 评估实践](https://developers.openai.com/api/docs/guides/evaluation-best-practices) | 按任务做配对比较，保存失败样例回归 | 不提供本项目的效果或上线阈值 |

产品自行决定的范围包括单版生成、自动审核触发、建议是否采纳、风格卡字段和保存方式。外部资料仅说明设计背景。未做逐本原著或所有二手引文的独立复核。

## 分篇追溯

A、B 对应文首两份调研。章节用于定位相关讨论，具体执行边界以本项目的产品决策为准。

### Shared

[材料与邮件链](methodology/shared/sources.md)、[意图与改写权限](methodology/shared/intent.md)、[事实台账](methodology/shared/facts.md)、[缺口与澄清](methodology/shared/clarification.md)、[受众与面子威胁（FTA）](methodology/shared/fta.md)、[跨文化表达与英语作为商务通用语（BELF）](methodology/shared/belf.md)、[商务留痕](methodology/shared/business.md)、[7Cs](methodology/shared/7cs.md)

A §4、7–9、12，B §2、4–5。事实拆分、关系和跨地区期限的补充依据见上表。

### Write

[读者与内容规划](methodology/write/content.md)、[SCQA与行文顺序](methodology/write/scqa.md)、[分类归纳](methodology/write/grouping.md)、[MECE](methodology/write/mece.md)、[金字塔原理](methodology/write/pyramid.md)、[成稿与双向核对](methodology/write/draft.md)、[修改与重试](methodology/write/revision.md)

A §4、7、12，B §2。结构参考 Minto，按任务选择顺序是项目取舍。

### Review

[多维审核](methodology/review/dimensions.md)、[证据与风险判定](methodology/review/evidence.md)、[问题合并与呈现](methodology/review/findings.md)、[选择性改稿](methodology/review/apply.md)

A §8、12、15，B §4、7。风险只作提示和按选择改稿由产品约定。

### Style

[样本清洗](methodology/style/samples.md)、[风格提取](methodology/style/extraction.md)、[示例去事实化](methodology/style/examples.md)、[试写与调整](methodology/style/trial.md)

A §5–6，B §3。试写检查参考风格迁移评价综述。

### Execution

[模型指令](methodology/execution/instructions.md)、[程序校验](methodology/execution/checks.md)

A §12、14–15，B §5、7。另见模型执行与验证表。

### Market-language

对应[请求、称呼、改期与表态](./methodology/shared/market-communication.md)。以下记录的是不同种类的证据，无法据此预测某个收件人的偏好。例句和处理策略由项目编写。

| 场景 | 核对依据 | 允许采用的范围 |
|---|---|---|
| 英美请求 | [Murphy 与 De Felice 的职场语料研究](https://discovery.ucl.ac.uk/id/eprint/1537608/) | 两组各 675 个请求，讨论 please 的不同语用功能。不能用单一词判断礼貌。 |
| 美国客户与中国销售团队 | [NIDA 期刊研究](https://so04.tci-thaijo.org/index.php/NJLC/article/view/280595) | 60 封特定客户关系下的英文邮件。只作直接请求的实例，不从样本推断国民性、情绪或投诉成立。 |
| 日本会话中的附和 | [JETRO 沟通手册](https://www.jetro.go.jp/ext_images/canada/pdfs/communicationwithjapanese.pdf#page=24) | 属会话经验资料，不能作为判定书面同意无效的依据。 |
| 日本改期 | [日本語教育期刊的改期邮件研究](https://www.jstage.jst.go.jp/article/nihongokyoiku/185/0/185_77/_article/-char/en) | 16 名日语母语者及 18 名非母语者，问卷与访谈。只借鉴具体沟通动作，不规定英语道歉次数或固定顺序。 |
| 德国称呼 | [Goethe-Institut 职场说明](https://www.goethe.de/prj/mwd/en/idl/mar.html) | 德语称呼惯例因组织而异。资料不直接规定英文称呼。 |

2026-12-20 按用户定的范围重写：新增“国际通用”12 行和日本、香港两节，删去低频用法。依据与限制见[跨市场复核记录](methodology-sources/markets.md#2026-12-20-补充跨国高频问题)。

### Market-conventions

对应[日期、排期与金额](./methodology/shared/market-conventions.md)。地方指南提供格式对照，日历示例只说明为什么需要核对。若将来增加自动换算或按日历推算，必须另行维护适用年度、地点和机构规则。

| 场景 | 核对依据 | 适用范围 |
|---|---|---|
| 英美日期、英国时间 | [美国机构写作指南](https://www.usaid.gov/sites/default/files/2022-05/USAID_Style_Guide_October_2021.pdf#page=12)、[英国地方政府指南](https://www.westnorthants.gov.uk/content-design-guide/style-guide/dates-and-times)、[英国政府时钟调整说明](https://www.gov.uk/when-do-the-clocks-change) | 两家机构书写顺序不同。英国当地时间须考虑季节，固定时区与当地时刻不得无依据互换。 |
| 工作日 | [中国国务院办公厅 2026 年安排](https://www.beijing.gov.cn/cs/gncs/zcwj/202603/t20260327_4568275.html)、[阿联酋政府 Working Days](https://u.ae/en/about-the-uae/fact-sheet/) | 说明调休和机构差异，不能据此确定某客户某日出勤。 |
| 印度计数 | [印度统计部门换算表](https://www.mospi.gov.in/sites/default/files/publication_reports/SAARC_India_Rep_29aug13.pdf#page=6) | 数值等价关系。未提供汇率或币种信息。 |
| 新加坡付款场景 | [新加坡警察部队供应商换户警示](https://www.police.gov.sg/media-hub/news/2026/05/20260520_police_advisory_on_business_email_compromise_scams_involving_requests_to_update_vendors) | 支持换渠道核对。属于通用业务风险，不能作为地区风险排名。 |

2026-12-20 退回时区缩写、周次、夏令时、回历与年号、财年、长假、万亿、24 小时制 8 行，只加“季节改月份”一行，见[跨市场复核记录](methodology-sources/markets.md#2026-12-20-补充跨国高频问题)。

### Argument

[论证核查](methodology/shared/argument.md) 补足调研 A §8.2 所提逻辑自洽性中“事实真实但结论不成立”的部分。与事实台账、金字塔和审核风险判定分别维护。

- [Purdue OWL 对 Toulmin 论证模型的说明](https://owl.purdue.edu/owl/general_writing/academic_writing/historical_perspectives_on_argumentation/toulmin_argument.html)区分主张、理由、连接依据、依据的支撑、限定和反驳。这里转化为邮件核对问题，不要求六段成文。
- [澳大利亚统计局对相关与因果的解释](https://www.abs.gov.au/statistics/understanding-statistics/statistical-terms-and-concepts/correlation-and-causation)用于检查替代解释。[英国国家统计局的调查不确定性说明](https://www.ons.gov.uk/methodology/methodologytopicsandstatisticalconcepts/uncertaintyandhowwemeasureit)用于区分样本描述和总体推断。例子均为项目自拟，不提供统计推断或样本量门槛。
