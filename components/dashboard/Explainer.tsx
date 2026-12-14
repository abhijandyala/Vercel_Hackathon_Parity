import { caseById, type DocumentedCase } from '@/lib/dashboard/cases'

import { CaseList } from './CaseList'

/** Numbered steps in one row: how the page's results are made. Plain text, no icons. */
export function Steps({
  title,
  steps,
}: {
  title: string
  steps: { name: string; body: string }[]
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="text-[18px] font-medium tracking-[-0.01em] text-ink">{title}</h2>
      <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {steps.map((s, i) => (
          <li
            key={s.name}
            className="flex flex-col gap-2 rounded-[10px] border border-black/[0.06] bg-white p-5"
          >
            <span className="font-mono text-[12px] text-ink-muted tabular-nums">0{i + 1}</span>
            <span className="text-[16px] font-medium tracking-[-0.01em] text-ink">{s.name}</span>
            <span className="text-[14px] leading-[20px] text-ink-muted">{s.body}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** A heading and a few documented public cases picked by id. */
export function RelatedCases({ title, ids }: { title: string; ids: string[] }) {
  const cases = ids.map(caseById).filter((c): c is DocumentedCase => Boolean(c))

  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="text-[18px] font-medium tracking-[-0.01em] text-ink">{title}</h2>
      <CaseList cases={cases} />
    </section>
  )
}
