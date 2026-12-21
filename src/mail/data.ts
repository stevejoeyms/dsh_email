import type { StyleCard } from './types'

/* ---------- 示例素材（虚构数据） ---------- */

export const SAMPLE_NOTES_REQUEST = '写一封会后同步邮件，发给参会人，抄送主管甲'
export const SAMPLE_NOTES = `官网改版评审会 纪要｜12/18
参会：产品同事甲（产品）、DesignerA（设计）、研发同事乙（研发）、我
1. 首页改版方案确定采用 B 版，DesignerA 12/22 前出终稿
2. 移动端适配排期仍在讨论，研发同事乙 12/21 给评估
3. 预算追加 5 万，待财务确认
4. 下次评审 12/24 下午
——
产品同事甲 | 产品经理 | product@example.invalid | 示例号码`

export const SAMPLE_ACME = '用英文催一下 ExampleVendor 的 ContactA，请他尽快把 Q1 包装订单的报价发过来，我们下周要定供应商'

export const SAMPLE_REVIEW_SUBJECT = 'Re: v2.4 release timeline'
export const SAMPLE_REVIEW = `Hi DemoRecipient,

Thanks for your patience. We will release on Friday. The new export feature will be included, and we'll make sure all the bugs you reported are fixed.

Also, as discussed internally, we can offer up to 15% discount if needed.

Let us know if you have any questions.

Best,
DemoSender`
export function placeholders(text: string) {
  return Array.from(
    new Set(
      text.match(/\[[^\]\n]{1,40}\]|【[^】\n]{1,40}】|\{\{[^}\n]+\}\}|\b(?:TBD|TBC|TODO|XXX)\b|待填写/gi) ?? [],
    ),
  )
}
export const RULE_KEYS = ['语气', '用词', '句式节奏', '结构排版', '开场结尾', '中英差异']

const r = (...t: string[]) => RULE_KEYS.map((key, i) => ({ key, text: t[i] ?? '' }))

export const PRESETS: StyleCard[] = [
  {
    id: 'standard',
    name: '标准',
    kind: 'preset',
    desc: '当前模型自然的商务表达',
    rules: r(
      '专业、平和，按对象自然调整正式程度。',
      '准确、常用，避免生僻术语和夸张形容。',
      '长短句结合，段落清晰。',
      '按内容需要使用段落或编号。',
      '按收件人关系自然开场，结尾说明下一步。',
      '中英文各自遵循母语商务习惯。',
    ),
  },
  {
    id: 'concise',
    name: '简洁直接',
    kind: 'preset',
    desc: '结论先行，删去客套',
    rules: r(
      '直接、克制，不寒暄。',
      '用动词说事，少用形容词和副词。',
      '短句为主，一段不超过 3 句。',
      '结论放在第一段；3 项以上才用编号。',
      '开场直接进入正题；结尾只保留明确的下一步。',
      '英文避免 “I hope this email finds you well”。',
    ),
  },
  {
    id: 'formal',
    name: '正式稳重',
    kind: 'preset',
    desc: '适合上级、客户与对外函件',
    rules: r(
      '礼貌、审慎，承诺留有边界。',
      '使用规范书面语，避免口语。',
      '句式完整，逻辑连接词清楚。',
      '背景、事项、请求、期限分段呈现。',
      '中文用“您好”与“此致”；英文用 “Dear” 与 “Best regards”。',
      '英文避免缩写形式。',
    ),
  },
  {
    id: 'warm',
    name: '温和友好',
    kind: 'preset',
    desc: '适合熟悉的合作伙伴',
    rules: r(
      '友好、体贴，体现合作关系。',
      '自然口语化，但不随意。',
      '节奏轻松，适度使用短句。',
      '内容少时不用编号。',
      '可以有一句简短问候；结尾表达感谢。',
      '英文可用 “Hi” 与 “Thanks!”。',
    ),
  },
]

export const SAMPLE_EMAILS: string[] = [
  'Hi，产品同事甲\n\n结论先说：B 版可以推进。\n移动端排期我周一给你。\n\nDemoSender',
  'Hi Anna —\n\nQuick one: can you confirm the PO number by Thu?\nWe need it to release the shipment.\n\nThanks,\nDemoSender',
  'Hi，研发同事乙\n\n接口文档我看完了，两个问题：\n1. 分页上限是多少？\n2. 超时是否重试？\n\n周三前回我就行。\nDemoSender',
  'Hi，主管甲\n\n本周进展：B 版设计已定稿，开发周一启动。\n风险一项：预算追加还在走流程。\n\nDemoSender',
  'Hi Mark —\n\nThe export fix is in staging now.\nCould you give it a quick try by Fri?\n\nThanks,\nDemoSender\n\n> On Mon, Dec 14, Mark wrote:\n> Any update on the export issue?',
  'Hi，DesignerA\n\n首页第二屏的图我觉得可以再简单些。\n你周三前出一版，我们一起过。\n\nDemoSender',
  "Hi ContactA —\n\nThanks for the quote.\nWe need a bit more time on our side; I'll get back to you by Dec 28.\n\nThanks,\nDemoSender",
  'Hi，财务同事\n\n附件是 11 月的报销单。\n有问题直接找我。\n\nDemoSender',
  'Hi，各位\n\n明天的会改到下午 3 点。\n地点不变。\n\nDemoSender',
  "Hi Sarah —\n\nWe'll pass on the renewal this year.\nHappy to revisit in Q3.\n\nThanks,\nDemoSender",
]

export const TRIAL_SCENES = [
  '简短确认',
  '项目催办',
  '向上汇报',
  '会议结论同步',
  '海外客户延期说明',
  '婉拒供应商涨价',
]
export function emptyComm() {
  return { role: '', familiarity: '', burden: '', region: '', note: '' }
}
