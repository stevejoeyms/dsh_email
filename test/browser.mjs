import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import { apply } from '../package/index.js'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const root = mkdtempSync(join(tmpdir(), 'mail-ui-'))
const handlers = new Map(),
  calls = [],
  errors = []
const story = '开场\n周五发布\n结束 [姓名]\n'
let dispose,
  failLocal = false,
  confirmOnly = false
const rules = ['语气', '用词', '句式节奏', '结构排版', '开场结尾', '中英差异'].map((key) => ({
  key,
  text: '简短直接',
}))
function answer({ system, messages }) {
  const input = JSON.parse(messages[0].content[0].text)
  // 只匹配动作指令，避免把方法细则里的“风格卡”等当作动作。
  const directive = system.split('\n').find((line) => line.includes('{"'))
  assert.ok(directive, '缺少结构化动作指令')
  if (directive.includes('仅按指定分工分析')) return { points: ['保留条件'] }
  if (input.request === '模拟首次失败') throw Object.assign(Error(), { code: 'denied' })
  if (directive.includes('多轮对齐意图')) {
    const turns = input.alignTurns ?? []
    if (turns.length <= 1)
      return {
        saying: '客户读完可能不知道这次需要他确认调整，还是只需了解进度。',
        ready: false,
        questions: [
          {
            q: '希望客户怎么回应？',
            options: [
              { label: '仅同步，不要求回复', isDefault: true },
              { label: '请客户反馈对其安排的影响' },
            ],
          },
          {
            q: '开头先讲什么？',
            options: [
              { label: '直接说明延期，新日期仍在评估', isDefault: true },
              { label: '先简短致歉，再说明变化' },
            ],
          },
        ],
        brief: null,
      }
    return {
      saying: '信息已经足够，我先整理理解。',
      ready: true,
      questions: [],
      brief: {
        purpose: '向客户同步上线延期',
        audienceAction: '仅知悉，不要求回复',
        approach: '直接说明延期，新日期仍在评估',
        facts: ['上线延期', '新日期仍在评估'],
        undecided: ['具体上线时间'],
      },
    }
  }
  if (directive.includes('理解要求'))
    return {
      complexity: '简单',
      purpose: '同步',
      people: [],
      facts: [],
      gaps: [],
      questions:
        input.request === '需确认' && !input.answers?.length
          ? [{ q: '已批准？', options: ['是', '否', '负责人：————'] }]
          : [],
    }
  if (directive.includes('{"issues":')) {
    if (input.candidates)
      return { issues: input.candidates.map((i) => ({ ...i, choices: i.options.map((o) => o.label) })) }
    if (input.body.includes('Optional check'))
      return {
        issues: [
          { level: 'high', quote: 'Optional check', problem: '必须处理', why: '有风险', fix: '请修改' },
          { level: 'optional', quote: 'Optional check', problem: '措辞可优化', why: '更顺', fix: '可更简洁' },
        ],
      }
    return {
      issues: input.body.includes('Friday')
        ? [
            {
              level: confirmOnly ? 'confirm' : 'high',
              quote: 'Friday',
              problem: '发布条件',
              why: '仍需测试',
              fix: '恢复条件',
              choices: ['通过后发布', '具体时间：__，地点：————', '按纪要原样保留'],
            },
          ]
        : [],
    }
  }
  if (directive.includes('只处理选中')) {
    assert.equal(input.selected.length, 1)
    return { edits: [{ id: input.selected[0].id, replacement: 'Friday if testing passes' }] }
  }
  if (directive.includes('replacement')) {
    if (failLocal) throw Object.assign(Error(), { code: 'denied' })
    assert.equal(input.selected, '周五发布')
    return { replacement: '周五计划发布' }
  }

  if (directive.includes('按本次指令') && input.body === 'Hello team.')
    return { subject: '项目周报', body: '各位好，近期工作已完成。\n祝好，\n同事丙' }
  if (directive.includes('偏好变化'))
    return { rules: [{ key: '语气', text: '先说结论', before: '', after: 'edited' }] }
  if (directive.includes('风格卡') || directive.includes('本人样本')) return { rules }
  if (directive.includes('试写')) return { subject: '', body: input.rules ? 'My tone' : 'Standard tone' }
  return { subject: '例会结论', body: story, note: '保留日期' }
}
const services = {
  profileContext: { dir: root },
  agentDefaultModel: { currentSelection: () => ({ provider: 'test', model: 'local' }) },
  llm: {
    resolveModelInfo: async (_, m) =>
      m === 'writer' ? { reasoning: { efforts: [{ id: 'high', name: '深度思考' }] } } : {},
    listProviders: () => [{ id: 'test' }],
    listModels: () => [{ id: 'local' }, { id: 'writer' }, { id: 'checker' }],
    async *stream(req) {
      calls.push(req)
      const text = JSON.stringify(answer(req))
      yield { type: 'text-delta', text }
      yield { type: 'finish', reason: { kind: 'stop' } }
    },
  },
}
apply({
  get: (k) => services[k],
  effect: (fn) => {
    dispose = fn()
  },
  connection: { fetch: { register: (r) => handlers.set(r.path, r.fetch) } },
})
let delayReview
async function rpc(base, method, payload) {
  const path = base + '/' + method
  const req = new Request('http://localhost' + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type: 'client-request', rpcId: crypto.randomUUID(), method, payload }),
  })
  const res = await handlers.get(path)(req)
  if (delayReview && payload?.action === 'review') await delayReview
  return (await res.json()).result
}
const state = async () => (await rpc('/api', 'email-copilot/load', {})).value.data
const harness = await build({
  stdin: {
    contents: `
 import * as React from 'react'
 import {createRoot} from 'react-dom/client'
 const ctx={connection:{rpc:{call:window.callMail}},effect:f=>f(),slots:{inject:(n,f)=>f(),register:(s,C)=>{if(s.name==='main')createRoot(document.querySelector('main')).render(React.createElement(C))}}}
 window.__ModuleLoader__={load:m=>m.factory(()=>React).apply(ctx)}
 Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>window.copied=t}})
 `,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  define: { 'process.env.NODE_ENV': '"production"' },
})
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1260, height: 860 } })
page.setDefaultTimeout(6000)
page.on('pageerror', (e) => errors.push(e.message))
await page.exposeFunction('callMail', rpc)
await page.route('http://localhost/**', (r) =>
  r.fulfill({
    contentType: 'text/html',
    body: '<body style="margin:0"><main style="height:100vh"></main></body>',
  }),
)
const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
const see = (text) => page.getByText(text, { exact: true }).first().waitFor()
const editor = page.locator('article textarea')
const read = () => editor.inputValue()
const select = () =>
  editor.evaluate((el) => {
    el.focus()
    el.setSelectionRange(3, 7)
    el.dispatchEvent(new Event('select', { bubbles: true }))
  })
async function open() {
  await page.goto('http://localhost/')
  await page.addScriptTag({ content: harness.outputFiles[0].text })
  await page.addScriptTag({ path: 'package/client.js' })
  await see('Quick to draft. Certain to send')
}
try {
  await open()
  const homeInput = page.getByPlaceholder('描述你想写的邮件，可直接贴入要求或草稿')
  assert.ok((await homeInput.boundingBox()).height === 84)
  await see('示例')
  const initialY = (await homeInput.boundingBox()).y
  await homeInput.fill('项目'.repeat(3000))
  assert.ok((await homeInput.boundingBox()).y < initialY)
  assert.ok(
    await homeInput.evaluate(
      (el) => el.scrollHeight > el.clientHeight && el.clientHeight >= 280 && el.clientHeight <= 336,
    ),
  )
  await click('英文催办')
  await page.keyboard.press('Control+Enter')
  await see('使用示例替换当前输入？')
  await page.keyboard.press('Escape')
  assert.equal((await homeInput.inputValue()).length, 6000)
  await click('清空内容和选项')
  await click('确认清空')
  assert.equal(await homeInput.inputValue(), '')
  await homeInput.fill('自写内容')
  await click('英文催办')
  await click('替换')
  assert.match(await homeInput.inputValue(), /ExampleVendor/)
  await click('清空示例')
  console.log('AC-22 centered growth, replacement, escape, clear passed')
  await page.setViewportSize({ width: 960, height: 640 })
  await click('英文催办')
  await click('清空示例')
  assert.equal(await homeInput.inputValue(), '')
  await click('会议纪要同步')
  await page.getByPlaceholder('会议纪要、需求说明或聊天摘录').fill('示例材料\n'.repeat(120))
  await click('+ 邮件链')
  await page.getByPlaceholder('粘贴往来邮件，可包含多轮').fill('测试\n'.repeat(60))
  assert.ok(
    await page.locator('[data-materials]').evaluate((el) => el.scrollHeight > el.clientHeight && el.scrollTop > 0),
  )
  assert.ok((await homeInput.boundingBox()).y > 0)
  assert.ok((await page.getByRole('button', { name: '开始撰写' }).boundingBox()).y < 608)
  await click('清空示例')
  await click('确认清空')
  await page.setViewportSize({ width: 1260, height: 860 })
  await homeInput.fill('模拟首次失败')
  await click('开始撰写')
  await page.getByRole('alert').waitFor()
  await page.getByRole('button', { name: /要求与材料/ }).click()
  await page.getByPlaceholder('这封邮件要做什么').fill('重试后正常')
  await click('重试')
  assert.equal(await read(), story)
  await click('+ 新邮件')
  const baseline = calls.length
  await click('会议纪要同步')
  await click('开始撰写')
  assert.equal(await read(), story)
  assert.equal(calls.length - baseline, 2)
  await select()
  await page.getByPlaceholder('这部分想怎么改？').fill('保留前提')
  await click('提交修改')
  await click('应用')
  const changed = story.replace('周五发布', '周五计划发布')
  assert.equal(await read(), changed)
  await click('审核')
  await page.getByText(/占位符未替换/).waitFor()
  await see('抄送主管甲')
  await see('v2 已审核')
  await click('已确认')
  await click('重新审核')
  await see('v2 已审核')
  await see('撤销确认')
  await click('定位原文')
  assert.equal(await editor.evaluate((e) => e.value.slice(e.selectionStart, e.selectionEnd)), '[姓名]')
  assert.ok(!(await read()).includes('抄送'))
  console.log('AC-23 delivery confirmation survives re-review, exact placeholder range passed')
  await click('定稿')
  await see('除上方提醒外，未发现其他需要修改的地方')
  await see('回看右侧 1 项提醒')
  await click('确认定稿')
  await click('复制正文')
  assert.equal(await page.evaluate(() => window.copied), changed)
  assert.ok(await editor.evaluate((e) => e.readOnly))
  await open()
  await page.getByRole('button', { name: /例会结论/ }).click()
  assert.equal(await read(), changed)
  await click('继续编辑')
  await click('v2 · 局部优化')
  await page.getByRole('button', { name: /v1.*首次生成/ }).click()
  await click('回退到 v1')
  assert.equal(await read(), story)
  failLocal = true
  await select()
  await page.getByPlaceholder('这部分想怎么改？').fill('短')
  await click('提交修改')
  await page.getByRole('alert').waitFor()
  await editor.fill('前置' + story)
  assert.equal(await page.getByText('重试', { exact: true }).count(), 0)
  failLocal = false
  console.log('AC-01/02/03 write, selection, lock, copy, reopen, rollback, stale retry passed')
  await click('+ 新邮件')
  await click('审核')
  await page.getByPlaceholder('粘贴待审核的邮件正文').fill('We will release on Friday.')
  await click('+ 邮件链')
  await page.getByPlaceholder('粘贴往来邮件，可包含多轮').fill('OLD_THREAD 抄送旧收件人')
  await click('开始审核')
  await see('发布条件')
  assert.equal(await page.getByText('发送设置 · 请在邮箱中核对').count(), 0)
  assert.equal(await page.getByText(/业务台账|运行记录/).count(), 0)
  assert.ok(((await state()).tasks[0].traces ?? []).length > 0)
  await open()
  await page.getByRole('button', { name: /未命名邮件/ }).click()
  await click('背景')
  await page.getByPlaceholder('例如：测试还没跑完，通过后才能发布').fill('NEW，抄送主管乙')
  const afterChange = calls.length
  await click('按新背景重新审核')
  await see('发布条件')
  await see('抄送主管乙')
  await click('已确认')
  assert.equal(await page.getByRole('checkbox').count(), 1)
  await click('+ 备注')
  await page.getByPlaceholder('给助手的备注…').fill('新增 AI 待办由产品同事甲跟进')
  assert.equal(await page.getByRole('checkbox').isChecked(), false)
  await page.getByRole('checkbox').check()
  await click('生成修改稿 (1)')
  await click('保留原稿')
  assert.equal(await read(), 'We will release on Friday.')
  const reviseInput = JSON.parse(calls.at(-1).messages[0].content[0].text)
  assert.equal(reviseInput.lang, '沿用原稿')
  assert.equal(reviseInput.style, undefined)
  assert.equal(reviseInput.context, 'NEW，抄送主管乙')
  assert.ok(calls.slice(afterChange).every((req) => !JSON.stringify(req.messages).includes('OLD_THREAD')))
  await click('生成修改稿 (1)')
  await click('应用')
  assert.equal(await read(), 'We will release on Friday if testing passes.')
  await page.getByText(/内容已修改，上次审核/).waitFor()
  await page.setViewportSize({ width: 1080, height: 360 })
  const banner = page.getByText(/内容已修改，以下结果基于/)
  await banner.waitFor()
  const scroller = page.locator('aside .thin-scroll').first()
  const top = (await scroller.boundingBox()).y
  assert.ok(
    await scroller.evaluate((el) => {
      el.scrollTop = el.scrollHeight
      return el.scrollTop > 0
    }),
  )
  assert.ok(Math.abs((await banner.boundingBox()).y - top) < 16)
  await page.setViewportSize({ width: 1260, height: 860 })
  console.log('AC-23 sticky stale warning passed')
  confirmOnly = true
  await click('审核')
  await click('具体时间：__，地点：————')
  await page.getByPlaceholder('请填写第 1 项').fill('14:00')
  assert.ok(await page.getByRole('button', { name: '确认填写' }).isDisabled())
  await page.getByPlaceholder('请填写第 2 项').fill('会议室A')
  await click('确认填写')
  await see('具体时间：14:00，地点：会议室A')
  assert.ok(await page.getByRole('checkbox').isChecked())
  await click('取消')
  await click('按纪要原样保留')
  assert.ok(await page.getByRole('checkbox').isDisabled())
  await click('取消')
  await page.getByPlaceholder('自己补充…').fill('通过后发布，抄送项目组')
  await click('确认')
  await see('抄送主管乙 · 抄送项目组')
  await click('取消')
  await see('抄送主管乙')
  await click('通过后发布')
  assert.ok(await page.getByRole('checkbox').isChecked())
  await page.getByRole('checkbox').uncheck()
  assert.ok(await page.getByRole('button', { name: '生成修改稿', exact: true }).isDisabled())
  assert.ok(
    JSON.parse(calls.at(-1).messages[0].content[0].text).supplements.some((s) => s.text.includes('AI 待办')),
  )
  await click('背景')
  await page.getByRole('button', { name: '撤回', exact: true }).last().click()
  const note = page.locator('aside textarea').first()
  await note.fill('')
  await note.fill('更正待办')
  assert.equal(await note.inputValue(), '更正待办')
  await click('撤回')
  await page.getByPlaceholder('例如：测试还没跑完，通过后才能发布').fill('授权已撤回')
  const withdrawn = calls.length
  confirmOnly = false
  await click('审核')
  await page.getByRole('checkbox').waitFor()
  assert.equal(await page.getByRole('checkbox').isChecked(), false)
  assert.ok(calls.length > withdrawn)
  assert.ok(!JSON.stringify(calls.slice(withdrawn)).includes('更正待办'))
  assert.ok(!JSON.stringify(calls.slice(withdrawn)).includes('新增 AI 待办'))
  for (const req of calls.slice(withdrawn))
    assert.deepEqual(JSON.parse(req.messages[0].content[0].text).confirmed, [])
  assert.ok(await page.getByRole('button', { name: '生成修改稿', exact: true }).isDisabled())
  await click('+ 新邮件')
  await click('审核')
  await page.getByPlaceholder('粘贴待审核的邮件正文').fill('Hello team.')
  await click('开始审核')
  await see('没有发现需要修改的地方')
  for (const [label, target] of [
    ['语言', '中文'],
    ['风格', '标准'],
    ['顺序', '先交代背景'],
  ]) {
    await page
      .getByRole('button', { name: new RegExp('^' + label + '.+') })
      .first()
      .click()
    await page.locator('[popover]:popover-open button').filter({ hasText: target }).first().click()
  }
  await click('重新生成')
  await click('应用')
  await see('v2 · 整封重写')
  const params = JSON.parse(calls.at(-1).messages[0].content[0].text)
  assert.deepEqual([params.lang, params.styleName, params.order], ['中文', '标准', '先交代背景'])
  assert.equal(await page.getByText('重新生成', { exact: true }).count(), 0)
  await click('审核')
  await see('没有发现需要修改的地方')
  await click('定稿')
  await click('复制正文')
  console.log('AC-13/18/19/20 review regeneration, direct lock, material scroll passed')
  console.log('AC-04/06 selective review, duplicate removal, stale draft and answer reset passed')
  await click('风格')
  await page.getByPlaceholder('粘贴一封你写过的邮件…').fill('SAMPLE_PRIVATE\n>quoted')
  await click('生成风格卡')
  await click('试写')
  await click('海外客户延期说明')
  await click('对照「标准」')
  await see('Standard tone')
  await page.locator('textarea').last().fill('My edited tone')
  await click('从我的改动中提取偏好')
  await page.getByRole('checkbox').check()
  await click('加入风格卡')
  await click('保存')
  await page.getByText(/已保存「我的风格」/).waitFor()
  assert.ok(!JSON.stringify(await state()).includes('SAMPLE_PRIVATE'))
  assert.equal((await state()).settings.style, 'standard')
  await page.getByRole('button', { name: /^标准/ }).first().click()
  await see('公共规范参考示例')
  await see('美国联邦简明语言指南（原则提炼）')
  await page.getByRole('button', { name: '已启用', exact: true }).first().click()
  await page.getByRole('button', { name: '已停用', exact: true }).first().waitFor()
  let savedStd
  for (let i = 0; i < 20; i++) {
    savedStd = (await state()).styles.find((s) => s.id === 'standard')
    if (savedStd?.examples?.[0]?.enabled === false) break
    await new Promise((r) => setTimeout(r, 50))
  }
  assert.equal(savedStd.examples[0].enabled, false)
  assert.equal(savedStd.examples[0].builtin, true)
  assert.ok(savedStd.examples[0].source.includes('原则提炼'))
  await page.getByRole('button', { name: '已停用', exact: true }).first().click()
  await page.getByRole('button', { name: '已启用', exact: true }).first().waitFor()
  console.log('AC-P04 preset example readonly with source and disable toggle passed')
  await click('设置')
  assert.equal(await page.getByText('审核分组').count(), 0)
  await click('刷新模型')
  await click('跟随系统')
  await click('test / writer')
  await click('模型默认')
  await click('深度思考')
  await page.getByRole('button', { name: '跟随全局', exact: true }).nth(1).click()
  await click('test / checker')
  await click('3')
  await click('6')
  await page.getByRole('switch').click()
  await click('关闭')
  await click('+ 新邮件')
  const before = calls.length
  await page.getByPlaceholder('描述你想写的邮件，可直接贴入要求或草稿').fill('需确认')
  await click('开始撰写')
  await click('负责人：————')
  assert.ok(await page.getByRole('button', { name: '生成草稿' }).isDisabled())
  await page.getByPlaceholder('请填写第 1 项').fill('DesignerA')
  await click('确认填写')
  assert.equal(await page.getByPlaceholder('或直接输入…').inputValue(), '负责人：DesignerA')
  await click('否')
  console.log('AC-24 review and clarification slot filling passed')
  await click('生成草稿')
  await see('占位符未替换 · [姓名]')
  await see('v1 已审核')
  assert.equal(calls.length - before, 5)
  assert.deepEqual(
    calls.slice(before).map((c) => c.reasoningEffort),
    ['high', 'high', undefined, undefined, undefined],
  )
  assert.deepEqual(
    calls.slice(before).map((c) => c.model),
    ['writer', 'writer', 'checker', 'checker', 'checker'],
  )
  assert.ok(calls[before + 1].messages[0].content[0].text.includes('否'))
  assert.ok(!JSON.stringify(calls.slice(before)).includes('SAMPLE_PRIVATE'))
  assert.equal(await page.getByText(/待核对/).count(), 0)
  const autoBefore = calls.length
  await select()
  await page.getByPlaceholder('这部分想怎么改？').fill('保留前提')
  await click('提交修改')
  await click('应用')
  assert.equal(await read(), changed)
  await editor.fill(changed + '补充')
  await page.getByPlaceholder('输入修改要求，或选中正文局部改写').fill('重新组织全文')
  await click('整封重写')
  await click('应用')
  await page.getByText('v4 已审核', { exact: true }).waitFor()
  assert.equal(calls.length - autoBefore, 5, '局部调整和手改均不得自动审核，仅整封改写触发三组')
  await click('理解')
  await page.getByLabel('已批准？').fill('最新决定')
  await click('重新生成')
  await click('保留原稿')
  const rewritten = JSON.parse(calls.at(-1).messages[0].content[0].text)
  assert.deepEqual(
    rewritten.answers.map((q) => q.answer),
    ['最新决定'],
  )
  await page.getByRole('button', { name: /沟通背景/ }).click()
  await page.getByPlaceholder('如：客户采购负责人').fill('采购负责人')
  await page.getByRole('button', { name: /要求与材料/ }).click()
  await click('+ 纪要或文档')
  assert.equal(await page.getByPlaceholder('如：客户采购负责人').inputValue(), '采购负责人')
  await click('+ 新邮件')
  await open()
  assert.equal(await page.getByRole('button', { name: /草稿 v|已定稿 v/ }).count(), 1)
  await page.setViewportSize({ width: 960, height: 640 })
  await page
    .getByRole('button', { name: /风格.*标准/ })
    .first()
    .click()
  await page.locator('[popover]:popover-open').waitFor()
  const box = await page.locator('[popover]:popover-open').boundingBox()
  assert.ok(box.y >= 0 && box.y + box.height <= 640)
  await page.keyboard.press('Escape')
  await click('审核')
  assert.ok((await page.getByPlaceholder('粘贴待审核的邮件正文').boundingBox()).height === 84)
  await page.setViewportSize({ width: 1260, height: 860 })
  await click('撰写')
  await see('直接起草')
  assert.equal(
    await page.getByRole('button', { name: '直接起草', exact: true }).getAttribute('aria-pressed'),
    'true',
  )
  await see('重要邮件（谈延期、请求拍板、写给客户或上级）可先对齐意图再动笔。')
  await click('先对齐再写')
  await see('发送后先进入问答（每轮 ≤3 题，选项可带默认），确认理解后再点生成。')
  assert.equal(
    await page.getByRole('button', { name: '先对齐再写', exact: true }).getAttribute('aria-pressed'),
    'true',
  )
  await click('直接起草')
  await click('审核')
  assert.equal(await page.getByRole('button', { name: '先对齐再写', exact: true }).count(), 0)
  await click('撰写')
  await page.getByRole('button', { name: /复杂程度.*自动/ }).click()
  await page.locator('[popover] button').filter({ hasText: '复杂' }).click()
  await homeInput.fill('请同步项目进度')
  const complexStart = calls.length
  await click('开始撰写')
  await see('v1 已审核')
  assert.deepEqual(
    calls.slice(complexStart).map((c) => c.model),
    ['writer', 'writer', 'writer', 'writer', 'writer', 'checker', 'checker', 'checker'],
  )
  console.log('AC-12/13/14 complex write, menu, recent, persisted model routing passed')
  let release
  delayReview = new Promise((resolve) => {
    release = resolve
  })
  await click('重新审核')
  await page.getByText(/正在从独立视角审核/).waitFor()
  await click('定稿')
  await see('审核仍在进行，定稿将停止审核')
  await click('确认定稿')
  await see('审核没有完成')
  release()
  delayReview = undefined
  await page.getByRole('button', { name: '复制正文' }).waitFor()
  await open()
  const lockedTask = (await state()).tasks[0]
  assert.ok(lockedTask.finalized.active)
  assert.equal(lockedTask.runId, undefined)
  assert.equal(lockedTask.review.status, 'error')
  console.log('AC-23 delayed review cannot overwrite finalized task passed')
  await click('审核')
  await page.getByPlaceholder('粘贴待审核的邮件正文').fill('Optional check body')
  await click('开始审核')
  await see('措辞可优化')
  assert.equal(await page.getByRole('checkbox').count(), 2)
  assert.equal(await page.getByRole('checkbox').nth(0).isChecked(), false)
  assert.equal(await page.getByRole('checkbox').nth(1).isChecked(), false)
  await click('全选（不含可选优化）')
  assert.equal(await page.getByRole('checkbox').nth(0).isChecked(), true)
  assert.equal(await page.getByRole('checkbox').nth(1).isChecked(), false)
  await page.getByRole('checkbox').nth(1).check()
  await click('取消全选')
  assert.equal(await page.getByRole('checkbox').nth(0).isChecked(), false)
  assert.equal(await page.getByRole('checkbox').nth(1).isChecked(), true)
  console.log('AC-U05 optional not selected by default and excluded from select-all passed')
  await open()
  await click('先对齐再写')
  await homeInput.fill('上线要延期，写给客户，新日期还在评估。')
  const alignStart = calls.length
  await click('开始撰写')
  await see('希望客户怎么回应？')
  assert.equal(calls.length, alignStart + 1)
  await click('按默认')
  await see('我对这封邮件的理解')
  assert.equal(calls.length, alignStart + 2)
  await click('生成邮件')
  await page.locator('article textarea').waitFor({ timeout: 30000 })
  assert.ok((await editor.inputValue()).includes('周五发布'))
  const alignTask = (await state()).tasks[0]
  assert.equal(alignTask.versions.length, 1)
  assert.ok(alignTask.align.briefVersion >= 1)
  assert.ok(alignTask.align.brief)
  console.log('AC-A align brief then explicit generate passed')
  await click('历史')
  await click('清空')
  await click('确认清空？')
  await see('Quick to draft. Certain to send')
  await open()
  assert.equal((await state()).tasks.length, 0)
  await click('设置')
  await page.getByRole('button', { name: '中文', exact: true }).click()
  await click('English')
  await click('关闭')
  await page.getByRole('button', { name: /语言.*English/ }).waitFor()
  assert.deepEqual(errors, [])
  console.log('AC-05/07/08 style, privacy, clarify, auto-review 3/6 and clear passed')
} catch (e) {
  console.error(
    errors,
    await page
      .locator('main')
      .last()
      .innerText()
      .catch(() => ''),
    (await state())?.tasks?.[0]?.review,
    JSON.stringify(
      ((t) => t && {
        phase: t.phase, error: t.error, kind: t.kind,
        versions: t.versions?.length, body: t.body?.slice(0, 80),
        align: t.align && { state: t.align.state, briefVersion: t.align.briefVersion, hasBrief: !!t.align.brief, turns: t.align.turns?.length, error: t.align.error },
        runId: !!t.runId,
      })((await state())?.tasks?.[0]),
    ),
    await page
      .evaluate(() => ({
        url: location.href,
        bodyText: document.body.innerText.slice(0, 220),
        article: document.querySelector('article')?.innerHTML?.slice(0, 240) ?? null,
        textareas: [...document.querySelectorAll('textarea')].map((t) => t.value.slice(0, 40)),
      }))
      .catch(() => 'eval-failed'),
  )
  throw e
} finally {
  await browser.close()
  dispose()
  rmSync(root, { recursive: true, force: true })
}
