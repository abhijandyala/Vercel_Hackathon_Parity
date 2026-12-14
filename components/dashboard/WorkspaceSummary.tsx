'use client'

import Link from 'next/link'

import { PLATFORMS } from '@/lib/onboarding/platforms'
import { setDemoData, useWorkspace, type ConnectionStatus } from '@/lib/onboarding/workspace'

const CONNECTION_WORDS: Record<ConnectionStatus, { label: string; style: string }> = {
  connected: { label: 'Connected', style: 'bg-pass-soft text-pass' },
  failed: { label: "Couldn't connect", style: 'bg-fail-soft text-fail' },
  expired: { label: 'Expired', style: 'bg-blocked-soft text-blocked' },
  cancelled: { label: 'Cancelled', style: 'bg-idle-soft text-idle' },
}

const PANEL =
  'overflow-hidden rounded-[10px] border border-white/80 bg-white/80 shadow-[0_1px_2px_rgba(0,0,0,.03),0_16px_40px_rgba(30,60,120,.08)] backdrop-blur-xl'

/**
 * One settings section, enterprise style: a short label and one-line description on the left,
 * the panel of compact rows on the right. A named region, so each can be found by its title.
 */
function Section({
  id,
  title,
  description,
  href,
  hrefLabel,
  children,
}: {
  id: string
  title: string
  description: string
  href?: string
  hrefLabel?: string
  children: React.ReactNode
}) {
  return (
    <div
      role="region"
      aria-labelledby={id}
      className="grid gap-3 py-6 first:pt-0 last:pb-0 lg:grid-cols-[minmax(0,260px)_minmax(0,1fr)] lg:gap-10"
    >
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-[15px] leading-[1.3] font-medium tracking-[-0.01em] text-ink">
          {title}
        </h2>
        <p className="text-[13px] leading-[1.45] text-ink-muted">{description}</p>
        {href && (
          <Link
            href={href}
            className="mt-1 w-fit text-[13px] font-medium text-accent hover:underline"
          >
            {hrefLabel}
          </Link>
        )}
      </div>
      <div className={PANEL}>{children}</div>
    </div>
  )
}

function Empty({ text, href, cta }: { text: string; href: string; cta: string }) {
  return (
    <div className="flex flex-wrap items-center gap-3 px-5 py-3.5">
      <p className="flex-1 text-[13.5px] text-ink-muted">{text}</p>
      <Link href={href} className="pill pill-sm pill-primary">
        {cta}
      </Link>
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[120px_minmax(0,1fr)] items-center gap-3 border-b border-black/[0.06] px-5 py-2.5 text-[13.5px] last:border-b-0 sm:grid-cols-[160px_minmax(0,1fr)]">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="min-w-0 text-ink">{children}</dd>
    </div>
  )
}

/** On/off switch for the dashboard's labeled sample data. */
function DemoDataSwitch({ on }: { on: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label="Demo data"
      onClick={() => setDemoData(!on)}
      className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors ${
        on ? 'bg-accent' : 'bg-black/15'
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute h-4 w-4 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,.2)] transition-transform ${
          on ? 'translate-x-5' : 'translate-x-1'
        }`}
      />
    </button>
  )
}

const Chip = ({ children }: { children: React.ReactNode }) => (
  <span className="rounded-full bg-black/[0.05] px-2 py-0.5 text-[12px] font-medium whitespace-nowrap text-ink-soft">
    {children}
  </span>
)

/** The workspace this browser holds, as settings sections: account, connections, setup, demo data. */
export function WorkspaceSummary() {
  const { account, connections, setup, demoData } = useWorkspace()
  const shown = PLATFORMS.map((p) => ({
    platform: p,
    connection: connections.find((c) => c.platform === p.id),
  }))

  return (
    <div className="flex flex-col divide-y divide-black/[0.06]">
      <Section
        id="settings-account"
        title="Account"
        description="Who uses this dashboard. Saved in this browser only."
      >
        {account ? (
          <dl>
            <Row label="Name">{account.name || '—'}</Row>
            {account.email && <Row label="Email">{account.email}</Row>}
            <Row label="Store">{account.storeName || '—'}</Row>
            <Row label="Type">
              <Chip>{account.kind === 'demo' ? 'Demo account' : 'Guest'}</Chip>
            </Row>
          </dl>
        ) : (
          <Empty text="No account in this browser." href="/signup" cta="Create an account" />
        )}
      </Section>

      <Section
        id="settings-connections"
        title="Store connections"
        description="The stores Parity reads prices from. It never changes your live store."
        href={connections.length > 0 ? '/connect' : undefined}
        hrefLabel="Manage connections"
      >
        {connections.length === 0 ? (
          <Empty text="No store connected yet." href="/connect" cta="Connect a store" />
        ) : (
          <ul className="flex flex-col">
            {shown.map(({ platform, connection }) => (
              <li
                key={platform.id}
                className="grid grid-cols-[120px_minmax(0,1fr)] items-center gap-3 border-b border-black/[0.06] px-5 py-2.5 text-[13.5px] last:border-b-0 sm:grid-cols-[160px_minmax(0,1fr)]"
              >
                <span className="font-medium text-ink">{platform.name}</span>
                {connection ? (
                  <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[12px] font-medium ${CONNECTION_WORDS[connection.status].style}`}
                    >
                      {CONNECTION_WORDS[connection.status].label}
                    </span>
                    <span className="min-w-0 truncate font-mono text-[12.5px] text-ink-soft">
                      {connection.displayName}
                    </span>
                    {connection.demo && (
                      <span className="ml-auto">
                        <Chip>Demo store</Chip>
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="text-ink-muted">Not connected</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section
        id="settings-setup"
        title="Setup"
        description="What Parity checks: your products, offers, customer groups and how often."
        href={setup ? '/setup' : undefined}
        hrefLabel="Edit setup"
      >
        {setup ? (
          <dl>
            <Row label="Products">
              {setup.products.length === 0
                ? 'None chosen'
                : setup.products.map((p) => p.name).join(', ')}
            </Row>
            <Row label="Offers">
              {setup.offers.length === 0 ? (
                'None'
              ) : (
                <ul className="flex flex-col gap-0.5">
                  {setup.offers.map((o) => (
                    <li key={o.id}>
                      {o.label}{' '}
                      <span className="text-ink-muted">
                        ({o.appliesTo === 'everyone' ? 'everyone' : `${o.appliesTo} customers`})
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Row>
            <Row label="Customers">
              <span className="capitalize">{setup.cohorts.join(' and ') || '—'}</span>
            </Row>
            <Row label="Market">
              {setup.market} · {setup.currency}
            </Row>
            <Row label="Checks run">{setup.schedule === 'daily' ? 'Daily' : 'When you ask'}</Row>
            <Row label="First check">{setup.startedAt ? 'Started' : 'Not started yet'}</Row>
          </dl>
        ) : (
          <Empty text="Nothing set up yet." href="/setup" cta="Set up checks" />
        )}
      </Section>

      <Section
        id="settings-demo"
        title="Demo data"
        description="Fill the dashboard with a labeled sample store. Never mixed with your results."
      >
        <div className="flex items-center gap-4 px-5 py-3">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-[13.5px] font-medium text-ink">Show demo data</span>
            <span className="text-[12.5px] text-ink-muted">
              {demoData
                ? 'On: sample numbers are shown and labeled.'
                : 'Off: only your own results are shown.'}
            </span>
          </div>
          <DemoDataSwitch on={Boolean(demoData)} />
        </div>
      </Section>
    </div>
  )
}
