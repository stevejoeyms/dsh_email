#!/usr/bin/env node
// Synthetic fixtures only. Runs one fresh qoder-cn CLI turn per workflow step in an empty temp dir.
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'

const model = process.env.QODER_EVAL_MODEL || 'Qwen3.8-Flash'
const effort = process.env.QODER_EVAL_EFFORT || 'low'
const bundled = join(homedir(), '.qoder-cn/entry/qoder-cn')
const bin = process.env.QODER_BIN || (existsSync(bundled) ? bundled : 'qoder-cn')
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

const cwd = mkdtempSync(join(tmpdir(), 'mail-eval-qoder-'))
const args = ['-m', model, '--reasoning-effort', effort, '--tools', '', '--no-session-persistence', '-w', cwd, '-p', prompt]
try {
  const stdout = await new Promise((resolve, reject) => {
    const child = spawn(bin, args, { cwd, detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    let err = ''
    const kill = () => {
      try {
        process.kill(-child.pid, 'SIGKILL')
      } catch {}
      try {
        child.kill('SIGKILL')
      } catch {}
    }
    const stop = () => {
      clearTimeout(timer)
      process.off('SIGTERM', abort)
      process.off('SIGINT', abort)
    }
    const abort = () => {
      kill()
      reject(new Error('qoder-cn aborted'))
    }
    const timer = setTimeout(() => {
      kill()
      reject(new Error('qoder-cn timeout'))
    }, 100000)
    process.once('SIGTERM', abort)
    process.once('SIGINT', abort)
    child.stdout.on('data', (d) => (out += d))
    child.stderr.on('data', (d) => (err += d))
    child.on('error', (e) => {
      stop()
      reject(e)
    })
    child.on('close', (code) => {
      stop()
      if (code === 0) resolve(out)
      else {
        if (err) process.stderr.write(err)
        reject(new Error('qoder-cn exit ' + code))
      }
    })
  })
  const text = String(stdout).trim()
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
  process.stdout.write(cleaned + '\n')
} finally {
  rmSync(cwd, { recursive: true, force: true })
}
