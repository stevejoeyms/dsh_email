import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { join } from 'node:path'
const url = new URL(process.env.DSH_WEB_URL)
if (url.hostname !== '127.0.0.1' || !process.env.MAIL_EVIDENCE) throw Error('仅限临时本地测试配置')
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1380, height: 860 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.setDefaultTimeout(8500)
const button = (name) => page.getByRole('button', { name, exact: true }).first()
async function snap(name) {
  // 宿主可能挂起隐藏区域的动画，截图只等待当前页面的有限过渡。
  await page.evaluate(() =>
    Promise.race([
      Promise.allSettled(
        document
          .getAnimations()
          .filter((a) => a.playState === 'running' && a.effect?.getTiming().iterations === 1)
          .map((a) => a.finished),
      ),
      new Promise((resolve) => setTimeout(resolve, 800)),
    ]),
  )
  await page.screenshot({ path: join(process.env.MAIL_EVIDENCE, name + '.png'), animations: 'disabled' })
}
async function enter() {
  await button('邮件助手').waitFor()
  for (const label of [/^(继续|Continue)$/, /^(关闭|Close)$/]) {
    try {
      await button(label).click({ timeout: 1600 })
    } catch {}
  }
  const home = page.getByText('Quick to draft. Certain to send', { exact: true })
  for (let i = 0; i < 3 && !(await home.isVisible()); i++) {
    await button('邮件助手').click()
    try {
      await home.waitFor({ timeout: 2000 })
    } catch {}
  }
  await home.waitFor()
}
try {
  await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 15000 })
  console.log('DSH DOM ready')
  await enter()
  await snap('home')
  if (process.env.MAIL_FIXTURE === '1') {
    await button('设置').click()
    await button('跟随系统').click()
    await page.getByText('mail-fixture / local', { exact: true }).first().click()
    await page.getByTitle('关闭', { exact: true }).last().click()
    await page.getByPlaceholder('描述你想写的邮件，可直接贴入要求或草稿').fill('通知项目组')
    await button('开始撰写').click()
    assert.equal(await page.locator('article textarea').inputValue(), '仅用于隔离测试。')
    await button('审核').click()
    await page.getByText('没有发现需要修改的地方', { exact: true }).waitFor()
  } else {
    await button('审核').click()
    await page.getByPlaceholder('粘贴待审核的邮件正文').fill('We will release on Friday.')
    await button('开始审核').click()
    await page.getByText('审核没有完成', { exact: true }).waitFor()
  }
  await snap('review')
  await button('定稿').click()
  if (process.env.MAIL_FIXTURE !== '1') await button('确认定稿').click()
  await button('复制正文').waitFor()
  await page.reload()
  await enter()
  await page
    .getByRole('button', { name: /已定稿 v1/ })
    .first()
    .click()
  assert.equal(
    await page.locator('article textarea').inputValue(),
    process.env.MAIL_FIXTURE === '1' ? '仅用于隔离测试。' : 'We will release on Friday.',
  )
  assert.ok(await page.locator('article textarea').evaluate((el) => el.readOnly))
  await snap('restored')
  console.log('DSH integration OK, fixture:', process.env.MAIL_FIXTURE === '1')
} catch (e) {
  console.error('DSH check failed', e.name, e.message.split('\n')[0].replace(/http\S+/g, '[local]'))
  await snap('error').catch(() => {})
  console.error(
    errors,
    await page
      .locator('main')
      .last()
      .innerText({ timeout: 1200 })
      .catch(() => ''),
  )
  throw e
} finally {
  await browser.close()
}
