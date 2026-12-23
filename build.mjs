import { compile } from './methods/compile.mjs'
compile()
import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
const css = execFileSync('node_modules/.bin/tailwindcss', ['-i', 'src/index.css', '--minify'], {
  encoding: 'utf8',
})
await build({
  entryPoints: ['src/main.tsx'],
  bundle: true,
  format: 'iife',
  target: 'chrome120',
  minify: true,
  define: { MAIL_CSS: JSON.stringify(css), 'process.env.NODE_ENV': '"production"' },
  outfile: 'package/client.js',
})

import { readFileSync, writeFileSync } from 'node:fs'
const bundled = ['react', 'react-dom', 'scheduler', 'lucide-react', 'tailwindcss']
const standards = [
  '公共规范参考示例的来源（仅把公开写作原则提炼为槽位化骨架，不收录原文）',
  '',
  '- 美国陆军 AR 25-50、Tongue and Quill（美国联邦政府出版物，公有领域）',
  '- SEC《A Plain English Handbook》（美国联邦政府出版物，公有领域）',
  '- 美国联邦《Federal Plain Language Guidelines》（公有领域）',
  '- GOV.UK Style Guide（Open Government Licence v3.0，署名；https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/；仅提炼原则）',
  '- 欧盟委员会《How to write clearly》（欧盟委员会出版物，署名复用；仅提炼原则）',
  '- Mailchimp Content Style Guide（CC BY-NC 4.0，https://creativecommons.org/licenses/by-nc/4.0/；仅借鉴原则改写为规则，不收录原文）',
].join('\n')
writeFileSync(
  'package/THIRD-PARTY.txt',
  bundled.map((name) => name + '\n\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8')).join('\n\n') +
    '\n\n' +
    standards +
    '\n',
)
