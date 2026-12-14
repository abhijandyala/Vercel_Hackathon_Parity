import Link from 'next/link'

import { HeaderActions } from '@/components/account/HeaderActions'
import { ParityMark } from '@/components/ParityMark'

const LINKS = [
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/#evidence', label: 'Evidence' },
  { href: '/#start', label: 'Ways to start' },
  { href: '/dashboard', label: 'Dashboard' },
]

/** Fixed, opaque, 69 px plus a 1 px border; it never changes on scroll (as in the reference). */
export function AppHeader() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-line bg-[#fdfdfd]">
      <nav
        aria-label="Main"
        className="mx-auto flex h-[69px] w-full max-w-none items-center gap-6 px-5 text-[15px]"
      >
        <Link href="/" className="flex items-center gap-2.5 text-ink">
          <ParityMark className="h-[22px] w-[22px]" />
          <span className="text-[17px] font-semibold tracking-tight">Parity</span>
        </Link>
        <ul className="ml-4 hidden items-center gap-[22px] font-medium lg:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="text-black hover:text-ink-muted">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <HeaderActions />
      </nav>
    </header>
  )
}
