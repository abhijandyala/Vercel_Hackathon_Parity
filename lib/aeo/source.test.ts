import { expect, test } from 'vitest'

import { getAeoSnapshot, runAssistant } from './source'

test('no snapshot unless the demo store is on', () => {
  expect(getAeoSnapshot({ demo: false })).toBeNull()
})

test('the demo snapshot covers six assistants with weekly numbers for every week', () => {
  const s = getAeoSnapshot({ demo: true, now: Date.parse('2026-12-13T12:00:00Z') })!
  expect(s.assistants.map((a) => a.name)).toEqual([
    'ChatGPT',
    'Claude',
    'Gemini',
    'Perplexity',
    'Microsoft Copilot',
    'Meta AI',
  ])
  for (const a of s.assistants) expect(a.weekly).toHaveLength(s.weeks.length)
  expect(s.runs).toHaveLength(6)
  expect(s.updatedAt).toBe('2026-12-13T10:00:00.000Z')
  for (const a of s.assistants) {
    expect(s.questions.some((q) => q.assistantId === a.id)).toBe(true)
  }
})

test('runs are simulated in the demo and not connected otherwise', async () => {
  expect((await runAssistant('claude', { demo: false })).status).toBe('not_connected')
  const run = await runAssistant('claude', { demo: true, durationMs: 1 })
  expect(run.status).toBe('done')
  expect(run.questionsAsked).toBe(40)
})
