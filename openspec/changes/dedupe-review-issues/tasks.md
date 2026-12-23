## 1. 裁决提示词与解析去重
- [x] 1.1 AC-D01/AC-D02/AC-D04 改 judge 合并标准：按事实、决定与修改目的合并，同句独立风险不合并，why/fix 保留依据与关联位置
- [x] 1.2 AC-D03 选项按含义去重（提示词）并沿用候选原标签，含义不同分别保留
- [x] 1.3 AC-D01/AC-D03 解析层兜底：问题规范化去重取最高等级与选项并集，选项标签规范化去重

## 2. 测试与记录
- [x] 2.1 AC-D01～D03 在 test/core.test.mjs 补契约测试（规范化去重、取最高级、同句独立风险保留、judge 提示词标准）
- [x] 2.2 把最小验收场景纳入 docs/cases-mvp/README.md 复用测试集说明
- [x] 2.3 AC-D05/AC-D06 回归既有测试；运行 methods:check、npm test、test:browser、build，结果与未验证项写入 verification.md
