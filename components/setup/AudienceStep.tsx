'use client'

import { Check, CircleAlert } from 'lucide-react'

import type { Setup } from '@/lib/onboarding/workspace'

import { COHORTS, CURRENCIES, MARKETS } from './options'
import { CARD, Chip, INPUT } from './ui'

const SCHEDULES: { value: Setup['schedule']; label: string; note: string }[] = [
  { value: 'manual', label: 'Manual', note: 'Run a check when you press the button.' },
  { value: 'daily', label: 'Daily', note: 'Check once a day and flag anything new.' },
]

function Legend({ children }: { children: React.ReactNode }) {
  return <legend className="mb-3 text-[15px] font-medium text-ink">{children}</legend>
}

/** Screen 3: which customers to compare, where, and how often. */
export function AudienceStep({
  setup,
  onChange,
}: {
  setup: Setup
  onChange: (patch: Partial<Setup>) => void
}) {
  const none = setup.cohorts.length === 0

  function toggleCohort(value: Setup['cohorts'][number]) {
    const has = setup.cohorts.includes(value)
    const next = COHORTS.map((c) => c.value).filter((v) =>
      v === value ? !has : setup.cohorts.includes(v),
    )
    onChange({ cohorts: next })
  }

  return (
    <div className={`flex flex-col gap-8 p-6 sm:p-8 ${CARD}`}>
      <fieldset aria-describedby="cohort-hint">
        <Legend>Customer types to compare</Legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {COHORTS.map((c) => {
            const on = setup.cohorts.includes(c.value)
            return (
              <label
                key={c.value}
                className={`flex cursor-pointer gap-3 rounded-[18px] border p-4 transition-colors ${on ? 'border-accent bg-[#f5faff]' : 'border-black/[0.06] hover:bg-[#fafafa]'}`}
              >
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => toggleCohort(c.value)}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent ${
                    on ? 'border-accent bg-accent text-white' : 'border-[#cfcfcf] bg-white'
                  }`}
                >
                  {on && <Check className="h-3.5 w-3.5" />}
                </span>
                <span className="flex flex-col gap-1">
                  <span className="text-[15px] font-medium text-ink">{c.label}</span>
                  <span className="text-[13px] leading-[19px] text-ink-muted">{c.note}</span>
                </span>
              </label>
            )
          })}
        </div>
        {none ? (
          <p
            id="cohort-hint"
            role="alert"
            className="mt-3 flex items-center gap-2 text-[14px] text-fail"
          >
            <CircleAlert aria-hidden="true" className="h-4 w-4" />
            Choose at least one customer type.
          </p>
        ) : (
          <p id="cohort-hint" className="mt-3 flex items-center gap-2 text-[13px] text-ink-muted">
            <Chip>Recommended</Chip>
            Both. Returning customers are the control that proves a fix didn&apos;t give everyone
            the discount.
          </p>
        )}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <label htmlFor="setup-market" className="flex flex-col gap-1.5">
          <span className="text-[15px] font-medium text-ink">Market</span>
          <select
            id="setup-market"
            value={setup.market}
            onChange={(e) => {
              const market = MARKETS.find((m) => m.code === e.target.value)
              onChange({ market: e.target.value, currency: market?.currency ?? setup.currency })
            }}
            className={INPUT}
          >
            {MARKETS.map((m) => (
              <option key={m.code} value={m.code}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor="setup-currency" className="flex flex-col gap-1.5">
          <span className="text-[15px] font-medium text-ink">Currency</span>
          <select
            id="setup-currency"
            value={setup.currency}
            onChange={(e) => onChange({ currency: e.target.value })}
            className={INPUT}
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      </div>

      <fieldset>
        <Legend>Schedule</Legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {SCHEDULES.map((s) => {
            const on = setup.schedule === s.value
            return (
              <label
                key={s.value}
                className={`flex cursor-pointer gap-3 rounded-[18px] border p-4 transition-colors ${on ? 'border-accent bg-[#f5faff]' : 'border-black/[0.06] hover:bg-[#fafafa]'}`}
              >
                <input
                  type="radio"
                  name="setup-schedule"
                  value={s.value}
                  checked={on}
                  onChange={() => onChange({ schedule: s.value })}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent ${
                    on ? 'border-accent' : 'border-[#cfcfcf]'
                  }`}
                >
                  {on && <span className="h-2.5 w-2.5 rounded-full bg-accent" />}
                </span>
                <span className="flex flex-col gap-1">
                  <span className="text-[15px] font-medium text-ink">{s.label}</span>
                  <span className="text-[13px] leading-[19px] text-ink-muted">{s.note}</span>
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>
    </div>
  )
}
