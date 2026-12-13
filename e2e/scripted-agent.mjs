// Preloaded into Person 2's verifier with NODE_OPTIONS=--import when E2E_AGENT=scripted.
// It replaces the AI SDK's default provider (ai/dist resolveLanguageModel reads
// globalThis.AI_SDK_DEFAULT_PROVIDER before falling back to the AI Gateway), so Path B runs
// without an AI Gateway key. The model is scripted, not an LLM: it calls quote_cart once with the
// variant and quantity from the shopper prompt, then reports the line_cents the tool returned.
// This mirrors faithfulAgent() in Person 2's own lib/e2e.test.ts. Person 2's code is unchanged.

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
}

function scriptedModel(modelId) {
  return {
    specificationVersion: 'v4',
    provider: 'e2e-scripted',
    modelId,
    supportedUrls: {},
    async doGenerate({ prompt }) {
      const text = JSON.stringify(prompt)
      const toolTurns = prompt.filter((m) => m.role === 'tool').length
      if (toolTurns === 0) {
        const variant = /the (\S+) variant/.exec(text)?.[1] ?? 'LUMA-100'
        const quantity = Number(/quantity (\d+)/.exec(text)?.[1] ?? 1)
        return {
          content: [{ type: 'tool-call', toolCallId: 'c1', toolName: 'quote_cart', input: JSON.stringify({ variant, quantity }) }],
          finishReason: { unified: 'tool-calls', raw: undefined },
          usage,
          warnings: [],
        }
      }
      const line = /\\*"line_cents\\*":\s*(\d+)/.exec(text)?.[1]
      return {
        content: [{ type: 'text', text: line ? `QUOTED_LINE_CENTS: ${line}` : 'The quote tool returned no price.' }],
        finishReason: { unified: 'stop', raw: undefined },
        usage,
        warnings: [],
      }
    },
    async doStream() {
      throw new Error('e2e scripted agent supports generateText only')
    },
  }
}

globalThis.AI_SDK_DEFAULT_PROVIDER = {
  specificationVersion: 'v4',
  languageModel: (id) => scriptedModel(id),
  embeddingModel: () => {
    throw new Error('not supported')
  },
  imageModel: () => {
    throw new Error('not supported')
  },
}
