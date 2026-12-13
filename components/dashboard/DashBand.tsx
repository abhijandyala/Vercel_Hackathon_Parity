import { PixelField } from '@/components/landing/PixelField'

/** The landing page's pixel band, sized for a dashboard page: a strip with a mono chip. */
export function DashBand({ label, seed = 5 }: { label: string; seed?: number }) {
  return (
    <div
      aria-hidden="true"
      className="relative h-[56px] overflow-hidden rounded-[18px] border border-line"
    >
      <PixelField seed={seed} density={1.6} />
      <span className="absolute top-1/2 left-4 flex h-7 -translate-y-1/2 items-center gap-2 rounded-[6px] bg-[#f0f6fb] px-2.5 font-mono text-[12px] font-medium tracking-[0.08em] text-[#262c2e] uppercase">
        <span className="h-[7px] w-[7px] bg-[#126bbe]" />
        {label}
      </span>
    </div>
  )
}
