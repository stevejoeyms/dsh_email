declare module '*/preflight.js' {
  export function routingOnly(i: { problem: string; fix?: string }): boolean
  export function deliveryNote(sources: string[]): string
}
