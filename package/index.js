import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { workflow, MailError } from './workflow.js'
import { catalog, invoke, routeFor, reasoning, resolveRoute } from './host.js'
export const inject = ['connection']

export function storage(dir) {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(join(dir, 'mail.sqlite'))
  db.exec(`PRAGMA busy_timeout=3000; PRAGMA secure_delete=ON;
 CREATE TABLE IF NOT EXISTS workspace(id INTEGER PRIMARY KEY, rev INTEGER, body TEXT);
 CREATE TABLE IF NOT EXISTS metadata(id INTEGER PRIMARY KEY, checkpointKey BLOB);
 INSERT OR IGNORE INTO metadata VALUES(1,randomblob(32));
 INSERT OR IGNORE INTO workspace VALUES(1,0,'null')`)
  return {
    checkpointKey: db.prepare('SELECT checkpointKey FROM metadata WHERE id=1').get().checkpointKey,
    load() {
      const { rev, body } = db.prepare('SELECT rev,body FROM workspace WHERE id=1').get()
      return { rev, data: JSON.parse(body) }
    },
    save({ rev, data }) {
      if (
        !Number.isSafeInteger(rev) ||
        !Array.isArray(data?.tasks) ||
        !Array.isArray(data.styles) ||
        !data.settings
      )
        throw new MailError('保存数据无效')
      for (const t of data.tasks) {
        if (t.finalized?.active) {
          const v = t.versions.at(-1)
          if (!v || v.id !== t.finalized.versionId || v.subject !== t.subject || v.body !== t.body)
            throw new MailError('定稿与锁定版本不一致')
        }
      }
      const result = db
        .prepare('UPDATE workspace SET rev=rev+1,body=? WHERE id=1 AND rev=?')
        .run(JSON.stringify(data), rev)
      if (!result.changes) throw new MailError('其他窗口已更新，请先复制当前内容再重新打开')
      return rev + 1
    },
    close() {
      db.close()
    },
  }
}
export function apply(ctx) {
  const profile = ctx.get('profileContext')
  const dir =
    profile?.dir ||
    join(
      process.env.DSH_HOME || join(homedir(), '.dsh'),
      'profiles',
      profile?.name || process.env.DSH_PROFILE || 'desktop',
    )
  const store = storage(join(dir, 'email-copilot'))
  const run = workflow((...args) => invoke(ctx, ...args), { checkpointKey: store.checkpointKey })
  const active = new Map()
  ctx.effect(
    () => () => {
      for (const c of active.values()) c.abort()
      store.close()
    },
    'email-copilot lifetime',
  )
  const handlers = {
    load: () => store.load(),
    save: (p) => store.save(p),
    catalog: () => catalog(ctx),
    reasoning: (p) => reasoning(ctx, routeFor(ctx, p.model)),
    cancel: ({ runId }) => {
      active.get(runId)?.abort()
      return true
    },
    async run(p) {
      if (
        ![
          'review',
          'understand',
          'write',
          'rewrite',
          'local',
          'revise',
          'extract',
          'align',
          'learn',
          'trial',
          'tune',
        ].includes(p.action) ||
        typeof p.runId !== 'string' ||
        active.has(p.runId)
      )
        throw new MailError('无效或重复请求')
      const controller = new AbortController()
      active.set(p.runId, controller)
      try {
        return await run(
          { ...p, route: await resolveRoute(ctx, p.model, p.effort, controller.signal) },
          controller.signal,
        )
      } finally {
        active.delete(p.runId)
      }
    },
  }
  for (const [name, handle] of Object.entries(handlers)) {
    const method = 'email-copilot/' + name
    ctx.connection.fetch.register({
      path: '/api/' + method,
      methods: ['POST'],
      requestBody: 'buffered',
      async fetch(request) {
        if (request.headers.get('content-type')?.split(';')[0] !== 'application/json')
          return new Response(null, { status: 415 })
        const frame = await request.json().catch(() => null)
        if (
          frame?.type !== 'client-request' ||
          frame.method !== method ||
          typeof frame.rpcId !== 'string' ||
          !frame.payload
        )
          return new Response(null, { status: 400 })
        let result
        try {
          result = { ok: true, value: await handle(frame.payload) }
        } catch (e) {
          result = {
            ok: false,
            error: {
              code: 'mail/failed',
              message: e instanceof MailError ? e.message : '邮件操作失败，请检查 DSH 配置后重试',
              details: {},
            },
          }
        }
        return Response.json(
          { type: 'server-response', rpcId: frame.rpcId, result },
          { headers: { 'Cache-Control': 'no-store' } },
        )
      },
    })
  }
}
