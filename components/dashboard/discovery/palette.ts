import type { AeoAssistantId } from '@/lib/aeo/types'

/** Line colors on the AI agents chart. Blue is kept for the average (the selection). */
export const LINE_COLOR: Record<AeoAssistantId | 'avg', string> = {
  avg: '#0879cf',
  chatgpt: '#0f0f0f',
  claude: '#d97757',
  gemini: '#8b5cf6',
  perplexity: '#1f8a8f',
  copilot: '#64748b',
  meta: '#db2777',
}
