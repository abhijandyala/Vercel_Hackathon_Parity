import { provenanceLabel, type Provenance } from '@/lib/design/status'

const STYLE: Record<Provenance['kind'], string> = {
  live: 'bg-accent text-white border-accent',
  recorded: 'bg-surface text-ink border-line',
  sample: 'bg-surface text-ink-muted border-ink-muted border-dashed',
  unavailable: 'bg-idle-soft text-idle border-line',
}

/** Exactly one per evidence view: LIVE, RECORDED · time · revision, SAMPLE or UNAVAILABLE (decision 2). */
export function ProvenanceBadge({ provenance }: { provenance: Provenance }) {
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-xs tracking-wide ${STYLE[provenance.kind]}`}
    >
      {provenanceLabel(provenance)}
    </span>
  )
}
