import { CircleSlash, Inbox, type LucideIcon } from 'lucide-react'
import Link from 'next/link'

function Panel({
  icon: Icon,
  title,
  body,
  tone = 'idle',
  children,
}: {
  icon: LucideIcon
  title: string
  body: React.ReactNode
  tone?: 'idle' | 'blocked'
  children?: React.ReactNode
}) {
  return (
    <section
      role={tone === 'blocked' ? 'alert' : undefined}
      className="bg-dots-soft flex flex-col items-start gap-4 rounded-[24px] border border-black/[0.06] bg-white p-8 shadow-[0_1px_2px_rgba(0,0,0,.03),0_18px_44px_rgba(0,0,0,.07)]"
    >
      <span
        className={`flex h-10 w-10 items-center justify-center rounded-full ${tone === 'blocked' ? 'bg-blocked-soft text-blocked' : 'bg-[#eef5fc] text-accent'}`}
      >
        <Icon aria-hidden="true" className="h-5 w-5" />
      </span>
      <div className="flex max-w-[560px] flex-col gap-1.5">
        <h2 className="text-[20px] font-medium tracking-[-0.015em] text-ink">{title}</h2>
        <p className="text-[15px] leading-[22px] text-ink-muted">{body}</p>
      </div>
      {children && <div className="flex flex-wrap gap-3">{children}</div>}
    </section>
  )
}

/** Nothing connected and nothing run yet. */
export function EmptyState() {
  return (
    <Panel
      icon={Inbox}
      title="No store checked yet"
      body="Connect your store to run its first check. Each way in says what it can check before you start."
    >
      <Link href="/connect" className="pill pill-sm pill-primary">
        Connect a store
      </Link>
      <Link href="/dashboard/cases" className="pill pill-sm pill-secondary">
        See documented cases
      </Link>
    </Panel>
  )
}

/** A check could not observe what it needed. */
export function BlockedState({ reason }: { reason: string }) {
  return (
    <Panel
      icon={CircleSlash}
      tone="blocked"
      title="The latest check was blocked"
      body={`${reason} Earlier evidence is kept. Retry once access is back; Parity won't report a store problem it could not observe.`}
    />
  )
}

/** A dashboard section whose screen is still being built, named honestly. */
export function ComingNext({ phase, what }: { phase: number; what: string }) {
  return (
    <div className="flex items-center gap-3 rounded-[18px] border border-dashed border-[#cfcfcf] bg-white/70 px-5 py-4 text-[14px] text-ink-muted">
      <span className="rounded-[6px] bg-[#f3f3f3] px-2 py-1 font-mono text-[11px] tracking-[0.06em] text-ink-soft uppercase">
        Phase {phase}
      </span>
      {what}
    </div>
  )
}
