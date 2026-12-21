#!/usr/bin/env node
// Synthetic fixtures only. Runs one fresh agy CLI turn per workflow step in an empty temp dir.
import { execFile } from 'node:child_process'
import { appendFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const model = process.env.AGY_EVAL_MODEL || 'gemini-helium-medium'
const metaLog = process.env.AGY_META_LOG || ''
const chunks = []
for await (const c of process.stdin) chunks.push(c)
const payload = Buffer.concat(chunks).toString('utf8').trim()
if (!payload) {
  process.stderr.write('empty stdin payload\n')
  process.exit(1)
}

const prompt = [
  'Do NOT call any tools. Do NOT read or inspect any files or directories.',
  'Execute ONLY the business email task specified in the `system` field of the JSON below, using `input` as the sole data.',
  'Return ONLY a single valid JSON object with no markdown fences and no extra commentary.',
  '',
  payload,
].join('\n')

const cwd = mkdtempSync(join(tmpdir(), 'mail-eval-agy-'))
try {
  const stdout = await new Promise((resolve, reject) => {
    execFile(
      'agy',
      ['--model', model, '--disable-slash-commands', '--output-format', 'json', '-p', prompt],
      { cwd, timeout: 110000, maxBuffer: 4 * 1024 * 1024 },
      (err, out, stderr) => {
        if (err) {
          if (stderr) process.stderr.write(String(stderr))
          reject(err)
        } else {
          resolve(out)
        }
      },
    )
  })
  const env = JSON.parse(stdout)
  if (metaLog) {
    appendFileSync(
      metaLog,
      JSON.stringify({
        ts: new Date().toISOString(),
        model,
        conversation_id: env.conversation_id,
        status: env.status,
        duration_seconds: env.duration_seconds,
        usage: env.usage,
      }) + '\n',
    )
  }
  const text = String(env.response ?? '').trim()
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
  process.stdout.write(cleaned + '\n')
} finally {
  rmSync(cwd, { recursive: true, force: true })
}
