/**
 * The only statuses the UI may show (docs/design-decisions.md, decision 1).
 * Each one always renders as icon + word + color; the icon is decorative (aria-hidden).
 */
export const STATUSES = {
  pass: { label: 'Pass', icon: '✓', text: 'text-pass', bg: 'bg-pass-soft' },
  fail: { label: 'Fail', icon: '✕', text: 'text-fail', bg: 'bg-fail-soft' },
  blocked: { label: 'Blocked', icon: '⊘', text: 'text-blocked', bg: 'bg-blocked-soft' },
  review: { label: 'Needs review', icon: '?', text: 'text-review', bg: 'bg-review-soft' },
  notReached: { label: 'Not reached', icon: '–', text: 'text-idle', bg: 'bg-idle-soft' },
  historical: { label: 'Historical', icon: '↺', text: 'text-idle', bg: 'bg-idle-soft' },
  unavailable: { label: 'Unavailable', icon: '∅', text: 'text-idle', bg: 'bg-idle-soft' },
  pending: { label: 'Pending', icon: '◌', text: 'text-idle', bg: 'bg-idle-soft' },
} as const

export type Status = keyof typeof STATUSES

/** Provenance badges (decision 2). RECORDED always carries its time and revision. */
export type Provenance =
  | { kind: 'live' }
  | { kind: 'recorded'; at: string; revision: string }
  | { kind: 'sample' }
  | { kind: 'unavailable' }

export function provenanceLabel(p: Provenance): string {
  switch (p.kind) {
    case 'live':
      return 'LIVE'
    case 'recorded':
      return `RECORDED · ${p.at} · ${p.revision}`
    case 'sample':
      return 'SAMPLE'
    case 'unavailable':
      return 'UNAVAILABLE'
  }
}

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

/** Formats Person 2's integer cents for display. Never use it to derive a price (decision 3). */
export function formatCents(cents: number): string {
  return usd.format(cents / 100)
}
