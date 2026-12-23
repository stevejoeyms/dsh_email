## 1. 数据与提取（主代理）
- [x] 1.1 AC-SE01 types.ts 增 StyleExample 与 StyleCard.examples；prompts.js extract 产出候选示例并 parse 逐字校验（长度、语言、key 枚举、样本命中）
- [x] 1.2 AC-SE03/AC-SE04 engine.ts 共用 selectStyleExamples（语言/场景匹配、上限 3、仅启用）；write/rewrite 注入 input.styleExamples，prompts.js 增加示例参考段
- [x] 1.3 AC-SE06 blocks.ts GenSnapshot 增 exampleIds，engine 生成时记录

## 2. 界面（前端子代理）
- [x] 2.1 AC-SE01/AC-SE02 StylePage：候选示例确认区（编辑/停用/删除/确认保存）、已存示例管理（补充/编辑/停用/删除）、导入数/保存数/引用数展示
- [x] 2.2 AC-SE05 旧卡空示例态：说明仅用规则，提供重新导入与手动补充入口
- [x] 2.3 AC-SE03/AC-SE06 试写区显示本次引用数；Workspace 措辞说明显示引用示例数（0 时明确未引用）
- [x] 2.4 两轮视觉检查（桌面与窄屏）并修正

## 3. 方法论核对与测试（Haiku 子代理，主代理复核）
- [x] 3.1 逐篇核对 docs/methodology 与运行时清单（29 篇数量、差异、路由原因），重点 S02/S03，产出核对表写入 verification.md
- [ ] 3.2 AC-SE01 parse 单测（命中样本通过、伪造摘录拒绝）；AC-SE03/AC-SE04 浏览器场景（引用进入请求、停用后不再传入）
- [ ] 3.3 AC-SE03 同一合成任务真实模型小规模对照（仅规则 vs 规则+示例），结果写入 verification.md；未跑则如实标注
- [x] 3.4 全量检查与两轮视觉结果写入 verification.md；README 隐私表述同步
