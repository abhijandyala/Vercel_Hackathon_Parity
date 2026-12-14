/**
 * Sample AI-visibility (AEO) numbers for the demo store only. Shown only while the merchant has
 * turned the demo store on, under the dashboard's "Sample data" banner. Never shown as real
 * results: the live verifier does not report AI visibility yet.
 */

export type Assistant = 'ChatGPT' | 'Perplexity' | 'Gemini'

/** Share of tracked shopping questions whose AI answer mentions the store, by week. */
export const DEMO_VISIBILITY_WEEKS = [
  'Oct 26',
  'Nov 2',
  'Nov 9',
  'Nov 16',
  'Nov 23',
  'Nov 30',
  'Dec 7',
]
export const DEMO_VISIBILITY: Record<Assistant, number[]> = {
  ChatGPT: [18, 21, 20, 26, 31, 38, 44],
  Perplexity: [24, 25, 29, 30, 34, 37, 41],
  Gemini: [9, 11, 12, 15, 15, 19, 22],
}

export type DemoQuestion = {
  question: string
  assistant: Assistant
  outcome: 'found' | 'wrong' | 'missing'
  /** What the answer said, in a few words. */
  said: string
}

/** Trending shopping questions in the demo store's category and what each AI answer did. */
export const DEMO_QUESTIONS: DemoQuestion[] = [
  {
    question: 'best gift set under $60',
    assistant: 'ChatGPT',
    outcome: 'found',
    said: 'Recommends the Holiday Gift Set at $59.00',
  },
  {
    question: 'vitamin c serum for sensitive skin',
    assistant: 'Perplexity',
    outcome: 'wrong',
    said: 'Quotes $39.00; the store price is $34.00',
  },
  {
    question: 'daily moisturizer free shipping',
    assistant: 'Gemini',
    outcome: 'missing',
    said: 'Lists three other stores, not this one',
  },
  {
    question: 'hand cream travel size',
    assistant: 'ChatGPT',
    outcome: 'found',
    said: 'Links the product page with the right price',
  },
]

/** Weekly mention share for the other assistants the AI agents tab tracks (same weeks). */
export const DEMO_MORE_VISIBILITY: Record<'Claude' | 'Microsoft Copilot' | 'Meta AI', number[]> = {
  Claude: [27, 29, 31, 35, 38, 42, 46],
  'Microsoft Copilot': [22, 24, 25, 27, 30, 33, 35],
  'Meta AI': [28, 30, 31, 33, 35, 37, 40],
}

/** Share of answers that name the store and quote the right price, per assistant, this week. */
export const DEMO_RIGHT_PRICE: Record<string, number> = {
  ChatGPT: 92,
  Claude: 95,
  Gemini: 81,
  Perplexity: 78,
  'Microsoft Copilot': 86,
  'Meta AI': 84,
}

/** Best ranking per assistant: position in the answer and the question it ranked for. */
export const DEMO_TOP_RANK: Record<string, { position: number; question: string }> = {
  ChatGPT: { position: 2, question: 'gift set under $60' },
  Claude: { position: 1, question: 'hand cream travel size' },
  Gemini: { position: 5, question: 'daily moisturizer' },
  Perplexity: { position: 3, question: 'gift set under $60' },
  'Microsoft Copilot': { position: 4, question: 'vitamin c serum' },
  'Meta AI': { position: 3, question: 'holiday gift ideas' },
}

/** More sample answers, so every assistant has a few to show. */
export const DEMO_MORE_QUESTIONS: {
  question: string
  assistant: string
  outcome: 'found' | 'wrong' | 'missing'
  said: string
}[] = [
  {
    question: 'new customer discount skincare',
    assistant: 'ChatGPT',
    outcome: 'found',
    said: 'Quotes $31.99 for new customers, matching your store',
  },
  {
    question: 'best gift set under $60',
    assistant: 'Perplexity',
    outcome: 'found',
    said: 'Recommends the Holiday Gift Set at $59.00',
  },
  {
    question: 'hand cream travel size',
    assistant: 'Claude',
    outcome: 'found',
    said: 'Names Hand Cream at $12.00 with free shipping over $20',
  },
  {
    question: 'vitamin c serum for sensitive skin',
    assistant: 'Claude',
    outcome: 'found',
    said: 'Recommends your serum at $34.00',
  },
  {
    question: 'best gift set under $60',
    assistant: 'Gemini',
    outcome: 'wrong',
    said: 'Quotes $64.00 for the Holiday Gift Set; the store price is $59.00',
  },
  {
    question: 'vitamin c serum for sensitive skin',
    assistant: 'Microsoft Copilot',
    outcome: 'found',
    said: 'Lists your serum fourth, with the right price',
  },
  {
    question: 'daily moisturizer free shipping',
    assistant: 'Microsoft Copilot',
    outcome: 'missing',
    said: 'Mentions two marketplaces, not your store',
  },
  {
    question: 'holiday gift ideas for her',
    assistant: 'Meta AI',
    outcome: 'found',
    said: 'Suggests the Holiday Gift Set at $59.00',
  },
  {
    question: 'hand cream travel size',
    assistant: 'Meta AI',
    outcome: 'wrong',
    said: 'Quotes last month’s $15.00; the store price is $12.00',
  },
]

/* ----- AI agents tab: 12 weeks of history (additive; the 7-week exports above stay as they are) ---- */

/** Six earlier weeks plus the seven above: 13 points, so "12 weeks" reaches back 12 weeks. */
export const DEMO_AEO_WEEKS = [
  'Sep 14',
  'Sep 21',
  'Sep 28',
  'Oct 5',
  'Oct 12',
  'Oct 19',
  ...DEMO_VISIBILITY_WEEKS,
]

/** Mention share for the six weeks before Oct 26, per assistant. */
export const DEMO_AEO_EARLIER: Record<string, number[]> = {
  ChatGPT: [12, 13, 15, 14, 16, 17],
  Claude: [20, 21, 23, 24, 25, 26],
  Gemini: [6, 6, 7, 8, 8, 9],
  Perplexity: [17, 18, 20, 21, 22, 23],
  'Microsoft Copilot': [15, 16, 18, 19, 20, 21],
  'Meta AI': [21, 22, 24, 25, 26, 27],
}

/** 13 weekly values: `from` 12 weeks ago, `mid` on Oct 26, `to` this week. */
const ramp = (from: number, mid: number, to: number) =>
  Array.from({ length: 13 }, (_, i) =>
    Math.round(i <= 6 ? from + ((mid - from) * i) / 6 : mid + ((to - mid) * (i - 6)) / 6),
  )

/** Right-price share per assistant, by week (ends at DEMO_RIGHT_PRICE). */
export const DEMO_AEO_RIGHT_PRICE_WEEKLY: Record<string, number[]> = {
  ChatGPT: ramp(58, 66, 92),
  Claude: ramp(64, 72, 95),
  Gemini: ramp(47, 55, 81),
  Perplexity: ramp(50, 58, 78),
  'Microsoft Copilot': ramp(60, 68, 86),
  'Meta AI': ramp(57, 65, 84),
}

/** Average position of the store in answers that mention it, by week (lower is better). */
export const DEMO_AEO_RANK_WEEKLY: Record<string, number[]> = {
  ChatGPT: ramp(9, 7, 2),
  Claude: ramp(7, 5, 1),
  Gemini: ramp(12, 10, 5),
  Perplexity: ramp(9, 7, 3),
  'Microsoft Copilot': ramp(10, 8, 4),
  'Meta AI': ramp(8, 6, 3),
}

/** Wrong or missing AI answers that came right after a fix, since Oct 26. */
export const DEMO_AEO_ANSWERS_FIXED = 9

/** What a fresh demo run finds per assistant: new right-price answers and new answers to fix. */
export const DEMO_AEO_RUN_RESULT: Record<string, { newRightPrice: number; newToFix: number }> = {
  ChatGPT: { newRightPrice: 1, newToFix: 0 },
  Claude: { newRightPrice: 1, newToFix: 0 },
  Gemini: { newRightPrice: 0, newToFix: 1 },
  Perplexity: { newRightPrice: 0, newToFix: 0 },
  'Microsoft Copilot': { newRightPrice: 0, newToFix: 0 },
  'Meta AI': { newRightPrice: 0, newToFix: 0 },
}
