// Offline adapter for a disposable DSH web profile. Never included in package/.
export const inject = ['llm']
const model = { provider: 'mail-fixture', id: 'local', name: 'local', context: { contextWindow: 64000 } }
async function* stream({ system }) {
  const data = system?.includes('理解要求')
    ? { complexity: '简单', purpose: '通知项目组', people: [], facts: [], gaps: [], questions: [] }
    : system?.includes('审核当前稿')
      ? { issues: [] }
      : { subject: '集成测试', body: '仅用于隔离测试。', note: '合成数据' }
  const text = JSON.stringify(data)
  yield { type: 'block-start', index: 0, block: { type: 'text', text: '' } }
  yield { type: 'text-delta', index: 0, text }
  yield { type: 'block-end', index: 0, block: { type: 'text', text } }
  yield { type: 'finish', reason: { kind: 'stop' } }
}
export function apply(ctx) {
  if (process.env.MAIL_FIXTURE !== '1') throw Error('仅供隔离测试')
  ctx.llm.registerAdapter([model.provider], {
    providerInfo: (id) => ({ id, name: id }),
    providerRetryPolicy: () => undefined,
    listModels: async () => [model],
    resolveModel: async () => model,
    prepareCall: async () => ({ model, stream }),
  })
}
