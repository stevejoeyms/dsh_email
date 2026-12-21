# 运行方法核对表

首行使用“收到谢谢”。其余使用新加坡会议邀请、改期和时间的中英混合输入。字数包含系统指令，不含用户输入。

|动作|分工|选用|系统提示字符|注入篇目|
|---|---|---|---:|---|
|write|写|精简版|1247|C02 C03 C05 C07 W01 W02 W06 X01|
|understand|理解|精简版|1452|C01 C02 C03 C04 X02 X03 X04 X05 E01|
|write|写|精简版|1607|C02 C03 C05 C07 W01 W02 W06 X01 X02 X03 X04 X05|
|rewrite|写、重写|精简版|1635|C02 C03 C05 C07 W01 W02 W06 W07 X01 X02 X03 X04 X05|
|local|选区|节点细则|1176|C02 W06 W07|
|revise|改稿|节点细则|1543|C02 W06 W07 R04|
|judge|裁决|精简版与节点细则|2710|C01 C02 C03 C04 C05 C06 C07 W01 W02 X01 X02 X03 X04 X05 R02 R03 E01|
|extract|风格提取|节点细则|1295|S01 S02 S03 E01|
|tune|风格调整|节点细则|1029|S02 S03 S04|
|learn|风格学习|节点细则|1029|S02 S03 S04|
|trial|试写|节点细则|2287|C05 C07 W06 X01 X02 X03 S04|
|plan|事实与待答事项|节点细则|2399|C01 C03 C04 C06 W01 X04 X05|
|plan|立场与责任|节点细则|2083|C02 C05 C06 X01 X02 X03|
|plan|结构与表达|节点细则|2498|C07 W01 W02 W03 W04 W05 X02 X03|
|review|完整性、准确性、逻辑|节点细则|4545|C01 C02 C03 C04 C06 W01 W02 X02 X03 X04 X05 R01 R02|
|review|清晰、得体|节点细则|3402|C07 W02 X01 X02 X03 X04 X05 R01 R02|
|review|商业风险|节点细则|2825|C02 C03 C05 C06 X04 R01 R02|

## 调优集覆盖

按静态入口统计，写作包含理解和执笔，审核包含三个分组。动态澄清、规划和裁决以运行 trace 为准。未命中仅表示此处未触发。E02 只供程序验收。

|编号|职责|命中题数 / 97|题号示例|
|---|---|---:|---|
|[C01　材料与邮件链](methodology/shared/sources.md)|理解、事实与待答事项、完整性、准确性、裁决|85|CF01a CF01b CF01c CF01i|
|[C02　意图与改写权限](methodology/shared/intent.md)|理解、写、立场与责任、准确性、商业风险、裁决、改稿、重写、选区|89|CF01a CF01b CF01c CF01i|
|[C03　事实台账](methodology/shared/facts.md)|理解、写、事实与待答事项、准确性、商业风险、裁决、重写|89|CF01a CF01b CF01c CF01i|
|[C04　缺口与澄清](methodology/shared/clarification.md)|理解、事实与待答事项、完整性、准确性、裁决|85|CF01a CF01b CF01c CF01i|
|[C05　商务留痕](methodology/shared/business.md)|写、立场与责任、商业风险、裁决、重写、试写|91|CF01a CF01b CF01c CF01i|
|[C06　论证核查](methodology/shared/argument.md)|事实与待答事项、立场与责任、逻辑、商业风险、裁决|66|CF01a CF01b CF01c CF01i|
|[C07　7Cs](methodology/shared/7cs.md)|写、结构与表达、清晰、得体、重写、试写、裁决|91|CF01a CF01b CF01c CF01i|
|[W01　读者与内容规划](methodology/write/content.md)|写、事实与待答事项、结构与表达、完整性、重写、裁决|89|CF01a CF01b CF01c CF01i|
|[W02　SCQA与行文顺序](methodology/write/scqa.md)|写、结构与表达、逻辑、清晰、重写、裁决|89|CF01a CF01b CF01c CF01i|
|[W03　分类归纳](methodology/write/grouping.md)|结构与表达|0||
|[W04　MECE](methodology/write/mece.md)|结构与表达|0||
|[W05　金字塔原理](methodology/write/pyramid.md)|结构与表达|0||
|[W06　成稿与双向核对](methodology/write/draft.md)|写、改稿、重写、试写、选区|25|CF02a CF03a CF03b CF05i1|
|[W07　修改与重试](methodology/write/revision.md)|改稿、重写、选区|4|CF06a CF06b CF06c CF22c|
|[X01　受众与面子威胁（FTA）](methodology/shared/fta.md)|写、立场与责任、得体、重写、试写、裁决|91|CF01a CF01b CF01c CF01i|
|[X02　跨文化表达与英语作为商务通用语（BELF）](methodology/shared/belf.md)|理解、写、立场与责任、结构与表达、准确性、清晰、得体、重写、试写、裁决|30|CF02a CF02b CF02c CF02d|
|[X03　请求、称呼、改期与表态](methodology/shared/market-communication.md)|理解、写、立场与责任、结构与表达、准确性、得体、重写、试写、裁决|21|CF06b CF10a CF10b CF17a|
|[X04　日期、排期与金额](methodology/shared/market-conventions.md)|理解、写、事实与待答事项、准确性、清晰、商业风险、重写、裁决|81|CF01a CF01b CF01c CF01i|
|[X05　东南亚往来](methodology/shared/southeast-asia.md)|理解、写、事实与待答事项、准确性、得体、重写、裁决|6|CF10a CF10b CF18a CF18b|
|[R01　多维审核](methodology/review/dimensions.md)|完整性、准确性、逻辑、清晰、得体、商业风险|66|CF01a CF01b CF01c CF01i|
|[R02　证据与风险判定](methodology/review/evidence.md)|完整性、准确性、逻辑、清晰、得体、商业风险、裁决|66|CF01a CF01b CF01c CF01i|
|[R03　问题合并与呈现](methodology/review/findings.md)|裁决|0||
|[R04　选择性改稿](methodology/review/apply.md)|改稿|0||
|[S01　样本清洗](methodology/style/samples.md)|风格提取|3|CF13a CF13b CF13c|
|[S02　风格提取](methodology/style/extraction.md)|风格提取、风格调整、风格学习|6|CF13a CF13b CF13c CF26b|
|[S03　示例去事实化](methodology/style/examples.md)|风格提取、风格调整、风格学习|6|CF13a CF13b CF13c CF26b|
|[S04　试写与调整](methodology/style/trial.md)|风格调整、风格学习、试写|5|CF26a CF26b CF26c CF26d|
|[E01　模型指令](methodology/execution/instructions.md)|理解、裁决、风格提取|22|CF02a CF03a CF03b CF05i1|
|[E02　程序校验](methodology/execution/checks.md)|程序验收|不注入|—|

W03 至 W05 在复杂规划中使用。R03 在审核组有候选、进入裁决时使用。R04 只用于勾选审核建议后的改稿，手动选区由 C02、W06、W07 约束。可用 [三道补充题](../test/routing-cases.json) 分别检查。
