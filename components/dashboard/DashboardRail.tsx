'use client'

import Link from 'next/link'
import { useSelectedLayoutSegment } from 'next/navigation'

import { approval } from '@/lib/case/selectors'
import { DOCUMENTED_CASES } from '@/lib/dashboard/cases'
import { currentGap } from '@/lib/dashboard/views'
import { platformById } from '@/lib/onboarding/platforms'
import { useWorkspace } from '@/lib/onboarding/workspace'

import { PlatformMark } from '@/components/connect/parts'

import { useDashboard } from './DashboardProvider'
import { DASHBOARD_NAV, NAV_GROUPS, type NavItem } from './nav'

type Badge = { text: string; tone: 'blue' | 'muted' } | null

/** Small counts beside a nav item: only where something waits for the store owner. */
function useBadges(): Record<string, Badge> {
  const { state } = useDashboard()
  const gap = currentGap(state)
  const canDecide = approval(state).canApprove

  return {
    checks: gap.kind === 'gap' ? { text: 'Gap', tone: 'blue' } : null,
    fixes: canDecide ? { text: '1', tone: 'blue' } : null,
    cases: { text: String(DOCUMENTED_CASES.length), tone: 'muted' },
  }
}

function NavLink({ item, current, badge }: { item: NavItem; current: boolean; badge: Badge }) {
  const Icon = item.icon

  return (
    <Link
      href={item.href}
      aria-current={current ? 'page' : undefined}
      className={`group relative flex h-8 items-center gap-2 rounded-[7px] px-2 text-[13px] font-medium whitespace-nowrap transition-colors ${
        current
          ? 'bg-white text-ink shadow-[0_1px_2px_rgba(0,0,0,.06),0_0_0_1px_rgba(0,0,0,.04)]'
          : 'text-ink-soft hover:bg-white/60 hover:text-ink'
      }`}
    >
      {current && (
        <span
          aria-hidden="true"
          className="absolute top-2 bottom-2 left-0 hidden w-[3px] rounded-full bg-accent lg:block"
        />
      )}
      <Icon
        aria-hidden="true"
        className={`h-[15px] w-[15px] shrink-0 ${current ? 'text-accent' : 'text-ink-muted group-hover:text-ink'}`}
      />
      <span>{item.label}</span>
      {badge && (
        <span
          className={`ml-auto rounded-full px-1.5 py-px text-[11px] leading-[16px] font-semibold tabular-nums ${
            badge.tone === 'blue' ? 'bg-accent text-white' : 'bg-black/[.05] text-ink-muted'
          }`}
        >
          {badge.text}
        </span>
      )}
    </Link>
  )
}

/**
 * The dashboard sidebar (wide screens): the store at the top, places grouped by what the owner
 * is doing, live status at the bottom. On narrow screens, one scrolling row of the same links.
 */
export function DashboardRail() {
  const active = useSelectedLayoutSegment()
  const badges = useBadges()
  const { status, demo } = useDashboard()
  const ws = useWorkspace()
  const linked = ws.connections.find((c) => c.status === 'connected')
  const storeName = ws.account?.storeName || linked?.displayName || 'Your store'
  const platform = linked ? platformById(linked.platform)?.name : undefined
  const settings = DASHBOARD_NAV.find((i) => i.segment === 'settings')!

  const live = demo
    ? { dot: 'bg-[#f59e0b]', text: 'Sample data' }
    : status === 'connected'
      ? { dot: 'bg-[#34c759]', text: 'Live checks on' }
      : status === 'reconnecting'
        ? { dot: 'bg-[#f59e0b]', text: 'Reconnecting…' }
        : { dot: 'bg-[#bbbbbb]', text: 'Live checks off' }

  return (
    <nav
      aria-label="Dashboard"
      className="border-white/70 bg-white/45 backdrop-blur-xl lg:sticky lg:top-[70px] lg:flex lg:h-[calc(100dvh-70px)] lg:w-[196px] lg:shrink-0 lg:flex-col lg:border-r"
    >
      {/* Store */}
      <div className="hidden items-center gap-2 border-b border-black/[.06] px-3 py-3 lg:flex">
        {linked ? (
          <PlatformMark
            id={linked.platform}
            className="!h-7 !w-7 !rounded-[6px] [&_svg]:!h-3.5 [&_svg]:!w-3.5"
          />
        ) : (
          <span className="flex h-7 w-7 items-center justify-center rounded-[6px] bg-ink text-[12px] font-semibold text-white">
            {storeName.slice(0, 1).toUpperCase()}
          </span>
        )}
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-[13px] font-semibold text-ink">{storeName}</span>
          <span className="truncate text-[11px] text-ink-muted">
            {platform ? `${platform} store` : 'No store connected'}
          </span>
        </span>
      </div>

      {/* Places: grouped on wide screens, one row on narrow ones */}
      <div className="flex gap-1 overflow-x-auto border-b border-line px-2 py-2 lg:flex-1 lg:flex-col lg:gap-3 lg:overflow-visible lg:border-b-0 lg:px-2 lg:py-3">
        {NAV_GROUPS.map((group) => (
          <div key={group} className="flex gap-1 lg:flex-col lg:gap-0.5">
            <p className="hidden px-2 pb-1 text-[10.5px] font-medium tracking-[.02em] text-ink-muted lg:block">
              {group}
            </p>
            <ul className="flex gap-1 lg:flex-col lg:gap-0.5">
              {DASHBOARD_NAV.filter((i) => i.group === group).map((item) => (
                <li key={item.href}>
                  <NavLink
                    item={item}
                    current={active === item.segment}
                    badge={item.segment ? (badges[item.segment] ?? null) : null}
                  />
                </li>
              ))}
            </ul>
          </div>
        ))}
        <ul className="flex lg:hidden">
          <li>
            <NavLink item={settings} current={active === 'settings'} badge={null} />
          </li>
        </ul>
      </div>

      {/* Bottom: settings and live status */}
      <div className="hidden flex-col gap-1.5 border-t border-black/[.06] px-2 py-2.5 lg:flex">
        <NavLink item={settings} current={active === 'settings'} badge={null} />
        <p className="flex items-center gap-2 px-2 text-[11.5px] text-ink-muted">
          <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${live.dot}`} />
          {live.text}
        </p>
      </div>
    </nav>
  )
}
