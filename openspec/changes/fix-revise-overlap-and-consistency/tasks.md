## 1. 服务端 revise 重叠引文合并
- [x] 1.1 AC-R01～R03 `package/edits.js`：抽出共用 `spanFor`，新增 `mergeSelected(input)`（routingOnly/无效引文/重复引文/定位不唯一先校验；同字段重叠/嵌套/相同引文并组；并集 quote；`(1)(2)` 编号拼接 problem/fix/why/comment；level 取最高；id 取组内首条；`locate()` 重叠报错保留）
- [x] 1.2 AC-R01～R03 `package/workflow.js`：revise 分支先 `input = mergeSelected(input)` 再 `locate(input)`；prompt 与 applyEdits 使用合并后输入

## 2. revise 提示词
- [x] 2.1 AC-C01/AC-C02 `package/prompts.js` revise 段：生成前通读全文其余部分、不得重复/冲突、不得为消除重复越权改动；`(1)(2)` 编号合并项须在同一 replacement 中逐条解决

## 3. 测试与记录
- [x] 3.1 AC-R01/A1～R02 `test/core.test.mjs`：嵌套引文（带/不带句号）选中后合并为单条（quote 为并集、problem 含编号、单 edit 应用正确）；相同引文合并；不相交两问题不合并；同批合并组+单条
- [x] 3.2 AC-R03 `test/core.test.mjs`：`locate()` 直接传重叠项仍抛「引文重叠，请分次选择」；routingOnly 混入重叠组仍拒；重复引文/定位不唯一不因合并被绕过
- [x] 3.3 AC-C01/AC-C02 `test/core.test.mjs`：revise 提示词契约断言
- [x] 3.4 新增真实模型回归案例进 `docs/cases-mvp`（结尾弱请求修复不得与首段重复；嵌套引文合并）
- [x] 3.5 回归 `npm run methods:check`、`npm test`、`npm run test:browser`、`npm run build`，结果与未验证项写入 verification.md
