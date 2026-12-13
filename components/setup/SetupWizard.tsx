'use client'

import { ArrowLeft, ArrowRight, CircleCheck, Plug, Save, UserRound } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { OnboardingShell } from '@/components/onboarding/OnboardingShell'
import {
  buildRunRequest,
  checkTarget,
  offerSnapshot,
  type RunRequestData,
} from '@/lib/onboarding/runRequest'
import { getWorkspace, setSetup, useWorkspace, type Setup } from '@/lib/onboarding/workspace'

import { AudienceStep } from './AudienceStep'
import { OffersStep } from './OffersStep'
import { COHORTS, defaultSetup, STEPS, stepProblem } from './options'
import { ProductsStep } from './ProductsStep'
import { ReviewStep } from './ReviewStep'
import { CARD, Chip, NotePanel } from './ui'

const HEADLINES: { lead: string; rest: string }[] = [
  {
    lead: 'Which products should Parity check?',
    rest: 'Start with a few. Each one is quoted for a website shopper and for an AI agent.',
  },
  {
    lead: 'Which offers should every shopper get?',
    rest: 'Write them the way you would tell a customer.',
  },
  {
    lead: 'Who should Parity compare, and where?',
    rest: 'Pick the customer types, the market and how often to check.',
  },
  {
    lead: 'Ready for the first check?',
    rest: 'Here is everything Parity will check. Change any part before you start.',
  },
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

function SubSteps({ step }: { step: number }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-[12px] tracking-[0.08em] text-ink-muted uppercase">
          <span className="text-ink">
            {step + 1} of {STEPS.length}
          </span>{' '}
          · {STEPS[step]}
        </p>
        <span className="flex items-center gap-1.5 text-[12px] text-ink-muted">
          <Save aria-hidden="true" className="h-3.5 w-3.5" />
          Progress saved in this browser
        </span>
      </div>
      <ol aria-label="Setup screens" className="grid grid-cols-4 gap-2">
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
    </div>
  )
}

/** Setup: four screens, one decision each, saved to the workspace as the merchant goes. */
export function SetupWizard() {
  const hydrated = useHydrated()
  const ws = useWorkspace()
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [requested, setRequested] = useState<{ data: RunRequestData | null } | undefined>()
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
      <OnboardingShell step="setup" band="Setup" lead={HEADLINES[0].lead} rest={HEADLINES[0].rest}>
        <div className={`h-[320px] animate-pulse ${CARD}`} aria-busy="true" />
      </OnboardingShell>
    )
  }

  if (!ws.account) {
    return (
      <OnboardingShell
        step="setup"
        band="Setup"
        lead="Create your workspace first."
        rest="Setup is saved to it, so Parity needs one before choosing what to check."
      >
        <NotePanel
          icon={UserRound}
          title="No workspace in this browser yet"
          body="It takes a few seconds, and you can try it without an account."
        >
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
        band="Setup"
        lead="Connect a store first."
        rest="Parity needs something to check before you choose what to check."
      >
        <NotePanel
          icon={Plug}
          title="Nothing connected yet"
          body="Connect a store, a repository or a public URL. Each one says what it can read before you start."
        >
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
    setRequested({ data: buildRunRequest(getWorkspace()) })
    window.setTimeout(() => router.push('/dashboard'), CONFIRM_MS)
  }

  if (requested) {
    return (
      <OnboardingShell
        step="setup"
        band="Setup · Done"
        lead="Check requested."
        rest="Opening your dashboard, where its results appear."
      >
        <NotePanel
          icon={CircleCheck}
          title="Check requested"
          body={
            <div className="flex flex-col gap-3">
              <p>
                Parity will compare what a website shopper and an AI agent get as{' '}
                {COHORTS.filter((c) => draft.cohorts.includes(c.value))
                  .map((c) => c.label.toLowerCase())
                  .join(' and ')}{' '}
                on {storeName}, starting with {draft.products[0]?.name}. The live verifier
                isn&apos;t connected in this demo, so the request hasn&apos;t been sent yet.
              </p>
              {requested.data && (
                <p className="flex flex-wrap gap-2">
                  <Chip>{requested.data.store_ref}</Chip>
                  <Chip>{requested.data.variant}</Chip>
                  <Chip>{requested.data.snapshot}</Chip>
                </p>
              )}
            </div>
          }
        >
          <Link href="/dashboard" className="pill pill-sm pill-primary">
            Go to the dashboard
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </NotePanel>
      </OnboardingShell>
    )
  }

  const last = step === STEPS.length - 1

  return (
    <OnboardingShell
      step="setup"
      band={`Setup · ${STEPS[step]}`}
      lead={HEADLINES[step].lead}
      rest={HEADLINES[step].rest}
      demo
    >
      <div className="flex flex-col gap-6">
        <SubSteps step={step} />

        <div
          ref={region}
          tabIndex={-1}
          aria-label={`${STEPS[step]}, screen ${step + 1} of ${STEPS.length}`}
          role="group"
          className="scroll-mt-24 outline-none"
        >
          {step === 0 && (
            <ProductsStep
              products={draft.products}
              storeName={storeName}
              onChange={(products) => update({ products })}
            />
          )}
          {step === 1 && (
            <OffersStep offers={draft.offers} onChange={(offers) => update({ offers })} />
          )}
          {step === 2 && <AudienceStep setup={draft} onChange={update} />}
          {step === 3 && (
            <ReviewStep
              setup={draft}
              storeName={storeName}
              snapshot={draft.offers.length ? offerSnapshot(draft.offers) : undefined}
              onEdit={go}
            />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {step === 0 ? (
            <Link href="/connect" className="pill pill-sm pill-secondary">
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              Back
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => go(step - 1)}
              className="pill pill-sm pill-secondary"
            >
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              Back
            </button>
          )}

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
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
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
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </OnboardingShell>
  )
}
