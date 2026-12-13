import { formatCents } from '@/lib/design/status'

/**
 * A price exactly as Person 2 observed it, in cents (decision 3).
 * Absent means the path never reached this step: shown as a dash with text for screen readers.
 */
export function MoneyCell({ cents }: { cents?: number }) {
  if (cents === undefined) {
    return (
      <span className="font-mono text-ink-muted">
        <span aria-hidden="true">–</span>
        <span className="sr-only">Not observed</span>
      </span>
    )
  }

  return <span className="font-mono tabular-nums">{formatCents(cents)}</span>
}
