'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { OnboardingShell } from '@/components/onboarding/OnboardingShell'
import { checkTarget } from '@/lib/onboarding/runRequest'
import { setSetup, useWorkspace, type Setup } from '@/lib/onboarding/workspace'

import { AudienceStep } from './AudienceStep'
import { OffersStep } from './OffersStep'
import { defaultSetup, STEPS, stepProblem } from './options'
import { ProductsStep } from './ProductsStep'
import { ReviewStep } from './ReviewStep'
import { SummaryCard } from './SummaryCard'
import { CARD, NotePanel } from './ui'

const HEADLINES: { lead: string; rest: string }[] = [
  { lead: 'Pick products to check.', rest: 'Each is quoted for a shopper and an agent.' },
  { lead: 'Set the offers shoppers should get.', rest: 'Every check is measured against these.' },
  { lead: 'Choose who to compare.', rest: 'Customer types, market and schedule.' },
  { lead: 'Ready for the first check?', rest: 'Review, then start.' },
]

/** Redirect after this long, so the confirmation can be read. */
const CONFIRM_MS = 1400

const noSubscribe = () => () => {}

/** False during server render and hydration, true after: the workspace is only real then. */
function useHydrated() {
  return useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  )
}

/** One slim progress line for the four setup screens. */
function Progress({ step }: { step: number }) {
  return (
    <div className="flex items-center gap-3">
      <ol aria-label="Setup screens" className="grid flex-1 grid-cols-4 gap-1.5">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === step ? 'step' : undefined}>
            <span
              aria-hidden="true"
              className={`block h-1 rounded-full ${i <= step ? 'bg-accent' : 'bg-[#e1e1e1]'}`}
            />
            <span className="sr-only">
              {label}
              {i < step ? ' (done)' : ''}
            </span>
          </li>
        ))}
      </ol>
      <p className="shrink-0 text-[13px] text-ink-muted">
        Step {step + 1} of {STEPS.length}
      </p>
    </div>
  )
}

/** Setup: four screens, one decision each, saved to the workspace as the merchant goes. */
export function SetupWizard() {
  const hydrated = useHydrated()
  const ws = useWorkspace()
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [requested, setRequested] = useState(false)
  const region = useRef<HTMLDivElement>(null)
  const firstRender = useRef(true)

  // Move focus to the new screen so keyboard and screen-reader users land at its top.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    region.current?.focus()
  }, [step])

  const target = checkTarget(ws.connections)

  if (!hydrated) {
    return (
      <OnboardingShell step="setup" lead={HEADLINES[0].lead} rest={HEADLINES[0].rest}>
        <div className="flex gap-6" aria-busy="true">
          <div className={`h-[320px] flex-1 animate-pulse ${CARD}`} />
          <div className={`hidden h-[320px] w-[340px] shrink-0 animate-pulse lg:block ${CARD}`} />
        </div>
      </OnboardingShell>
    )
  }

  if (!ws.account) {
    return (
      <OnboardingShell step="setup" lead="Create a workspace first." rest="Setup is saved to it.">
        <NotePanel body="It takes a few seconds.">
          <Link href="/signup" className="pill pill-sm pill-primary">
            Create a workspace
          </Link>
        </NotePanel>
      </OnboardingShell>
    )
  }

  if (!target) {
    return (
      <OnboardingShell
        step="setup"
        lead="Connect a store first."
        rest="Parity needs something to check."
      >
        <NotePanel body="Connect a store, a repository or a public URL.">
          <Link href="/connect" className="pill pill-sm pill-primary">
            Connect a store
          </Link>
        </NotePanel>
      </OnboardingShell>
    )
  }

  const draft: Setup = ws.setup ?? defaultSetup()
  const storeName = target.displayName
  const update = (patch: Partial<Setup>) => setSetup({ ...draft, ...patch })
  const problem = stepProblem(step, draft)
  const allReady = [0, 1, 2].every((s) => !stepProblem(s, draft))

  function go(to: number) {
    // Save the screen as it stands, defaults included, so a reload resumes here.
    setSetup(draft)
    setStep(to)
  }

  function start() {
    setSetup({ ...draft, startedAt: new Date().toISOString() })
    setRequested(true)
    window.setTimeout(() => router.push('/dashboard'), CONFIRM_MS)
  }

  if (requested) {
    return (
      <OnboardingShell step="setup" lead="Check requested." rest="Opening your dashboard.">
        <div className="mx-auto w-full max-w-[520px]">
          <NotePanel body="The verifier isn't connected in this demo, so nothing was sent.">
            <Link href="/dashboard" className="pill pill-sm pill-primary">
              Go to the dashboard
            </Link>
          </NotePanel>
        </div>
      </OnboardingShell>
    )
  }

  const last = step === STEPS.length - 1

  return (
    <OnboardingShell step="setup" lead={HEADLINES[step].lead} rest={HEADLINES[step].rest} demo>
      <div className="flex flex-1 flex-col gap-6 lg:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <Progress step={step} />

          <div
            ref={region}
            tabIndex={-1}
            aria-label={`${STEPS[step]}, screen ${step + 1} of ${STEPS.length}`}
            role="group"
            className="flex flex-1 scroll-mt-24 flex-col outline-none [&>*]:flex-1"
          >
            {step === 0 && (
              <ProductsStep
                products={draft.products}
                onChange={(products) => update({ products })}
              />
            )}
            {step === 1 && (
              <OffersStep offers={draft.offers} onChange={(offers) => update({ offers })} />
            )}
            {step === 2 && <AudienceStep setup={draft} onChange={update} />}
            {step === 3 && <ReviewStep setup={draft} storeName={storeName} onEdit={go} />}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-5">
              {step === 0 ? (
                <Link href="/connect" className="pill pill-sm pill-secondary">
                  Back
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => go(step - 1)}
                  className="pill pill-sm pill-secondary"
                >
                  Back
                </button>
              )}
              <Link
                href="/dashboard"
                className="link-dotted text-[14px] font-medium text-ink-soft hover:text-ink"
              >
                Skip for now
              </Link>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3">
              {/* Screen 3 shows its own message beside the customer types. */}
              {problem && step !== 2 && (
                <p id="setup-problem" className="text-[14px] text-ink-muted">
                  {problem}
                </p>
              )}
              {last ? (
                <button
                  type="button"
                  onClick={start}
                  disabled={!allReady}
                  className="pill pill-primary disabled:pointer-events-none disabled:opacity-50"
                >
                  Start first check
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => go(step + 1)}
                  disabled={Boolean(problem)}
                  aria-describedby={
                    problem ? (step === 2 ? 'cohort-hint' : 'setup-problem') : undefined
                  }
                  className="pill pill-sm pill-primary disabled:pointer-events-none disabled:opacity-50"
                >
                  Next
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Review is the summary itself, so the aside is only beside screens 1 to 3. */}
        {!last && (
          <aside className="hidden w-[340px] shrink-0 self-start lg:sticky lg:top-[90px] lg:block">
            <SummaryCard setup={draft} storeName={storeName} />
          </aside>
        )}
      </div>
    </OnboardingShell>
  )
}
