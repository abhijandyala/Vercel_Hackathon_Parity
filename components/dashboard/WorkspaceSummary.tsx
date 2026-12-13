'use client'

import Link from 'next/link'

import { PLATFORMS } from '@/lib/onboarding/platforms'
import { useWorkspace, type ConnectionStatus } from '@/lib/onboarding/workspace'

const CONNECTION_WORDS: Record<ConnectionStatus, { label: string; style: string }> = {
  connected: { label: 'Connected', style: 'bg-pass-soft text-pass' },
  failed: { label: 'Failed', style: 'bg-fail-soft text-fail' },
  expired: { label: 'Expired', style: 'bg-blocked-soft text-blocked' },
  cancelled: { label: 'Cancelled', style: 'bg-idle-soft text-idle' },
}

function Card({
  id,
  title,
  action,
  children,
}: {
  id: string
  title: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col rounded-[24px] border border-black/[0.06] bg-white shadow-[0_1px_2px_rgba(0,0,0,.03),0_18px_44px_rgba(0,0,0,.07)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ececec] px-5 py-3.5">
        <h2 id={id} className="text-[15px] font-medium text-ink">
          {title}
        </h2>
        {action}
      </div>
      <div className="px-5 py-4">{children}</div>
    </section>
  )
}

function Empty({ text, href, cta }: { text: string; href: string; cta: string }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="flex-1 text-[14px] text-ink-muted">{text}</p>
      <Link href={href} className="pill pill-sm pill-primary">
        {cta}
      </Link>
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[140px_1fr] gap-3 border-b border-[#f3f3f3] py-2 text-[14px] last:border-b-0">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-ink">{children}</dd>
    </div>
  )
}

/** Read-only summary of the workspace this browser holds: account, connections and setup. */
export function WorkspaceSummary() {
  const { account, connections, setup } = useWorkspace()
  const shown = PLATFORMS.map((p) => ({
    platform: p,
    connection: connections.find((c) => c.platform === p.id),
  }))

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card id="settings-account" title="Account">
        {account ? (
          <dl>
            <Row label="Name">{account.name || '—'}</Row>
            {account.email && <Row label="Email">{account.email}</Row>}
            <Row label="Store">{account.storeName || '—'}</Row>
            <Row label="Kind">
              <span className="rounded-[6px] border border-dashed border-ink-muted px-1.5 py-0.5 font-mono text-[11px] text-ink-muted">
                {account.kind === 'demo' ? 'Demo account' : 'Guest'}
              </span>{' '}
              <span className="text-[12px] text-ink-muted">Kept in this browser only.</span>
            </Row>
          </dl>
        ) : (
          <Empty text="No account in this browser." href="/signup" cta="Create an account" />
        )}
      </Card>

      <Card
        id="settings-connections"
        title="Connections"
        action={
          <Link href="/connect" className="link-dotted text-[13px] text-ink-soft hover:text-accent">
            Manage connections
          </Link>
        }
      >
        {connections.length === 0 ? (
          <Empty text="No platform connected yet." href="/connect" cta="Connect a store" />
        ) : (
          <ul className="flex flex-col divide-y divide-[#f3f3f3]">
            {shown.map(({ platform, connection }) => (
              <li key={platform.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                <span className="w-[110px] text-[14px] font-medium text-ink">{platform.name}</span>
                {connection ? (
                  <>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[12px] font-medium ${CONNECTION_WORDS[connection.status].style}`}
                    >
                      {CONNECTION_WORDS[connection.status].label}
                    </span>
                    <span className="min-w-0 truncate font-mono text-[12px] text-ink-soft">
                      {connection.displayName}
                    </span>
                    {connection.demo && (
                      <span className="ml-auto rounded-[6px] border border-dashed border-ink-muted px-1.5 py-0.5 font-mono text-[10.5px] text-ink-muted">
                        Demo connection
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-[13px] text-ink-muted">Not connected</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card
        id="settings-setup"
        title="Setup"
        action={
          setup && (
            <Link href="/setup" className="link-dotted text-[13px] text-ink-soft hover:text-accent">
              Edit setup
            </Link>
          )
        }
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
                      <span className="text-[12px] text-ink-muted">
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
            <Row label="Schedule">{setup.schedule === 'daily' ? 'Daily' : 'Manual'}</Row>
            <Row label="First check">{setup.startedAt ? 'Started' : 'Not started yet'}</Row>
          </dl>
        ) : (
          <Empty text="Nothing set up to check yet." href="/setup" cta="Set up checks" />
        )}
      </Card>
    </div>
  )
}
