/**
 * The shape the AI agents tab reads. The real AEO (answer engine optimization) service should
 * return exactly this; until then lib/aeo/source.ts builds it from sample data.
 */

export type AeoAssistantId = 'chatgpt' | 'claude' | 'gemini' | 'perplexity' | 'copilot' | 'meta'

export type AeoAssistant = {
  id: AeoAssistantId
  /** Display name, e.g. "Microsoft Copilot". */
  name: string
  /** Share of tracked questions whose answer mentions the store this week, in %. */
  mentionRate: number
  /** Share of those mentions that quote the right price, in %. */
  rightPriceRate: number
  /** Best position the store reached in an answer, and for which question. */
  topRank: { position: number; question: string } | null
  /** Mention rate per week, one value per `AeoSnapshot.weeks` label. */
  weekly: number[]
  /** Right-price rate per week, same weeks. */
  rightPriceWeekly: number[]
  /** Average position in answers that mention the store, per week (lower is better). */
  rankWeekly: number[]
  /** How many questions each run asks. */
  questionsPerRun: number
}

export type AeoRun = {
  assistantId: AeoAssistantId
  status: 'done' | 'not_connected'
  /** ISO time the run finished. */
  finishedAt: string | null
  questionsAsked: number
  /** What this run measured, when it finished: becomes the newest point on the chart. */
  mentionRate?: number
  rightPriceRate?: number
  rank?: number
  /** Answers that newly quote the right price, and answers that newly need a fix. */
  newRightPrice?: number
  newToFix?: number
}

/** When the AEO service re-checks every assistant on its own. */
export type AeoSchedule = {
  frequency: 'daily' | 'weekly' | 'biweekly' | 'off'
  /** 0 = Sunday … 6 = Saturday (weekly and every-2-weeks only). */
  day: number
  /** Hour of day, 0–23, local time. */
  hour: number
}

export type AeoOutcome = 'found' | 'wrong_price' | 'missing'

export type AeoQuestionResult = {
  assistantId: AeoAssistantId
  question: string
  outcome: AeoOutcome
  /** What the answer said, in a few words. */
  said: string
  /** Shown in the trending questions list. */
  trending: boolean
}

export type AeoImprovement = {
  /** ISO date, e.g. 2026-12-12. */
  date: string
  assistantId: AeoAssistantId
  text: string
  /** The fix that caused it, if any. */
  fixId?: string
}

export type AeoSnapshot = {
  assistants: AeoAssistant[]
  /** Latest run per assistant. */
  runs: AeoRun[]
  questions: AeoQuestionResult[]
  improvements: AeoImprovement[]
  /** Week labels for `AeoAssistant.weekly`. */
  weeks: string[]
  /** ISO time of the newest data. */
  updatedAt: string
  /** Where "Since you started" counts from: a `weeks` label, and wrong answers fixed since. */
  since: { week: string; answersFixed: number }
}
