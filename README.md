# DSH 邮件助手

个人桌面插件，面向本机 DeepSeek Harness 0.3.0-rc.1。Node 24/26、npm，执行 npm ci、npm run build，开发验证用 npm test 和 npm run test:browser（需本机 Chrome）。构建后的 package/ 是 DSH 插件根目录，可用 npm pack ./package 生成安装包。通过 DSH 插件管理导入，启用后从侧栏打开。默认跟随 DSH 模型，可在设置中分别指定。

任务、版本与风格在当前 DSH 配置目录明文保存。模型可能远程处理输入，请仅使用虚构或获授权材料。样本仅在主动提取时传给模型，插件不保存样本。请核对定稿后自行复制发送。未进行企业安全审计。

src 是 React 界面和任务状态，限定经 RPC 访问 package 中的存储与模型工作流。服务端拥有版本冲突检测和审核复用判断，客户端拒绝迟到结果。单用户单写入窗口，写入冲突时保留当前页面内容供复制。测试使用临时目录、合成材料和受控模型流，真实模型验收单列。规范与验证记录见 openspec。

## 安装与试用

本机 DeepSeek Harness 的命令行位于应用包内。以下在项目根目录执行，安装源为本地插件目录。使用压缩包时先解压，进入包含 package 目录的上级目录后执行同一命令。目录模式可能创建指向源目录的链接，安装后请保留目录。

```sh
DSH="/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh"
"$DSH" plugin --profile desktop add "$PWD/package"
```

重启对应的 Harness 后从侧栏打开「邮件助手」。本次验证采用相同应用的独立 web profile，未替用户安装到日常桌面配置。

- 首页输入随内容增高，自写内容和示例都可以清空，已编辑时先确认。首次可选「会议纪要同步」填入虚构材料。点击箭头后才开始调用模型。手改不会触发自动审核。
- 在「设置」选择模型、术语和默认语言。思考模式按所选模型的可用档位展示，跟随全局会继承模型和档位。打开设置或点击「刷新模型」重取目录。审核固定三组覆盖六维，内部仍可用六组。并发上限 1 到 6，默认 3，限流后降低并发可复用成功组。
- 撰写默认自动判断复杂程度，可手动选择。简单邮件直接成稿，复杂邮件分头分析事实、责任和表达，再统一撰写。
- 备注与回答供本封邮件后续使用，可在理解或背景页更正、撤回。回答会默认勾选对应引文，可手动取消。只有勾选的引文可以改。审核入口调参可单独重新生成整封。定位不唯一或相互重叠时请分次选择或手动选区。底部无选区时为整封重写。
- 「发送前自查」可以定位占位符或成稿缺口。抄送需在邮箱中设置，确认提醒不会代为发送。带横线的选项点开后逐项填写，确认后再生成。
- 当前稿已审核且清单为空时直接定稿，其他情况可回看右侧清单。旧稿审核不代表当前稿已审。旧版本未经范围校验的审核候选稿需重新生成，已保存的版本仍保留。
- 审核不完整时点击「重试」。原稿、模型、方法和配置一致时复用成功组。更改内容后重新审核。只有本人确认后才能使用定稿复制按钮。
- 风格样本提取会把清理后的内容交给选定模型。确认风格卡前请检查是否夹带姓名、数字等事实。插件不保存样本原文；确认保存后的脱敏短示例随风格卡保存，可编辑、停用或删除，停用后新请求不再引用。风格卡、任务记录和设置位于当前 profile 的 email-copilot/mail.sqlite。清空任务不清空风格与设置。

第二轮试用的 [24 条验收用例](docs/cases-mvp/round2.md) 和 [18 道模型回归题](docs/cases-mvp/rubric.round2.md) 已加入测试集。

## 开发和验证

- `npm ci` 安装锁定依赖。修改 src 后执行 `npm run build` 更新 package/client.js。运行时无需开发服务器。运行 `npm pack ./package` 可重新打包。
- `npm test` 验证存储、结构化输出、模型流和失败恢复。`npm run test:browser` 在 Chrome 中使用打包客户端、实际服务和受控模型，检查撰写、审核、风格与首页操作。
- `test/dsh.mjs` 只面向独立、无真实凭据的本机 DSH web profile。为每轮设置不同的临时 HOME 和 DSH_HOME，设置 DSH_TELEMETRY_MODE=DISABLED。用上面的 CLI 执行 `plugin --profile web add "$PWD/package"` 和 `web --no-open --host 127.0.0.1 --port 0`。把临时访问地址仅作为本地环境变量 DSH_WEB_URL，MAIL_EVIDENCE 指向空截图目录，运行 `node test/dsh.mjs`。不要把带令牌的地址写入文档。
- 合成模型验证另起空白环境，增加 `plugin --profile web add "$PWD/test/provider"`。启动 web 与测试时均设置 MAIL_FIXTURE=1。测试适配器无外部请求，未打入产品包。验证结束后关闭测试服务。
- 独立模型用例见 [模型效果验证](docs/MODEL-EVAL.md)。本地测试费用与速度不能代表其他模型。

## 方法维护

`package/methods.js` 是运行时规则表。每行含稳定 ID、适用角色、短指令和可选触发条件。用角色复用同一条规则，角色与审核维度的分组独立。正式邀请会用称呼规则，普通感谢不会因地区单独触发。代码启动时检查重复编号、空规则和维度覆盖，语义冲突仍需人工对照。修改后补充正反样例并复跑测试。保留旧版安装包便于回退。

`package/prompts.js` 定义每步输入约束、输出格式与校验。规则、模型、正文或分组变动会使旧审核快照失效。长篇论据、案例和调优计划保留在 docs，修改这些研究文档不会自动改变运行时行为。

### 0.2.3 运行方法

以 docs/methodology 下 29 篇为唯一维护源。每篇标题下的 method 注释保存 roles、version 和 summary_of。精简版用于理解、写作与整封重写。节点细则用于复杂写作的三路规划、审核、选区和审核改稿、风格任务。裁决使用 R02 和 R03 的细则，其他仅取摘要。完整版保存原文和来源，供核对与再提炼。E02 只作程序验收。跨市场 X02 至 X05 另看 package/methods.js 中的信号条件。

- `npm run methods:check` 检查编号、职责、正文哈希和已发布文件。构建遇到摘要失效会提示并沿用上次发布。
- `npm run methods:refresh` 输出失效篇目的旧摘要、旧细则及新正文哈希。对照同篇完整版重新提炼两段，核对后同步更新 version 和 summary_of。
- `npm run methods:publish` 生成 package/methods.generated.js。运行 `node methods/report.mjs > docs/METHOD-ROUTING.md` 刷新核对表。再执行构建、测试与打包。
- 调优集空跑可以直接执行下列命令。假适配器只校验流程，留出集由独立评测者保管。

```sh
MAIL_EVAL_SET=method MAIL_EVAL_MODEL=fake node test/model-eval.mjs "$PWD/docs/cases-mvp/fake-adapter.mjs"
MAIL_EVAL_SET=general MAIL_EVAL_MODEL=fake node test/model-eval.mjs "$PWD/docs/cases-mvp/fake-adapter.mjs"
```
