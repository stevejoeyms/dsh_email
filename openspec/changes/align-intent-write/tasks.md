## 1. 核心链路（主代理）
- [x] 1.1 AC-A02/AC-A03 新增 align prompt 与解析校验（questions≤3、默认唯一、ready 需 brief、承诺类默认禁止）
- [x] 1.2 AC-A04/A05 types.ts 增 Task.align 与 epoch/briefVersion，engine.ts 增对齐发送、结果守卫、generateFromAlign 显式生成
- [x] 1.3 AC-A01/A06 直接写路径不变，手动复杂度在对齐生成时沿用

## 2. 界面（前端子代理）
- [x] 2.1 AC-A01 Home 增「直接写 / 先对齐意图再写」切换，切换保留输入
- [x] 2.2 AC-A02~A04 Workspace 对齐区：对话气泡、问题卡（【默认】、点选、自由补充、1A 2B/按默认合并发送）、理解卡与生成按钮、ready 后保留输入框
- [x] 2.3 AC-A05 两轮视觉检查（桌面与窄屏）并修正层级/间距/可达性问题

## 3. 测试与记录（测试杂活派 Haiku，主代理复核）
- [x] 3.1 AC-A02/A03 parse 单测与 workflow align 单步测试（test/core.test.mjs）
- [ ] 3.2 AC-A01/A04/A05/A06 浏览器场景（test/browser.mjs）：展示前无撰写、纠正后旧理解失效、点击只出一份、重开恢复、跨邮件隔离
- [x] 3.3 AC-D01 场景表纳入 docs/cases-mvp/README.md；全量检查与两轮视觉结果写入 verification.md，未验证项如实标注
