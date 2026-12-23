## 1. 数据与规则
- [x] 1.1 AC-P01 `src/mail/types.ts` 加 `source?/builtin?`；`src/mail/data.ts` 4 预设内置 2–3 条槽位示例（中英至少各 1、来源白名单、原则提炼）；4 套规则改写为可执行条款
- [x] 1.2 AC-P02 `src/mail/data.ts` 新增 `mergePresetStyles`；`src/mail/store.tsx` load 时合并（保留停用、剥离自建卡 builtin/source）

## 2. 注入分层
- [x] 2.1 AC-P03 `package/prompts.js` 用户示例与 builtin 分组注入，builtin 段标题「## 公共规范参考示例（供结构节奏参考，非本人风格、非事实或承诺）」并带 source

## 3. 界面
- [x] 3.1 AC-P04 `src/mail/StylePage.tsx`：预设示例区标题「公共规范参考示例」+ 来源小字 + 只读文本 + 仅启停（直接持久化）；copyAsCustom 剥离 builtin/source

## 4. 许可与测试
- [x] 4.1 `build.mjs`：THIRD-PARTY.txt 追加公开标准来源与许可说明
- [x] 4.2 AC-P01/AC-P02 `test/presets.test.mjs`：静态检查 + 合并幂等/停用保留/剥离 builtin
- [x] 4.3 AC-P03 `test/core.test.mjs`：注入分层契约
- [x] 4.4 AC-P04 `test/browser.mjs`：预设示例只读/来源/启停持久化
- [x] 4.5 回归 build/npm test/test:browser，写入 verification.md（真实模型 C/D 对照未跑，记于 verification.md 未验证）
