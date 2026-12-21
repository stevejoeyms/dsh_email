#!/usr/bin/env node
import { readFileSync } from 'node:fs'
const { system, input = {} } = JSON.parse(readFileSync(0, 'utf8'))
const keys = ['语气', '用词', '句式节奏', '结构排版', '开场结尾', '中英差异']
const out = system.includes('"points"')
  ? { points: [] }
  : system.includes('"edits"')
  ? { edits: (input.selected ?? []).map(({ id, quote }) => ({ id, replacement: quote })) } // 按原稿改稿：每条引文原样返回
  : system.includes('"issues"')
  ? { issues: [] }
  : system.includes('"rules"')
    ? { rules: keys.map((key) => ({ key, text: '占位' })) }
    : system.includes('"replacement"')
      ? { replacement: '好的，谢谢。' }
      : system.includes('"purpose"')
        ? { purpose: '同步', people: [], facts: [], gaps: [], questions: [] }
        : { subject: '主题', body: '正文', note: '说明' }
process.stdout.write(JSON.stringify(out))
