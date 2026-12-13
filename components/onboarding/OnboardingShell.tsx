import { DashBand } from '@/components/dashboard/DashBand'
import { Headline } from '@/components/landing/Headline'

import { Stepper, type StepKey } from './Stepper'

/**
 * Every onboarding screen: stepper, pixel band, one two-tone headline, then the step's content.
 * One decision per screen. Pass `demo` to show the "Demo" label beside the stepper.
 */
export function OnboardingShell({
  step,
  band,
  lead,
  rest,
  demo = false,
  children,
}: {
  step: StepKey
  band: string
  lead: React.ReactNode
  rest: React.ReactNode
  demo?: boolean
  children: React.ReactNode
}) {
  return (
    <main className="bg-dots min-h-[calc(100dvh-70px)]">
      <div className="flex w-full flex-col gap-7 px-3 py-6 sm:px-4 lg:px-5 lg:py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Stepper current={step} />
          {demo && (
            <span className="rounded-[6px] border border-dashed border-ink-muted bg-white px-2 py-1 font-mono text-[11px] tracking-[0.06em] text-ink-muted uppercase">
              Demo connection
            </span>
          )}
        </div>
        <DashBand label={band} seed={step.length * 3} />
        <Headline as="h1" lead={lead} rest={rest} className="!text-[clamp(28px,2.8vw,44px)]" />
        {children}
      </div>
    </main>
  )
}
