## Context
导入流程：StylePage 的 ImportSamples 清理样本文本后调 styleCall('extract')，onDone 保存规则、样本数与时间（src/mail/StylePage.tsx 约 349–460 行）；StyleCard 只有 rules/samples/savedAt；engine 写作时传 `styles.find(...)?.rules`；prompts.js 的 extract 只返回六项规则。README 现声明「插件不保存样本」。

## Goals / Non-Goals
- Goals：示例用户可见可控、确认后保存、实际参与生成、可追溯引用、停用即失效。
- Non-Goals：保存样本原文；模型自创「本人示例」；跨语言硬匹配（证据不足只用规则）。

## Decisions
1. **示例结构**：`StyleExample { id, text, lang: '中文'|'English', scene: string, key?: string, enabled: boolean }`，挂 `StyleCard.examples?: StyleExample[]`。旧卡无此字段按规则模式工作。
2. **提取改为摘录式候选**：extract 提示要求从样本正文摘录 ≤120 字的短片段并标注语言、场景、关联习惯（六个 key 之一或空）；parse 校验示例文本在样本（空白规范化后）中逐字出现、长度与枚举合法，不合格走既有修复重试。候选在 StylePage 以 pending 状态展示，用户可编辑、停用、删除，确认保存后才写入卡片。手动补充走同一校验路径（前端校验长度/非空，保存时同结构）。
3. **选择逻辑共用**：纯函数 `selectStyleExamples(card, lang, sceneText)`（engine.ts 导出）：仅取 enabled；语言匹配优先（'沿用原稿' 时两语各至多取 1），场景文本命中 scene 关键词优先；上限 3 条；无匹配返回空。试写（StylePage）、write/rewrite（engine）共用。
4. **注入方式**：作为 input.styleExamples 传入，prompts.js 在 write/rewrite/trial 时将其放入系统提示的独立段落，标注「仅供表达风格参考，不是事实、承诺或当前材料」；规则段保持不变。
5. **引用留痕**：blocks.ts 的 GenSnapshot 增 `exampleIds?: string[]`，生成时由 engine 写入选择结果；Workspace 措辞说明区显示规则与引用示例数，0 时明确「未引用示例」；删除示例后旧快照 ID 悬空，仅影响历史计数显示，不回写。
6. **方法论核对**：先由测试子代理按篇核对 docs/methodology（29 篇）与运行时清单差异，重点 S02（保留「多项逐行、单项不编号」类具体例子进节点细则或精简版）与 S03（短示例要求）；核对结果写入 verification.md，确需改运行时细则的走 methods:publish 标准流程。

## Acceptance Criteria
- AC-SE01 导入产出候选示例：摘录逐字来自样本、无签名/转发/可识别信息；用户确认前不保存。
- AC-SE02 卡片可见可控：展示规则与脱敏短示例、语言、场景、关联习惯；可编辑/补充/停用/删除；区分导入数、保存数、引用数。
- AC-SE03 实际参与生成：匹配时示例进入 write/trial 请求；同一合成任务对比仅规则与规则+示例，风格可辨、事实与承诺不变（真实模型验证项）。
- AC-SE04 停用即失效：禁用或删除示例后，新请求不再传入（记录引用数为 0 或不含该 ID）。
- AC-SE05 旧卡兼容：无 examples 的旧卡照常按规则写作，UI 提供重新导入/手动补充入口，不捏造示例。
- AC-SE06 快照可查：能查看某版实际传入的规则与示例数，未匹配时明确说明。

## Risks / Trade-offs
- 摘录逐字校验可能因样本清理（去引用行）导致候选被拒，走修复重试；提示词要求优先摘录正文主体。
- 示例可能夹带旧事实：靠用户确认界面与提示词「示例不是事实」双重约束；parse 层长度上限限制暴露面。

## Migration / Rollback
StyleCard.examples 为新增可选字段，旧数据兼容。README「插件不保存样本原文；确认后的脱敏短示例随风格卡保存」表述同步更新。回滚即还原相关文件，examples 数据被忽略。
