## 1. 解析层示例容错
- [x] 1.1 AC-X01/AC-X03 `package/prompts.js` extract 分支：rules 保持严格校验；examples 非数组视为空，逐条按 text 非空/≤200 字/lang 枚举/scene 字符串/key 合法/语料逐字命中过滤，squash 文本去重后 slice(0,3)，输出白名单字段
- [x] 1.2 AC-X04 `src/mail/StylePage.tsx`：导入完成后 toast「示例提取 N 条」

## 2. 测试与记录
- [x] 2.1 AC-X01/AC-X03 `test/core.test.mjs`：更新既有 AC-SE 用例（伪造摘录被丢弃、rules 正常返回）；新增过滤边界（超长、非法 lang、非法 key、空 text、examples 缺失/非数组、去重、>3 取前 3、rules 不合法仍抛错）
- [x] 2.2 回归 `npm run methods:check`、`npm test`、`npm run test:browser`、`npm run build`，结果与未验证项写入 verification.md
