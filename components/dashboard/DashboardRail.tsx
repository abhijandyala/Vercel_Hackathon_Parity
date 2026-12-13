'use client'

import Link from 'next/link'
import { useSelectedLayoutSegment } from 'next/navigation'

import { DASHBOARD_NAV } from './nav'

/**
 * A compact icon rail (round icon, small label underneath) on wide screens, so the content gets
 * the width; a scrolling row of the same items on narrow screens.
 */
export function DashboardRail() {
  const active = useSelectedLayoutSegment()

  return (
    <nav
      aria-label="Dashboard"
      className="border-line bg-white/80 backdrop-blur lg:sticky lg:top-[70px] lg:h-[calc(100dvh-70px)] lg:w-[88px] lg:shrink-0 lg:border-r"
    >
      <ul className="flex gap-1 overflow-x-auto border-b border-line px-2 py-2 lg:flex-col lg:items-center lg:gap-3 lg:border-b-0 lg:px-0 lg:py-6">
        {DASHBOARD_NAV.map(({ segment, href, label, icon: Icon }) => {
          const current = active === segment
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={current ? 'page' : undefined}
                className="group flex items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-medium whitespace-nowrap lg:w-[76px] lg:flex-col lg:gap-1.5 lg:px-0 lg:py-0 lg:text-[11px]"
              >
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors lg:h-11 lg:w-11 ${
                    current
                      ? 'bg-ink text-white shadow-[0_6px_16px_rgba(0,0,0,.22)]'
                      : 'bg-white text-ink-soft shadow-[inset_0_0_0_1px_rgba(0,0,0,.08)] group-hover:text-ink group-hover:shadow-[inset_0_0_0_1px_rgba(0,0,0,.18)]'
                  }`}
                >
                  <Icon aria-hidden="true" className="h-[18px] w-[18px]" />
                </span>
                <span className={current ? 'text-ink' : 'text-ink-muted group-hover:text-ink'}>
                  {label}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
