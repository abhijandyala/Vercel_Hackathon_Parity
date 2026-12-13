import { PixelField } from './PixelField'

/** A 72 px divider: hatched gutters, an animated pixel strip and a mono label chip. */
export function SectionBand({ label, seed = 3 }: { label: string; seed?: number }) {
  return (
    <div
      aria-hidden="true"
      className="grid h-[72px] grid-cols-[1fr_minmax(0,1400px)_1fr] border-y border-line"
    >
      <div className="bg-hatch" />
      <div className="relative overflow-hidden border-x border-line">
        <PixelField seed={seed} density={2.2} />
        <span className="absolute top-1/2 left-5 flex h-7 -translate-y-1/2 items-center gap-2 rounded-[6px] bg-[#f0f6fb] px-2.5 font-mono text-[12px] font-medium tracking-[0.08em] text-[#262c2e] uppercase md:left-[120px]">
          <span className="h-[7px] w-[7px] bg-[#126bbe]" />
          {label}
        </span>
      </div>
      <div className="bg-hatch" />
    </div>
  )
}
