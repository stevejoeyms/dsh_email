# DSH 邮件助手

以 openspec/specs 为行为基线，进行中的变更以 openspec/changes 为准。命令和模块边界见 README.md。按本地 codex-development 工作流维护主要变更，验收记录写在变更目录的 verification.md。

修改 src 后运行 npm run build，勿手改 package/client.js。运行 npm test 和 npm run test:browser。宿主集成仅使用临时配置与合成输入。不得将测试模型、样本、凭据或真实用户历史打入安装包。
