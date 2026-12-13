import { LineChart } from 'lucide-react'

/** No order data, so no sales claim: the impact panel says so, and what a pilot would need. */
export function ImpactCard() {
  return (
    <section
      aria-labelledby="impact"
      className="bg-dots-soft flex flex-col gap-3 rounded-[24px] border border-dashed border-[#cfcfcf] bg-white p-6"
    >
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-idle-soft text-idle">
          <LineChart aria-hidden="true" className="h-4 w-4" />
        </span>
        <div className="flex flex-col">
          <span className="text-[12px] font-medium tracking-[0.08em] text-ink-muted uppercase">
            Impact
          </span>
          <h3 id="impact" className="text-[18px] font-medium tracking-[-0.01em] text-ink">
            Impact not measured
          </h3>
        </div>
      </div>
      <p className="max-w-[720px] text-[14px] leading-[21px] text-ink-muted">
        A price gap is a finding, not a sales loss. To measure impact, a pilot would need eligible
        shopping sessions, a comparison group without the fix, and an agreed observation window.
      </p>
    </section>
  )
}
