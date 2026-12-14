import { STATUSES, type Status } from '@/lib/design/status'

/** One of the 8 agreed statuses: always icon + word + color (design decision 1). */
export function StatusPill({ status }: { status: Status }) {
  const s = STATUSES[status]

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${s.bg} ${s.text}`}
    >
      <span aria-hidden="true">{s.icon}</span>
      {s.label}
    </span>
  )
}
