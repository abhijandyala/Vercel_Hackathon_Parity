'use client'

import { Check, FlaskConical, ShieldCheck, Wrench, X, type LucideIcon } from 'lucide-react'
import { useState } from 'react'

import { LUMA_01_EVENTS } from '@/fixtures/luma-01'
import { formatCents } from '@/lib/design/status'

import { Avatar, type PersonKey } from './Avatar'
import { useInView } from './useInView'

type Line = { line_cents: number; discount_cents: number; shipping_cents: number }
type Cohort = { browser: Line; agent_tool: Line }
type Check = {
  target_revision: string
  status: string
  reason: string
  control_status: string
  expected: { new: Line; returning: Line }
  observed: { new: Cohort; returning: Cohort }
}

/** The three checks in the shared sample: B1 baseline, then the retests of P0 and P1. Values are read, never computed. */
const CHECKS: { label: string; summary: string; icon: LucideIcon; data: Check }[] = (
  [
    [
      'sample-event-02',
      'Before any fix',
      'The AI agent is quoted $8 more than the website for a new customer.',
      FlaskConical,
    ],
    [
      'sample-event-06',
      'First fix (P0)',
      'The agent price is fixed, but the returning customer now gets the deal too.',
      Wrench,
    ],
    [
      'sample-event-09',
      'Second fix (P1)',
      'Both paths match for the new customer, and the returning customer is unchanged.',
      ShieldCheck,
    ],
  ] as const
).map(([id, label, summary, icon]) => ({
  label,
  summary,
  icon,
  data: LUMA_01_EVENTS.find((e) => e.event_id === id)!.data as Check,
}))

const GROUPS: { cohort: 'new' | 'returning'; person: PersonKey; title: string; note: string }[] = [
  { cohort: 'new', person: 'maya', title: 'Maya, new customer', note: 'Should get 20% off' },
  {
    cohort: 'returning',
    person: 'daniel',
    title: 'Daniel, returning',
    note: 'Should pay full price',
  },
]

const TAB_MS = 7000
const MAX = 4000 // $40 axis
const TICKS = [0, 1000, 2000, 3000, 4000]
const CHART_H = 190

const BAR = {
  browser: 'linear-gradient(180deg,#8db4f5,#5b8fe8)',
  agent: 'linear-gradient(180deg,#c3aef0,#9a7fe0)',
  wrong: 'linear-gradient(180deg,#f4a493,#e4705a)',
}

function Bar({
  cents,
  wrong,
  kind,
  delay,
  show,
}: {
  cents: number
  wrong: boolean
  kind: 'browser' | 'agent'
  delay: number
  show: boolean
}) {
  return (
    <div className="flex w-[56px] flex-col items-center justify-end" style={{ height: CHART_H }}>
      <span
        className="flex w-full origin-bottom justify-center rounded-t-[4px] pt-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,.5),inset_0_-12px_18px_rgba(0,0,0,.06),0_8px_18px_rgba(40,60,120,.2)]"
        style={{
          height: (cents / MAX) * (CHART_H - 22),
          background: wrong ? BAR.wrong : BAR[kind],
          animation: show ? `bar-grow 0.5s cubic-bezier(.2,.7,.2,1) ${delay}s both` : undefined,
        }}
      >
        <span className="font-mono text-[11px] font-semibold text-white [text-shadow:0_1px_1px_rgba(0,0,0,.2)]">
          {formatCents(cents)}
        </span>
      </span>
    </div>
  )
}

/** The reference's "see" dashboard with prices instead of spend: gray 7 s tab progress, bars that grow on entry. */
export function EvidenceChart() {
  const [active, setActive] = useState(0)
  const [auto, setAuto] = useState(true)
  const [ref, inView] = useInView<HTMLDivElement>(0.3)
  const current = CHECKS[active]!
  const check = current.data
  const pass = check.status === 'pass'
  const controlOk = check.control_status === 'pass'
  const agentOk = check.observed.new.agent_tool.line_cents === check.expected.new.line_cents

  return (
    <div
      ref={ref}
      className="border border-[#e1e1e1] bg-white shadow-[0_20px_50px_rgba(0,0,0,.06)]"
    >
      <div
        role="tablist"
        aria-label="Checks in case LUMA-01"
        className="grid grid-cols-3 border-b border-[#e1e1e1]"
      >
        {CHECKS.map((c, i) => {
          const on = i === active
          const Icon = c.icon

          return (
            <button
              key={c.label}
              role="tab"
              aria-selected={on}
              onClick={() => {
                setActive(i)
                setAuto(false)
              }}
              className={`relative flex h-[62px] items-center gap-3 px-3 text-left text-[15px] sm:px-[18px] ${
                i > 0 ? 'border-l border-[#e1e1e1]' : ''
              } ${on ? 'bg-white text-ink' : 'bg-[#f7f7f7] text-[#888]'}`}
            >
              <span
                className={`hidden h-[26px] w-[26px] items-center justify-center rounded-[4px] border sm:flex ${
                  on
                    ? 'border-[#d5d5d5] bg-[#f3f3f3] text-[#444]'
                    : 'border-[#e3e3e3] bg-[#efefef] text-[#aaa]'
                }`}
              >
                <Icon aria-hidden="true" className="h-3.5 w-3.5" />
              </span>
              {c.label}
              {on && (
                <span
                  key={`${active}-${auto}`}
                  className="absolute bottom-[-1px] left-0 h-0.5 bg-[#595959]"
                  style={{
                    width: auto ? undefined : '100%',
                    animation: auto ? `progress ${TAB_MS}ms linear both` : undefined,
                    animationPlayState: inView ? 'running' : 'paused',
                  }}
                  onAnimationEnd={() => auto && setActive((active + 1) % CHECKS.length)}
                />
              )}
            </button>
          )
        })}
      </div>

      <div className="bg-dots-soft relative bg-[#f5f5f5] p-4 sm:px-[30px] sm:pt-[33px] sm:pb-[24px]">
        <div className="relative">
          {/* Two sheets peeking out underneath give the card physical depth. */}
          <div
            aria-hidden="true"
            className="absolute inset-x-6 -bottom-4 hidden h-10 rounded-[6px] border border-[#e6e6e6] bg-white/70 shadow-[0_6px_14px_rgba(0,0,0,.04)] sm:block"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-3 -bottom-2 hidden h-10 rounded-[6px] border border-[#e6e6e6] bg-white shadow-[0_6px_14px_rgba(0,0,0,.05)] sm:block"
          />
          <div
            key={active}
            className="relative rounded-[6px] border border-[#e3e3e3] bg-white shadow-[0_1px_2px_rgba(0,0,0,.04),0_14px_34px_rgba(0,0,0,.08)]"
          >
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#ececec] px-5 py-3.5">
              <div>
                <p className="text-[14px] font-medium text-ink">Price each customer was given</p>
                <p className="text-[12px] text-ink-muted">
                  Luma Daily Moisturizer, 100 ml · case LUMA-01
                </p>
              </div>
              <span
                className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium"
                style={{
                  color: pass ? '#147334' : '#b42318',
                  borderColor: pass ? '#bfe0c7' : '#f5c1c0',
                  backgroundColor: pass ? '#eef8f0' : '#fdf1f0',
                }}
              >
                {pass ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                {pass ? 'Pass' : 'Fail'} on {check.target_revision}
              </span>
            </div>

            <div className="grid lg:grid-cols-[1fr_360px] lg:divide-x lg:divide-[#ececec]">
              {/* Chart */}
              <div className="px-5 pt-5 pb-4">
                <div className="flex gap-3">
                  <div
                    className="relative w-9 shrink-0 text-right font-mono text-[10px] text-[#aaa]"
                    style={{ height: CHART_H }}
                  >
                    {TICKS.map((t) => (
                      <span
                        key={t}
                        className="absolute right-0 -translate-y-1/2"
                        style={{ bottom: (t / MAX) * (CHART_H - 22) }}
                      >
                        ${t / 100}
                      </span>
                    ))}
                  </div>
                  <div className="relative flex-1" style={{ height: CHART_H }}>
                    {TICKS.map((t) => (
                      <span
                        key={t}
                        aria-hidden="true"
                        className={`absolute inset-x-0 border-t ${t === 0 ? 'border-[#d6d6d6]' : 'border-dashed border-[#ececec]'}`}
                        style={{ bottom: (t / MAX) * (CHART_H - 22) }}
                      />
                    ))}
                    <div className="relative grid h-full grid-cols-2" aria-hidden="true">
                      {GROUPS.map((g, gi) => {
                        const expected = check.expected[g.cohort].line_cents
                        const browser = check.observed[g.cohort].browser.line_cents
                        const agent = check.observed[g.cohort].agent_tool.line_cents

                        return (
                          <div
                            key={g.cohort}
                            className="relative flex items-end justify-center gap-3"
                          >
                            {/* What this customer should pay */}
                            <span
                              className="absolute right-[10%] left-[4%] z-10 border-t-2 border-dashed border-[#1f2937]/60"
                              style={{ bottom: (expected / MAX) * (CHART_H - 22) }}
                            >
                              <span className="absolute -top-[20px] left-0 rounded-[3px] bg-[#1f2937] px-1.5 py-[1px] text-[9.5px] font-medium whitespace-nowrap text-white shadow-[0_2px_6px_rgba(0,0,0,.2)]">
                                should be {formatCents(expected)}
                              </span>
                            </span>
                            <Bar
                              cents={browser}
                              wrong={browser !== expected}
                              kind="browser"
                              delay={gi * 0.1}
                              show={inView}
                            />
                            <Bar
                              cents={agent}
                              wrong={agent !== expected}
                              kind="agent"
                              delay={gi * 0.1 + 0.05}
                              show={inView}
                            />
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
                <div className="mt-3 ml-12 grid grid-cols-2">
                  {GROUPS.map((g) => (
                    <div key={g.cohort} className="flex flex-col items-center text-center">
                      <span className="flex items-center gap-1.5 text-[12.5px] font-medium text-ink">
                        <Avatar person={g.person} size={20} />
                        {g.title}
                      </span>
                      <span className="mt-0.5 text-[11px] text-ink-muted">{g.note}</span>
                    </div>
                  ))}
                </div>
                <ul className="mt-4 ml-12 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-ink-muted">
                  <li className="flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-[2px]"
                      style={{ background: BAR.browser }}
                    />{' '}
                    Website
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: BAR.agent }} />{' '}
                    AI agent
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: BAR.wrong }} />{' '}
                    Wrong price
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="w-3 border-t-2 border-dashed border-[#1f2937]/60" /> Correct
                    price
                  </li>
                </ul>
              </div>

              {/* What the verifier found */}
              <div className="flex flex-col gap-3 border-t border-[#ececec] px-5 py-5 lg:border-t-0">
                <p className="text-[12px] text-ink-muted">What the verifier found</p>
                <p className="text-[15px] leading-[21px] font-medium text-ink">{current.summary}</p>
                {(
                  [
                    [
                      'New customer, AI agent',
                      agentOk,
                      agentOk ? 'Gets the 20% discount' : 'Discount missing',
                    ],
                    [
                      'Returning customer',
                      controlOk,
                      controlOk ? 'Pays full price, as intended' : 'Wrongly got the discount',
                    ],
                    [
                      'Ready for release review',
                      pass,
                      pass ? 'Sarah can approve P1' : 'Approval stays off',
                    ],
                  ] as const
                ).map(([label, ok, detail], i) => (
                  <div
                    key={label}
                    className="flex items-center gap-3 rounded-[6px] border border-[#ececec] bg-[linear-gradient(180deg,#fff,#fafafa)] px-3 py-2.5 shadow-[0_2px_6px_rgba(0,0,0,.04)]"
                    style={{
                      animation: `fade-up 0.3s ease-out ${0.1 + i * 0.07}s both`,
                      ['--rise' as string]: '6px',
                    }}
                  >
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white"
                      style={{ backgroundColor: ok ? '#13983e' : '#d61f20' }}
                    >
                      {ok ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                    </span>
                    <span className="flex flex-col">
                      <span className="text-[13px] font-medium text-ink">{label}</span>
                      <span className="text-[12px] text-ink-muted">{detail}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        <p className="relative mt-8 text-[11px] text-ink-muted">
          Sample data from case LUMA-01, shown exactly as the verifier reported it.
        </p>
      </div>
    </div>
  )
}
