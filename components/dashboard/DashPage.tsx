import { Headline } from '@/components/landing/Headline'

import { DashBand } from './DashBand'

/** Every dashboard page opens the same way: a pixel band, then one two-tone headline. */
export function DashPage({
  band,
  seed,
  lead,
  rest,
  children,
}: {
  band: string
  seed?: number
  lead: React.ReactNode
  rest: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-8">
        <DashBand label={band} seed={seed} />
        <Headline
          as="h1"
          lead={lead}
          rest={rest}
          className="max-w-[920px] !text-[clamp(28px,2.6vw,42px)]"
        />
      </div>
      {children}
    </div>
  )
}
