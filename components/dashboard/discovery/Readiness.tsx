import { ArrowUpRight } from 'lucide-react'

import { READINESS, type ReadinessScan } from '@/lib/aeo/readiness'

import { Tile } from '../ui/Tile'

function Scan({ scan, strong }: { scan: ReadinessScan; strong?: boolean }) {
  return (
    <a
      href={scan.url}
      target="_blank"
      rel="noreferrer"
      className="group flex flex-1 flex-col gap-1 rounded-[10px] border border-black/10 bg-white/70 p-4 hover:border-black/25"
    >
      <span className="text-[13px] text-black/55">{scan.label}</span>
      <span
        className={`text-[44px] leading-none font-semibold tabular-nums ${strong ? 'text-emerald-600' : 'text-black/80'}`}
      >
        {scan.score}
        <span className="ml-1 text-[16px] font-normal text-black/40">/ 100</span>
      </span>
      <span className="text-[13px] text-black/70">{scan.verdict}</span>
      <span className="flex items-center gap-1 text-[12px] text-black/45 group-hover:text-black/70">
        {scan.essential} · open scan <ArrowUpRight className="size-3" aria-hidden />
      </span>
    </a>
  )
}

/** Real, measured AI-readiness result. Shown in every mode: nothing here is sample data. */
export function Readiness() {
  const r = READINESS
  return (
    <Tile
      title="Can AI shoppers read your store?"
      info="Vercel's Is Agentic scan, scored by Ora, run on the Parity test store before and after a Factory fix."
    >
      <div className="flex flex-col gap-3">
        <p className="text-[14px] text-black/70">
          Measured on the {r.store}. A Factory workstream opened one fix, and the score went from{' '}
          <strong>{r.before.score}</strong> to <strong>{r.after.score}</strong>.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Scan scan={r.before} />
          <Scan scan={r.after} strong />
        </div>
        <ul className="flex flex-wrap gap-1.5" aria-label="What the fix added">
          {r.changes.map((c) => (
            <li key={c} className="rounded-full bg-black/5 px-2.5 py-1 text-[12px] text-black/65">
              {c}
            </li>
          ))}
        </ul>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
          <a
            className="underline underline-offset-2"
            href={r.fixPr}
            target="_blank"
            rel="noreferrer"
          >
            See the fix (PR #14)
          </a>
          <a
            className="underline underline-offset-2"
            href={r.guardCheck}
            target="_blank"
            rel="noreferrer"
          >
            Chained check on a price fix (PR #15)
          </a>
        </p>
      </div>
    </Tile>
  )
}
