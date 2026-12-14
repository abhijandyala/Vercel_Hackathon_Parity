import { IconDot } from '@/components/dashboard/ui/Tile'

export type StepTile = {
  name: string
  body: string
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
}

/** How a page's results are made, as small tiles: icon, a few words, one line. */
export function StepTiles({ title, steps }: { title: string; steps: StepTile[] }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="text-[15px] font-medium tracking-[-0.01em] text-ink">{title}</h2>
      <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {steps.map((s) => (
          <li
            key={s.name}
            className="flex items-center gap-3 rounded-[10px] border border-white/80 bg-white/80 p-4 shadow-[0_1px_2px_rgba(0,0,0,.03),0_16px_40px_rgba(30,60,120,.08)] backdrop-blur-xl"
          >
            <IconDot icon={s.icon} />
            <span className="flex min-w-0 flex-col">
              <span className="text-[14px] font-medium text-ink">{s.name}</span>
              <span className="text-[13px] leading-[18px] text-ink-muted">{s.body}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
