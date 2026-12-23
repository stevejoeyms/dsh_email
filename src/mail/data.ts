import type { StyleCard, StyleExample } from './types'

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

const ex = (
  id: string,
  text: string,
  lang: '中文' | 'English',
  scene: string,
  key: string,
  source: string,
): StyleExample => ({ id, text, lang, scene, key, enabled: true, builtin: true, source })

export const PRESETS: StyleCard[] = [
  {
    id: 'standard',
    name: '标准',
    kind: 'preset',
    desc: '当前模型自然的商务表达',
    rules: r(
      '专业、平和；按对象调整正式程度，不过度客套。',
      '用常用词和具体动词；主动语态，直接称呼读者（您/你 或 you）。',
      '一句只讲一件事；长句拆短，避免多层修饰堆叠。',
      '一段一个中心；先给结论或请求，再给条件与背景；并列事项逐行列示，3 项以上才编号。',
      '开场直接说明来意；结尾写清下一步、负责人或期限。',
      '英文用主动语态与日常商务词，避免陈旧套话；中文用规范书面语，不堆砌连接词。',
    ),
    examples: [
      ex(
        'std-1',
        '请于[日期]前确认[事项]。如有变化，请回复[联系人]。',
        '中文',
        '确认',
        '结构排版',
        '美国联邦简明语言指南（原则提炼）',
      ),
      ex(
        'std-2',
        'Please confirm [item] by [date]. If anything changes, reply to [owner].',
        'English',
        'confirm',
        '句式节奏',
        '美国联邦简明语言指南（原则提炼）',
      ),
      ex(
        'std-3',
        'We will [action] on [date] if [condition] is met.',
        'English',
        'condition',
        '用词',
        '美国联邦简明语言指南（主动语态·原则提炼）',
      ),
    ],
  },
  {
    id: 'concise',
    name: '简洁直接',
    kind: 'preset',
    desc: '结论先行，删去客套',
    rules: r(
      '直接、克制，不寒暄；一句能说完的不写两句。',
      '用动词说事；删去形容词、副词和空泛修饰（如“非常”“进一步”）。',
      '短句为主，一句不超过约 20 词（中文约 25 字）；一段不超过 3 句。',
      '结论放第一句；3 项以上才用编号；首句即点明请求或决定。',
      '开场直接进入正题；结尾只保留明确的下一步与期限。',
      '英文避免 “I hope this email finds you well” 等寒暄；中文少用“特此”“敬请”类套话。',
    ),
    examples: [
      ex('con-1', '结论：[决定或请求]。[对方]于[日期]前[行动]。', '中文', '催办', '结构排版', 'BLUF 结论先行（美军 AR 25-50·原则提炼）'),
      ex(
        'con-2',
        'Bottom line: [decision or request]. Please [action] by [date].',
        'English',
        'request',
        '句式节奏',
        'BLUF 结论先行（美军 AR 25-50·原则提炼）',
      ),
      ex(
        'con-3',
        'Next step: [action] by [date]. Owner: [name].',
        'English',
        'timeline',
        '用词',
        '欧盟委员会 How to write clearly（原则提炼）',
      ),
    ],
  },
  {
    id: 'formal',
    name: '正式稳重',
    kind: 'preset',
    desc: '适合上级、客户与对外函件',
    rules: r(
      '礼貌、审慎；承诺写明前提与边界。',
      '用规范书面语；请求用一次“请 / please”即可，不叠加客套。',
      '句式完整，一句一事；逻辑连接词准确、克制。',
      '按“目的—背景—事项或请求—期限”分段；并列事项逐行。',
      '中文用“您好”“此致”；英文用 “Dear”“Best regards”；结尾写明期望回应。',
      '英文避免缩写与口语化表达；中文避免网络用语。',
    ),
    examples: [
      ex(
        'for-1',
        '现就[事项]说明如下：[一句话要点]。请于[日期]前[行动]。',
        '中文',
        '正式函件',
        '结构排版',
        'Tongue and Quill 函件结构（美军·原则提炼）',
      ),
      ex(
        'for-2',
        'Purpose: [purpose]. Background: [context]. Action requested: [action] by [date].',
        'English',
        'letter',
        '结构排版',
        'Tongue and Quill 函件结构（美军·原则提炼）',
      ),
      ex(
        'for-3',
        'We request that you [action] by [date]. Thank you for your attention to this matter.',
        'English',
        'request',
        '语气',
        'GOV.UK 风格指南（克制客套·原则提炼）',
      ),
    ],
  },
  {
    id: 'warm',
    name: '温和友好',
    kind: 'preset',
    desc: '适合熟悉的合作伙伴',
    rules: r(
      '友好、体贴；先致谢或承接对方处境，再提请求。',
      '自然口语化但不随意；用“我们 / 你”拉近距离。',
      '节奏轻松，长短句交替；少用被动句。',
      '内容少时不分点；一段一个中心；先回应对方关心的事。',
      '可有一句简短问候；结尾表达感谢并给出下一步。',
      '英文可用 “Hi”“Thanks!”；中文可用“你好”“谢谢”。',
    ),
    examples: [
      ex(
        'warm-1',
        '感谢[帮助]！方便的话，请于[日期]前[行动]，谢谢。',
        '中文',
        '致谢',
        '开场结尾',
        '美国联邦简明语言指南（直呼读者·原则提炼）',
      ),
      ex(
        'warm-2',
        'Thanks for [help]. Could you [action] by [date]? It would help us [benefit].',
        'English',
        'thanks',
        '开场结尾',
        '美国联邦简明语言指南（直呼读者·原则提炼）',
      ),
      ex(
        'warm-3',
        'Happy to help with [item]. Just let us know [what you need].',
        'English',
        'follow up',
        '语气',
        '欧盟委员会 How to write clearly（原则提炼）',
      ),
    ],
  },
]

/** 加载工作区时以 PRESETS 定义为准重建预设卡：保留用户停用示例的开关，清除自建卡里的内置标记。 */
export function mergePresetStyles(stored: StyleCard[] | undefined): StyleCard[] {
  const list = Array.isArray(stored) ? stored : []
  const presets = PRESETS.map((p) => ({
    ...p,
    rules: p.rules.map((rule) => ({ ...rule })),
    examples: (p.examples ?? []).map((item) => {
      const old = list
        .find((s) => s.kind === 'preset' && s.id === p.id)
        ?.examples?.find((e) => e.id === item.id)
      return { ...item, enabled: old ? old.enabled !== false : item.enabled }
    }),
  }))
  const own = list
    .filter((s) => s.kind !== 'preset')
    .map((s) =>
      s.examples
        ? {
            ...s,
            examples: s.examples.map(({ id, text, lang, scene, key, enabled }) => ({
              id,
              text,
              lang,
              scene,
              ...(key ? { key } : {}),
              enabled,
            })),
          }
        : s,
    )
  return [...presets, ...own]
}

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
