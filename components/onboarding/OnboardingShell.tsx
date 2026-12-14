import { Headline } from '@/components/landing/Headline'

import { Stepper, type StepKey } from './Stepper'

/**
 * Every onboarding screen: stepper, one short two-tone headline, then the step's content.
 * One decision per screen. Pass `demo` to show the page's single "Demo" label.
 * `band` is kept for callers but no longer drawn: the headline already says where you are.
 */
export function OnboardingShell({
  step,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  band,
  lead,
  rest,
  demo = false,
  children,
}: {
  step: StepKey
  band?: string
  lead: React.ReactNode
  rest: React.ReactNode
  demo?: boolean
  children: React.ReactNode
}) {
  return (
    <main className="bg-dots flex min-h-[calc(100dvh-70px)] flex-col">
      <div className="flex w-full flex-1 flex-col gap-7 px-3 py-6 sm:px-4 lg:px-5 lg:py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Stepper current={step} />
          {demo && (
            <span className="rounded-[6px] border border-dashed border-ink-muted bg-white px-2 py-1 font-mono text-[11px] tracking-[0.06em] text-ink-muted uppercase">
              Demo connection
            </span>
          )}
        </div>
        <Headline
          as="h1"
          lead={lead}
          rest={rest}
          className="max-w-[900px] !text-[clamp(28px,2.6vw,40px)]"
        />
        {children}
      </div>
    </main>
  )
}
