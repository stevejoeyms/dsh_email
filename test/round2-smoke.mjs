// Opt-in, synthetic only. One isolated model request per case.
import { execFileSync } from 'node:child_process'
import { prompt, parse } from '../package/prompts.js'
import { readFileSync } from 'node:fs'
const cases = JSON.parse(readFileSync(new URL('../docs/cases-mvp/cases.round2.json', import.meta.url)))
for (const id of ['TC12a', 'TC14a', 'TC07a']) {
  const [, action, input] = cases.find(([key]) => key === id)
  const msg = prompt(action, input)
  const raw = execFileSync(process.execPath, ['test/agy-helium-adapter.mjs'], {
    input: JSON.stringify({ system: msg.system, input }),
    encoding: 'utf8',
    timeout: 120000,
  })
  console.log(JSON.stringify({ id, action, result: parse(action, raw, input) }))
}
