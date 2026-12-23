## 1. 数据与派生（主代理）
- [x] 1.1 AC-L03/L04 workflow step 增 at；审核 candidates 标记 from（分组/规则）；prompts.js judge 解析保留 from
- [x] 1.2 AC-L04 types.ts 增 Task.traces；engine.ts 每轮 run 追加记录（上限 20），保留 task.trace 兼容
- [x] 1.3 AC-L01/L02/L03 context.ts 增 buildLedger 纯函数（串联 versions/reviews/confirmed/history/gaps/delivery 并分类）

## 2. 界面（前端子代理）
- [x] 2.1 AC-L01~L03 ContextPanel「台账」节：按版本倒序、问题生命周期链、分类标识
- [x] 2.2 AC-L04/L05「运行记录」节：各轮模型/档位/耗时/失败与步骤展开；清除运行记录按钮
- [x] 2.3 两轮视觉检查（桌面与窄屏）并修正

## 3. 测试（Haiku 子代理，主代理复核）
- [x] 3.1 AC-L04 core/workflow 单测：trace steps 含 at/attempts/failed、候选 from 标记、judge 保留 from
- [ ] 3.2 AC-L01~L05 浏览器场景：两轮审核与应用后台账成链、失败运行留痕、清除记录、跨邮件隔离
- [x] 3.3 全量检查与两轮视觉结果写入 verification.md
