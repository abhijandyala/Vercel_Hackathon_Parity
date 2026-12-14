'use client'

import { Check, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useEffectEvent, useRef, useState } from 'react'

import { OnboardingShell } from '@/components/onboarding/OnboardingShell'
import { platformById, type Platform } from '@/lib/onboarding/platforms'
import {
  removeConnection,
  upsertConnection,
  useWorkspace,
  type Connection,
  type PlatformId,
} from '@/lib/onboarding/workspace'

import { COPY, EXPIRY_DAYS, formatDate, normalizeAddress } from './platformCopy'
import { CheckList, NeverList, NoAccountNote, PlatformMark, useHydrated } from './parts'

type Stage = 'review' | 'handoff' | 'connecting' | 'done' | 'denied' | 'failed'
type View = Stage | 'manage'

/** Delay between checklist lines, and when the connection is saved after the last one. */
const STEP_MS = 800
const DONE_MS = 3 * STEP_MS + 500

/**
 * Every view is one full-width card split into columns on lg+ (stacked, with rules between, below
 * that). The first column always names the platform, so the eye starts in the same place.
 */
// Each state's card grows to fill the screen under the headline (no blank page bottom).
const card =
  'grid flex-1 rounded-[10px] border border-line bg-white p-6 shadow-[0_4px_14px_rgba(0,0,0,.05)] outline-none lg:min-h-[360px] lg:p-9'
const col =
  'flex min-w-0 flex-col border-line max-lg:border-t max-lg:py-6 max-lg:first:border-t-0 max-lg:first:pt-0 max-lg:last:pb-0 lg:border-l lg:px-8 lg:first:border-l-0 lg:first:pl-0 lg:last:pr-0'
const subhead = 'text-[16px] font-medium text-ink'
const linkButton =
  'text-[13px] text-ink-muted underline decoration-dotted underline-offset-2 hover:text-ink'

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  )
}

/** The page's one h1: a short lead and a gray rest, per view. */
function headline(p: Platform, view: View): { lead: string; rest: string } {
  const isPublic = p.kind === 'public'
  switch (view) {
    case 'review':
      return isPublic
        ? { lead: 'Add a public URL.', rest: 'Parity reads it like a shopper. No account needed.' }
        : { lead: `Connect ${p.name}.`, rest: 'Check what Parity reads, then continue.' }
    case 'handoff':
      return {
        lead: `Waiting for ${p.name}…`,
        rest: 'It would ask you to approve read-only access.',
      }
    case 'connecting':
      return {
        lead: isPublic ? 'Checking the page…' : `Connecting ${p.name}…`,
        rest: 'Checking access before reading anything.',
      }
    case 'done':
    case 'manage':
      return {
        lead: isPublic ? 'Public URL added.' : `${p.name} connected.`,
        rest: 'Read-only. Checks start after setup.',
      }
    case 'denied':
      return { lead: 'Connection cancelled.', rest: `${p.name} shared nothing with Parity.` }
    case 'failed':
      return {
        lead: `Couldn't connect ${p.name}.`,
        rest: 'Parity reports nothing about a store it can’t read.',
      }
  }
}

/** Phase 6: Parity's side of connecting one platform, as a small state machine. UI only today. */
export function ConnectFlow({ platformId }: { platformId: PlatformId }) {
  const p = platformById(platformId)!
  const copy = COPY[p.id]
  const ws = useWorkspace()
  const hydrated = useHydrated()
  const existing = ws.connections.find((c) => c.platform === p.id)

  const [stage, setStage] = useState<Stage>('review')
  const [address, setAddress] = useState('')
  const [error, setError] = useState<string>()
  const [name, setName] = useState('')
  const [progress, setProgress] = useState(0)
  const [reconnecting, setReconnecting] = useState(false)
  const focusTarget = useRef<HTMLElement>(null)
  const moved = useRef(false)

  const view: View =
    stage === 'review' && existing?.status === 'connected' && !reconnecting ? 'manage' : stage

  const go = (next: Stage) => {
    moved.current = true
    setStage(next)
  }

  /** Cancelled and failed tries are kept, unless they would hide a connection that still exists. */
  const record = (status: 'cancelled' | 'failed') => {
    if (!existing || existing.status === 'cancelled' || existing.status === 'failed') {
      upsertConnection({
        platform: p.id,
        status,
        displayName: name,
        reads: [],
        connectedAt: new Date().toISOString(),
        demo: true,
      })
    }
  }

  const finish = () => {
    const now = new Date()
    const connection: Connection = {
      platform: p.id,
      status: 'connected',
      displayName: name,
      reads: [...p.reads],
      connectedAt: now.toISOString(),
      ...(p.kind !== 'public' && {
        expiresAt: new Date(now.getTime() + EXPIRY_DAYS * 86_400_000).toISOString(),
      }),
      demo: true,
    }
    upsertConnection(connection)
    setProgress(3)
    setReconnecting(false)
    go('done')
  }
  const onConnected = useEffectEvent(finish)

  const approve = () => {
    if (prefersReducedMotion()) {
      finish()
      return
    }
    setProgress(0)
    go('connecting')
  }

  useEffect(() => {
    if (stage !== 'connecting') {
      return
    }
    const timers = [1, 2, 3].map((n) => setTimeout(() => setProgress(n), n * STEP_MS))
    timers.push(setTimeout(() => onConnected(), DONE_MS))

    return () => timers.forEach(clearTimeout)
  }, [stage])

  useEffect(() => {
    if (moved.current) {
      focusTarget.current?.focus()
    }
  }, [view])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const result = normalizeAddress(p.id, address)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setError(undefined)
    if (p.connectUrl) {
      window.location.assign(p.connectUrl)
      return
    }
    setName(result.value)
    if (p.kind === 'public') {
      approve()
    } else {
      go('handoff')
    }
  }

  const tryAgain = () => {
    setReconnecting(true)
    go('review')
  }

  const { lead, rest } = headline(p, view)

  return (
    <OnboardingShell step="connect" demo lead={lead} rest={rest}>
      {hydrated && !ws.account && <NoAccountNote />}

      {view === 'review' && (
        <section
          ref={focusTarget}
          tabIndex={-1}
          aria-label={`Connect ${p.name}`}
          className={`${card} lg:grid-cols-3`}
        >
          <div className={`${col} gap-5`}>
            <Identity p={p} />
            <div className="text-[16px] text-ink-soft">
              <h2 className={subhead}>Parity reads</h2>
              <CheckList items={p.reads} className="mt-2" />
            </div>
          </div>

          {/* Starts level with "Parity reads": the 48px mark plus the 20px gap above it. */}
          <div className={`${col} text-[16px] text-ink-soft lg:pt-[68px]`}>
            <div>
              <h2 className={subhead}>Parity never</h2>
              <NeverList items={copy.never} className="mt-2" />
            </div>
          </div>

          <form onSubmit={submit} noValidate className={`${col} gap-4`}>
            {existing?.status === 'expired' && (
              <p
                role="status"
                className="rounded-[6px] bg-blocked-soft px-3 py-2 text-[13px] text-blocked"
              >
                Access to {existing.displayName} expired. Reconnect to keep checking.
              </p>
            )}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="address" className={subhead}>
                {copy.field}
              </label>
              <input
                id="address"
                name="address"
                autoComplete="off"
                spellCheck={false}
                value={address}
                placeholder={copy.placeholder}
                onChange={(e) => setAddress(e.target.value)}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'address-error' : 'address-hint'}
                className="h-11 rounded-[6px] border border-line bg-white px-3 font-mono text-[14px] text-ink placeholder:text-ink-faint focus:border-accent aria-invalid:border-fail"
              />
              {error ? (
                <span id="address-error" className="text-[13px] text-fail">
                  {error}
                </span>
              ) : (
                <span id="address-hint" className="text-[13px] text-ink-muted">
                  {copy.hint}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" className="pill pill-primary">
                {p.kind === 'public' ? 'Check this URL' : 'Continue'}
              </button>
              <Link href="/connect" className="pill pill-secondary">
                Cancel
              </Link>
            </div>
          </form>
        </section>
      )}

      {view === 'handoff' && (
        <section
          ref={focusTarget}
          tabIndex={-1}
          aria-label={`${p.name} approval`}
          className={`${card} lg:grid-cols-3`}
        >
          <div className={`${col} justify-center`}>
            <Identity p={p} detail={name} />
          </div>
          <div className={`${col} justify-center`}>
            <p className="flex items-start gap-3 text-[14px] leading-[21px] text-ink-soft">
              <Loader2
                aria-hidden="true"
                className="mt-[3px] h-4 w-4 shrink-0 animate-spin text-accent motion-reduce:animate-none"
              />
              <span>
                Nothing opens {p.name} in this demo. Approve and Deny simulate its answer.
              </span>
            </p>
          </div>
          <div className={`${col} justify-center`}>
            <div className="flex flex-wrap items-center gap-3 lg:justify-end">
              <button type="button" onClick={approve} className="pill pill-primary">
                Approve
              </button>
              <button
                type="button"
                onClick={() => {
                  record('cancelled')
                  go('denied')
                }}
                className="pill pill-secondary"
              >
                Deny
              </button>
              <button
                type="button"
                onClick={() => {
                  record('failed')
                  go('failed')
                }}
                className={`${linkButton} max-lg:ml-auto`}
              >
                Simulate a failure
              </button>
            </div>
          </div>
        </section>
      )}

      {view === 'connecting' && (
        <section
          ref={focusTarget}
          tabIndex={-1}
          aria-label={`Connecting ${name}`}
          className={`${card} lg:grid-cols-3`}
        >
          <div className={`${col} justify-center`}>
            <Identity p={p} detail={name} />
          </div>
          <div className={`${col} justify-center lg:col-span-2`}>
            <Steps steps={copy.steps} done={progress} />
          </div>
        </section>
      )}

      {(view === 'done' || view === 'manage') && existing && (
        <section
          ref={focusTarget}
          tabIndex={-1}
          aria-label={`${p.name} connection`}
          className={`${card} lg:grid-cols-4`}
        >
          <div className={`${col} gap-3`}>
            <Identity p={p} detail={existing.displayName} />
            <span className="flex items-center gap-1 self-start rounded-full bg-pass-soft px-2.5 py-1 text-[12px] font-medium text-pass">
              <Check aria-hidden="true" className="h-3.5 w-3.5" />
              Connected
            </span>
          </div>

          <div className={`${col} lg:col-span-2`}>
            <dl className="grid gap-5 text-[14px] text-ink-soft sm:grid-cols-3">
              <div>
                <dt className={subhead}>Reads</dt>
                <dd className="mt-2">
                  <CheckList items={existing.reads} />
                </dd>
              </div>
              <div>
                <dt className={subhead}>Connected</dt>
                <dd className="mt-2">{formatDate(existing.connectedAt)}</dd>
              </div>
              <div>
                <dt className={subhead}>Expires</dt>
                <dd className="mt-2">
                  {existing.expiresAt
                    ? formatDate(existing.expiresAt)
                    : p.kind === 'public'
                      ? 'Never'
                      : 'Not set'}
                </dd>
              </div>
            </dl>
          </div>

          <div
            className={`${col} items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center lg:flex-col lg:items-end`}
          >
            <Link href="/setup" className="pill pill-primary">
              Continue to setup
            </Link>
            <Link href="/connect" className="pill pill-secondary">
              Connect another platform
            </Link>
            {view === 'manage' && (
              <span className="flex flex-wrap items-center gap-4 text-[13px] sm:max-lg:ml-auto lg:mt-auto lg:justify-end">
                <button type="button" onClick={tryAgain} className="text-accent hover:underline">
                  Reconnect
                </button>
                <button
                  type="button"
                  onClick={() => {
                    removeConnection(p.id)
                    tryAgain()
                  }}
                  className="text-fail hover:underline"
                >
                  Disconnect
                </button>
                {p.kind !== 'public' && (
                  <button
                    type="button"
                    onClick={() => upsertConnection({ ...existing, status: 'expired' })}
                    className={linkButton}
                  >
                    Simulate expiry
                  </button>
                )}
              </span>
            )}
          </div>
        </section>
      )}

      {(view === 'denied' || view === 'failed') && (
        <section
          ref={focusTarget}
          tabIndex={-1}
          aria-label={view === 'denied' ? 'Connection cancelled' : 'Connection failed'}
          className={`${card} lg:grid-cols-2`}
        >
          <div className={`${col} justify-center`}>
            <Identity p={p} detail={name || undefined} />
          </div>
          <div className={`${col} justify-center`}>
            <div className="flex flex-wrap items-center gap-3 lg:justify-end">
              <button type="button" onClick={tryAgain} className="pill pill-primary">
                Try again
              </button>
              <Link href="/connect" className="pill pill-secondary">
                Back to platforms
              </Link>
            </div>
          </div>
        </section>
      )}
    </OnboardingShell>
  )
}

/** Logo, platform name and, once typed, the address in mono: the first column of every view. */
function Identity({ p, detail }: { p: Platform; detail?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <PlatformMark id={p.id} />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[17px] font-medium tracking-[-0.02em] text-ink">{p.name}</span>
        {detail && (
          <span className="truncate font-mono text-[13px] text-ink-soft" title={detail}>
            {detail}
          </span>
        )}
      </div>
    </div>
  )
}

/** The connecting checklist: done lines get a check, the next one a spinner. A row on lg+. */
function Steps({ steps, done }: { steps: readonly string[]; done: number }) {
  return (
    <ol
      aria-label="Connection progress"
      className="flex flex-col gap-3 text-[15px] lg:flex-row lg:flex-wrap lg:gap-x-10"
    >
      {steps.map((s, i) => {
        const ok = i < done
        const active = i === done
        return (
          <li key={s} className={`flex items-center gap-3 ${ok ? 'text-ink' : 'text-ink-muted'}`}>
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full ${
                ok ? 'bg-pass text-white' : 'border border-line bg-white'
              }`}
            >
              {ok ? (
                <Check aria-hidden="true" className="h-3.5 w-3.5" />
              ) : active ? (
                <Loader2
                  aria-hidden="true"
                  className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
                />
              ) : null}
            </span>
            {s}
            <span className="sr-only">
              {ok ? '(done)' : active ? '(in progress)' : '(waiting)'}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
