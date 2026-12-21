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
writeFileSync(
  'package/THIRD-PARTY.txt',
  bundled.map((name) => name + '\n\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8')).join('\n\n'),
)
