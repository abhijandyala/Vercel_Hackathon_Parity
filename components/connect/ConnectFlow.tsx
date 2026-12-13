'use client'

import { ArrowRight, Check, CircleAlert, CircleX, Loader2 } from 'lucide-react'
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
import { CheckList, DemoChip, NoAccountNote, PlatformMark, useHydrated } from './parts'

type Stage = 'review' | 'handoff' | 'connecting' | 'done' | 'denied' | 'failed'
type View = Stage | 'manage'

/** Delay between checklist lines, and when the connection is saved after the last one. */
const STEP_MS = 800
const DONE_MS = 3 * STEP_MS + 500

const card = 'rounded-[24px] border border-line bg-white p-6 shadow-[0_4px_14px_rgba(0,0,0,.05)]'
const label = 'font-mono text-[11px] tracking-[0.08em] text-ink-muted uppercase'

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  )
}

function headline(p: Platform, view: View, name: string): { lead: string; rest: string } {
  const isPublic = p.kind === 'public'
  switch (view) {
    case 'review':
      return isPublic
        ? {
            lead: 'Add a public URL.',
            rest: 'Parity reads public product pages only. No account, nothing to approve.',
          }
        : {
            lead: `Connect ${p.name} to Parity.`,
            rest: 'See exactly what Parity would read, then approve read-only access.',
          }
    case 'handoff':
      return {
        lead: `Waiting for ${p.name} approval…`,
        rest: 'In this demo, Parity simulates that step.',
      }
    case 'connecting':
      return {
        lead: `Connecting ${isPublic ? name : p.name}…`,
        rest: 'Checking access before Parity reads anything.',
      }
    case 'done':
    case 'manage':
      return {
        lead: isPublic ? 'Public URL added.' : `${p.name} is connected.`,
        rest: 'Read-only. Parity can start checking once setup is done.',
      }
    case 'denied':
      return {
        lead: 'Connection cancelled.',
        rest: 'Nothing was shared with Parity. You can try again any time.',
      }
    case 'failed':
      return {
        lead: `Couldn't connect ${p.name}.`,
        rest: 'Parity reports nothing about a store it couldn’t read.',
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
  const heading = useRef<HTMLHeadingElement>(null)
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
      heading.current?.focus()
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

  const { lead, rest } = headline(p, view, name)

  return (
    <OnboardingShell step="connect" demo band={`Connect · ${p.name}`} lead={lead} rest={rest}>
      {hydrated && !ws.account && <NoAccountNote />}

      {view === 'review' && (
        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <section aria-labelledby="asks" className={card}>
            <div className="flex items-center gap-3">
              <PlatformMark id={p.id} />
              <h2
                id="asks"
                ref={heading}
                tabIndex={-1}
                className="text-[20px] font-medium tracking-[-0.02em] outline-none"
              >
                What Parity asks for
              </h2>
            </div>
            <dl className="mt-5 grid gap-4 text-[14px] text-ink-soft">
              <div>
                <dt className={label}>Reads</dt>
                <dd className="mt-1.5">
                  <CheckList items={p.reads} />
                </dd>
              </div>
              <div>
                <dt className={label}>Writes</dt>
                <dd className="mt-1.5">None</dd>
              </div>
              <div>
                <dt className={label}>Parity never</dt>
                <dd className="mt-1.5">
                  <ul className="flex flex-col gap-1.5">
                    {copy.never.map((n) => (
                      <li key={n} className="flex items-start gap-2">
                        <CircleX
                          aria-hidden="true"
                          className="mt-[3px] h-3.5 w-3.5 shrink-0 text-ink-muted"
                        />
                        {n}
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
              <div>
                <dt className={label}>Limits</dt>
                <dd className="mt-1.5">{p.limits.join('. ')}.</dd>
              </div>
              <div>
                <dt className={label}>Expires</dt>
                <dd className="mt-1.5">
                  {p.kind === 'public'
                    ? 'Nothing to expire: no account is connected.'
                    : `After ${EXPIRY_DAYS} days, or as soon as you disconnect.`}
                </dd>
              </div>
            </dl>
          </section>

          <form onSubmit={submit} noValidate className={`${card} flex flex-col gap-4`}>
            {existing?.status === 'expired' && (
              <p
                role="status"
                className="rounded-[14px] bg-blocked-soft px-3 py-2 text-[13px] text-blocked"
              >
                Access to {existing.displayName} expired, so Parity stopped reading. Reconnect to
                keep checking.
              </p>
            )}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="address" className="text-[14px] font-medium text-ink">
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
                className="h-11 rounded-[14px] border border-line bg-white px-3 font-mono text-[14px] text-ink placeholder:text-ink-faint focus:border-accent aria-invalid:border-fail"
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
            <p className="text-[13px] leading-[19px] text-ink-muted">
              Parity never asks for a password, token or API key.{' '}
              {p.kind === 'public'
                ? 'It reads the page the way a shopper would.'
                : `You'd approve read-only access on ${p.name}. In this demo, Parity simulates that step.`}
            </p>
            <div className="mt-auto flex flex-wrap items-center gap-3 pt-2">
              <button type="submit" className="pill pill-primary">
                {p.kind === 'public' ? 'Check this URL' : `Continue to ${p.name}`}
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </button>
              <Link href="/connect" className="pill pill-secondary">
                Cancel
              </Link>
            </div>
          </form>
        </div>
      )}

      {view === 'handoff' && (
        <section aria-labelledby="handoff" className={`${card} flex max-w-[620px] flex-col gap-5`}>
          <div className="flex items-center justify-between gap-3">
            <span className={label}>Simulation · Parity screen</span>
            <DemoChip />
          </div>
          <h2
            id="handoff"
            ref={heading}
            tabIndex={-1}
            className="flex items-center gap-3 text-[20px] font-medium tracking-[-0.02em] outline-none"
          >
            <Loader2
              aria-hidden="true"
              className="h-5 w-5 animate-spin text-accent motion-reduce:animate-none"
            />
            Waiting for {p.name} approval…
          </h2>
          <p className="text-[14px] leading-[21px] text-ink-soft">
            In a real connection, {p.name} would open in a new tab so you could approve read-only
            access to <span className="font-mono text-ink">{name}</span>, then send you back here.
            Nothing opens in this demo: choose what {p.name} would answer.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={approve} className="pill pill-primary">
              <Check aria-hidden="true" className="h-4 w-4" />
              Approve (demo)
            </button>
            <button
              type="button"
              onClick={() => {
                record('cancelled')
                go('denied')
              }}
              className="pill pill-secondary"
            >
              Deny (demo)
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              record('failed')
              go('failed')
            }}
            className="self-start text-[12px] text-ink-muted underline decoration-dotted underline-offset-2 hover:text-ink"
          >
            Simulate a failed connection
          </button>
        </section>
      )}

      {view === 'connecting' && (
        <section
          aria-labelledby="connecting"
          className={`${card} flex max-w-[620px] flex-col gap-5`}
        >
          <h2
            id="connecting"
            ref={heading}
            tabIndex={-1}
            className="text-[20px] font-medium tracking-[-0.02em] outline-none"
          >
            Connecting <span className="font-mono text-[17px]">{name}</span>
          </h2>
          <Steps steps={copy.steps} done={progress} />
        </section>
      )}

      {(view === 'done' || view === 'manage') && (
        <Summary
          platform={p}
          connection={existing}
          headingRef={heading}
          manage={view === 'manage'}
          onDisconnect={() => {
            removeConnection(p.id)
            tryAgain()
          }}
          onReconnect={tryAgain}
        />
      )}

      {(view === 'denied' || view === 'failed') && (
        <section aria-labelledby="problem" className={`${card} flex max-w-[620px] flex-col gap-4`}>
          <h2
            id="problem"
            ref={heading}
            tabIndex={-1}
            className="flex items-center gap-3 text-[20px] font-medium tracking-[-0.02em] outline-none"
          >
            {view === 'denied' ? (
              <CircleX aria-hidden="true" className="h-5 w-5 text-ink-muted" />
            ) : (
              <CircleAlert aria-hidden="true" className="h-5 w-5 text-fail" />
            )}
            {view === 'denied' ? 'You cancelled the connection' : 'The connection failed'}
          </h2>
          <p className="text-[14px] leading-[21px] text-ink-soft">
            {view === 'denied'
              ? `${p.name} shared nothing with Parity, and Parity kept nothing.`
              : `Parity couldn't confirm read access to ${name || p.name}, so it reports nothing about this store: no partial results and no guesses.`}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={tryAgain} className="pill pill-primary">
              Try again
            </button>
            <Link href="/connect" className="pill pill-secondary">
              Back to platforms
            </Link>
          </div>
        </section>
      )}
    </OnboardingShell>
  )
}

/** The connecting checklist: done lines get a check, the next one a spinner. */
function Steps({ steps, done }: { steps: readonly string[]; done: number }) {
  return (
    <ol aria-label="Connection progress" className="flex flex-col gap-3 text-[15px]">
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

function Summary({
  platform: p,
  connection,
  headingRef,
  manage,
  onDisconnect,
  onReconnect,
}: {
  platform: Platform
  connection?: Connection
  headingRef: React.RefObject<HTMLHeadingElement | null>
  manage: boolean
  onDisconnect: () => void
  onReconnect: () => void
}) {
  if (!connection) {
    return null
  }

  return (
    <section aria-labelledby="summary" className={`${card} flex flex-col gap-6`}>
      <div className="flex flex-wrap items-center gap-3">
        <PlatformMark id={p.id} />
        <div className="flex min-w-0 flex-col">
          <h2
            id="summary"
            ref={headingRef}
            tabIndex={-1}
            className="truncate font-mono text-[17px] text-ink outline-none"
          >
            {connection.displayName}
          </h2>
          <span className="text-[13px] text-ink-muted">{p.name}</span>
        </div>
        <span className="ml-auto flex items-center gap-1 rounded-full bg-pass-soft px-2.5 py-1 text-[12px] font-medium text-pass">
          <Check aria-hidden="true" className="h-3.5 w-3.5" />
          Connected
        </span>
      </div>

      <dl className="grid gap-5 text-[14px] text-ink-soft sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt className={label}>Reads</dt>
          <dd className="mt-1.5">
            <CheckList items={connection.reads} />
          </dd>
        </div>
        <div>
          <dt className={label}>Writes</dt>
          <dd className="mt-1.5">None</dd>
        </div>
        <div>
          <dt className={label}>Connected</dt>
          <dd className="mt-1.5">{formatDate(connection.connectedAt)}</dd>
        </div>
        <div>
          <dt className={label}>Expires</dt>
          <dd className="mt-1.5">
            {connection.expiresAt
              ? formatDate(connection.expiresAt)
              : p.kind === 'public'
                ? 'Never: public pages only'
                : 'Not set'}
          </dd>
        </div>
      </dl>

      <div className="border-t border-line pt-5">
        <Steps steps={COPY[p.id].steps} done={3} />
      </div>

      <p className="rounded-[14px] border border-dashed border-line bg-[#fafafa] px-4 py-3 text-[13px] leading-[19px] text-ink-muted">
        Demo connection: Parity read nothing from {p.name}. Live checks stay off until a real
        connection exists.
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <Link href="/connect" className="pill pill-secondary">
          Connect another platform
        </Link>
        <Link href="/setup" className="pill pill-primary">
          Continue to setup
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
        {manage && (
          <span className="ml-auto flex items-center gap-4 text-[13px]">
            <button type="button" onClick={onReconnect} className="text-accent hover:underline">
              Reconnect
            </button>
            <button type="button" onClick={onDisconnect} className="text-fail hover:underline">
              Disconnect
            </button>
          </span>
        )}
      </div>
    </section>
  )
}
