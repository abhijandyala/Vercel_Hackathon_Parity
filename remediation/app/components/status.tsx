/**
 * Status vocabulary, provenance badges and money formatting.
 * Mirrors Person 1's lib/design/status.ts (origin/person-1) with plain-CSS classes.
 * Every status renders as icon + word + color; the icon is aria-hidden.
 */

export const STATUSES = {
  pass: { label: 'Pass', icon: '✓', tone: 'pass' },
  fail: { label: 'Fail', icon: '✕', tone: 'fail' },
  blocked: { label: 'Blocked', icon: '⊘', tone: 'blocked' },
  review: { label: 'Needs review', icon: '?', tone: 'review' },
  notReached: { label: 'Not reached', icon: '–', tone: 'idle' },
  historical: { label: 'Historical', icon: '↺', tone: 'idle' },
  unavailable: { label: 'Unavailable', icon: '∅', tone: 'idle' },
  pending: { label: 'Pending', icon: '◌', tone: 'idle' },
} as const

export type Status = keyof typeof STATUSES

/** Maps a wire verdict word ('pass' | 'fail' | 'blocked' | 'review') to a UI status. */
export function toStatus(value: unknown): Status {
  if (value === 'pass' || value === 'fail' || value === 'blocked' || value === 'review') return value
  return 'unavailable'
}

export function StatusPill({ status, label }: { status: Status; label?: string }) {
  const s = STATUSES[status]
  return (
    <span className={`pill pill--${s.tone}`}>
      <span className="pill__icon" aria-hidden="true">
        {s.icon}
      </span>
      {label ? `${s.label}: ${label}` : s.label}
    </span>
  )
}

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

export function ProvenanceBadge({ p }: { p: Provenance }) {
  const cls = p.kind === 'live' ? 'badge badge--live' : p.kind === 'sample' ? 'badge badge--sample' : 'badge'
  return <span className={cls}>{provenanceLabel(p)}</span>
}

/** Formats an ISO timestamp as `YYYY-MM-DD HH:MM UTC` without locale dependence. */
export function utc(iso: string | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)} UTC`
}

/** Short `HH:MM UTC` form used inside RECORDED badges. */
export function utcTime(iso: string | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return `${d.toISOString().slice(11, 16)} UTC`
}

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

/** Formats recorded integer cents for display. Never used to derive a price or a verdict. */
export function formatCents(cents: number): string {
  return usd.format(cents / 100)
}

/**
 * Renders recorded integer cents (independent verifier or preflight) as USD.
 * The source field and raw cents sit in the title; the table caption names the source.
 */
export function Money({ cents, field }: { cents: unknown; field: string }) {
  if (typeof cents !== 'number' || !Number.isInteger(cents)) {
    return <span className="muted">—</span>
  }
  return (
    <span className="money" title={`${field}: ${cents}`}>
      {formatCents(cents)}
    </span>
  )
}

/** Only https URLs (and http on localhost for dev) become links; anything else renders as text. */
export function safeHref(value: unknown): string | null {
  if (typeof value !== 'string') return null
  try {
    const u = new URL(value)
    if (u.protocol === 'https:') return u.toString()
    if (u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1')) return u.toString()
  } catch {
    return null
  }
  return null
}

export function ExternalLink({ href, children }: { href: unknown; children: React.ReactNode }) {
  const url = safeHref(href)
  if (!url) return <StatusPill status="unavailable" />
  return (
    <a href={url} target="_blank" rel="noreferrer">
      {children}
      <span aria-hidden="true"> ↗</span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}

/** Renders an opaque reference (never a token or private URL) in mono, or Unavailable. */
export function Ref({ value }: { value: unknown }) {
  if (typeof value !== 'string' || value.length === 0) return <StatusPill status="unavailable" />
  return <code translate="no">{value}</code>
}
