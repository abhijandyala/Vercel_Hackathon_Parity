import Link from 'next/link'

/** One compact panel per page state: a short title, one line, one action. */
export function StatePanel({
  title,
  body,
  href,
  cta,
  extra,
}: {
  title: string
  body: React.ReactNode
  href?: string
  cta?: string
  /** Extra actions after the main one, e.g. "Show demo data". */
  extra?: React.ReactNode
}) {
  return (
    <section className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-[10px] border border-black/[0.06] bg-white px-5 py-4 shadow-[0_1px_2px_rgba(0,0,0,.03),0_12px_30px_rgba(0,0,0,.05)]">
      <div className="flex min-w-[220px] flex-1 flex-col gap-0.5">
        <h2 className="text-[16px] font-medium text-ink">{title}</h2>
        <p className="text-[14px] text-ink-muted">{body}</p>
      </div>
      {href && cta && (
        <Link href={href} className="pill pill-sm pill-primary">
          {cta}
        </Link>
      )}
      {extra}
    </section>
  )
}

/** Connected, but nothing has been checked yet. */
export function EmptyState() {
  return (
    <StatePanel
      title="No store checked yet"
      body="Connect your store to run its first check."
      href="/connect"
      cta="Connect a store"
    />
  )
}
