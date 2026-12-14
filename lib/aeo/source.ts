/**
 * README: Replace these two functions with the real AEO service; the AI agents tab only reads
 * through them. `getAeoSnapshot` returns everything the tab draws (null = not connected yet);
 * `runAssistant` asks one assistant the tracked questions again. Today both only serve sample
 * data, and only when the merchant has the demo store on. `getSchedule` / `saveSchedule` keep the
 * automatic re-check time; in the demo that is only remembered in this browser (localStorage) —
 * the real scheduler that actually runs the checks comes with the AEO service.
 */

import {
  DEMO_AEO_ANSWERS_FIXED,
  DEMO_AEO_EARLIER,
  DEMO_AEO_RANK_WEEKLY,
  DEMO_AEO_RIGHT_PRICE_WEEKLY,
  DEMO_AEO_RUN_RESULT,
  DEMO_AEO_WEEKS,
  DEMO_MORE_QUESTIONS,
  DEMO_MORE_VISIBILITY,
  DEMO_QUESTIONS,
  DEMO_RIGHT_PRICE,
  DEMO_TOP_RANK,
  DEMO_VISIBILITY,
} from '@/lib/dashboard/demoVisibility'

import type {
  AeoAssistant,
  AeoAssistantId,
  AeoImprovement,
  AeoOutcome,
  AeoQuestionResult,
  AeoRun,
  AeoSchedule,
  AeoSnapshot,
} from './types'

export type {
  AeoAssistant,
  AeoAssistantId,
  AeoImprovement,
  AeoQuestionResult,
  AeoRun,
  AeoSchedule,
  AeoSnapshot,
}

const QUESTIONS_PER_RUN = 40
const HOUR = 3_600_000

const NAMES: Record<AeoAssistantId, string> = {
  chatgpt: 'ChatGPT',
  claude: 'Claude',
  gemini: 'Gemini',
  perplexity: 'Perplexity',
  copilot: 'Microsoft Copilot',
  meta: 'Meta AI',
}

const ORDER: AeoAssistantId[] = ['chatgpt', 'claude', 'gemini', 'perplexity', 'copilot', 'meta']

const RECENT: Record<string, number[]> = { ...DEMO_VISIBILITY, ...DEMO_MORE_VISIBILITY }
const WEEKLY: Record<string, number[]> = Object.fromEntries(
  Object.entries(RECENT).map(([name, v]) => [name, [...(DEMO_AEO_EARLIER[name] ?? []), ...v]]),
)

const idOf = (name: string): AeoAssistantId => ORDER.find((id) => NAMES[id] === name) ?? 'chatgpt'

const OUTCOME: Record<'found' | 'wrong' | 'missing', AeoOutcome> = {
  found: 'found',
  wrong: 'wrong_price',
  missing: 'missing',
}

/** Sample improvements, each tied to a fix in the demo history where there is one. */
const IMPROVEMENTS: AeoImprovement[] = [
  {
    date: '2026-12-12',
    assistantId: 'chatgpt',
    text: 'ChatGPT now quotes $31.99 for new customers after your fix',
    fixId: 'f4',
  },
  {
    date: '2026-11-22',
    assistantId: 'perplexity',
    text: 'Perplexity started recommending the Holiday Gift Set',
  },
  {
    date: '2026-11-22',
    assistantId: 'gemini',
    text: 'Gemini now mentions free shipping over $20 after your fix',
    fixId: 'f3',
  },
  {
    date: '2026-11-14',
    assistantId: 'claude',
    text: 'Claude stopped quoting last month’s $15.00 for Hand Cream',
    fixId: 'f2',
  },
  {
    date: '2026-11-03',
    assistantId: 'copilot',
    text: 'Microsoft Copilot shows the loyalty price to returning customers',
    fixId: 'f1',
  },
]

function demoSnapshot(now: number): AeoSnapshot {
  const lastRun = new Date(now - 2 * HOUR).toISOString()
  const assistants: AeoAssistant[] = ORDER.map((id) => {
    const weekly = WEEKLY[NAMES[id]] ?? []
    return {
      id,
      name: NAMES[id],
      mentionRate: weekly.at(-1) ?? 0,
      rightPriceRate: DEMO_RIGHT_PRICE[NAMES[id]] ?? 0,
      topRank: DEMO_TOP_RANK[NAMES[id]] ?? null,
      weekly,
      rightPriceWeekly: DEMO_AEO_RIGHT_PRICE_WEEKLY[NAMES[id]] ?? [],
      rankWeekly: DEMO_AEO_RANK_WEEKLY[NAMES[id]] ?? [],
      questionsPerRun: QUESTIONS_PER_RUN,
    }
  })
  const questions: AeoQuestionResult[] = [
    ...DEMO_QUESTIONS.map((q) => ({
      assistantId: idOf(q.assistant),
      question: q.question,
      outcome: OUTCOME[q.outcome],
      said: q.said,
      trending: true,
    })),
    ...DEMO_MORE_QUESTIONS.map((q) => ({
      assistantId: idOf(q.assistant),
      question: q.question,
      outcome: OUTCOME[q.outcome],
      said: q.said,
      trending: false,
    })),
  ]

  return {
    assistants,
    runs: ORDER.map((id) => ({
      assistantId: id,
      status: 'done',
      finishedAt: lastRun,
      questionsAsked: QUESTIONS_PER_RUN,
    })),
    questions,
    improvements: IMPROVEMENTS,
    weeks: DEMO_AEO_WEEKS,
    updatedAt: lastRun,
    since: { week: 'Oct 26', answersFixed: DEMO_AEO_ANSWERS_FIXED },
  }
}

/** Everything the AI agents tab shows, or null while no AEO service is connected. */
/** The sample's fixed "now", so the page renders the same on the server and in the browser. */
export const DEMO_NOW = Date.parse('2026-12-13T20:00:00Z')

export function getAeoSnapshot({
  demo,
  now = DEMO_NOW,
}: {
  demo: boolean
  now?: number
}): AeoSnapshot | null {
  return demo ? demoSnapshot(now) : null
}

/** Ask one assistant the tracked questions again. In the demo this is simulated (~3s). */
export async function runAssistant(
  id: AeoAssistantId,
  { demo, durationMs = 3000 }: { demo: boolean; durationMs?: number },
): Promise<AeoRun> {
  if (!demo) {
    return { assistantId: id, status: 'not_connected', finishedAt: null, questionsAsked: 0 }
  }
  await new Promise((resolve) => setTimeout(resolve, durationMs))
  const name = NAMES[id]
  const found = DEMO_AEO_RUN_RESULT[name] ?? { newRightPrice: 0, newToFix: 0 }

  return {
    assistantId: id,
    status: 'done',
    finishedAt: new Date().toISOString(),
    questionsAsked: QUESTIONS_PER_RUN,
    mentionRate: (WEEKLY[name]?.at(-1) ?? 0) + found.newRightPrice,
    rightPriceRate: Math.min(100, (DEMO_RIGHT_PRICE[name] ?? 0) + found.newRightPrice),
    rank: DEMO_AEO_RANK_WEEKLY[name]?.at(-1),
    ...found,
  }
}

const SCHEDULE_KEY = 'parity.aeo.schedule'
export const DEFAULT_SCHEDULE: AeoSchedule = { frequency: 'weekly', day: 1, hour: 9 }

/** The automatic re-check time. Demo: read from this browser; the AEO service will own it. */
export function getSchedule(): AeoSchedule {
  try {
    const raw = (typeof window === 'undefined' ? undefined : window.localStorage)?.getItem(
      SCHEDULE_KEY,
    )
    if (raw) return { ...DEFAULT_SCHEDULE, ...(JSON.parse(raw) as Partial<AeoSchedule>) }
  } catch {
    // Unreadable or blocked storage: fall back to the default.
  }
  return DEFAULT_SCHEDULE
}

/** Save the automatic re-check time. Demo: this browser only; the AEO service will run it. */
export function saveSchedule(s: AeoSchedule): void {
  try {
    ;(typeof window === 'undefined' ? undefined : window.localStorage)?.setItem(
      SCHEDULE_KEY,
      JSON.stringify(s),
    )
  } catch {
    // Storage blocked: the choice lasts for this visit only.
  }
}

/** The next time the schedule fires after `now`, or null when it is off. */
export function nextCheck(s: AeoSchedule, now: Date = new Date()): Date | null {
  if (s.frequency === 'off') return null
  const d = new Date(now)
  d.setHours(s.hour, 0, 0, 0)
  for (let i = 0; i < 15; i++) {
    if (d > now && (s.frequency === 'daily' || d.getDay() === s.day)) return d
    d.setDate(d.getDate() + 1)
  }
  return null
}
