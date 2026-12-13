import { Check } from 'lucide-react'

export const ONBOARDING_STEPS = [
  { key: 'account', label: 'Account' },
  { key: 'connect', label: 'Connect' },
  { key: 'setup', label: 'Setup' },
  { key: 'dashboard', label: 'Dashboard' },
] as const

export type StepKey = (typeof ONBOARDING_STEPS)[number]['key']

/** Account · Connect · Setup · Dashboard, with the current step highlighted. */
export function Stepper({ current }: { current: StepKey }) {
  const at = ONBOARDING_STEPS.findIndex((s) => s.key === current)

  return (
    <ol aria-label="Setup progress" className="flex flex-wrap items-center gap-2 text-[13px]">
      {ONBOARDING_STEPS.map((s, i) => {
        const done = i < at
        const now = i === at
        return (
          <li key={s.key} className="flex items-center gap-2">
            <span
              aria-current={now ? 'step' : undefined}
              className={`flex h-8 items-center gap-2 rounded-full px-3 font-medium ${
                now
                  ? 'bg-ink text-white shadow-[0_4px_12px_rgba(0,0,0,.18)]'
                  : done
                    ? 'bg-[#eef5fc] text-accent'
                    : 'bg-white text-ink-muted shadow-[inset_0_0_0_1px_#e1e1e1]'
              }`}
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full font-mono text-[11px] ${
                  now ? 'bg-white/20' : done ? 'bg-accent text-white' : 'bg-[#f3f3f3]'
                }`}
              >
                {done ? <Check aria-hidden="true" className="h-3 w-3" /> : i + 1}
              </span>
              {s.label}
              {done && <span className="sr-only">(done)</span>}
            </span>
            {i < ONBOARDING_STEPS.length - 1 && (
              <span aria-hidden="true" className="h-px w-5 bg-[#d9d9d9]" />
            )}
          </li>
        )
      })}
    </ol>
  )
}
