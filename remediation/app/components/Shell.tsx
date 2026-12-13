import Link from 'next/link'
import { missionReady } from '@/app/case/mission/ready'
import '../globals.css'

export type ShellSection = 'home' | 'luma' | 'case2' | 'other'

/** Page frame shared by the public trace pages. Server component; no client JS. */
export function Shell({ children, current = 'other' }: { children: React.ReactNode; current?: ShellSection }) {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="site-header__inner">
          <Link className="brand" href="/" aria-current={current === 'home' ? 'page' : undefined}>
            Parity · Repair trace
          </Link>
          <nav className="site-nav" aria-label="Cases">
            <Link href="/case/LUMA-01" aria-current={current === 'luma' ? 'page' : undefined}>
              Case LUMA-01
            </Link>
            {missionReady ? (
              <Link href="/case/mission" aria-current={current === 'case2' ? 'page' : undefined}>
                Case 2
              </Link>
            ) : null}
          </nav>
        </div>
      </header>
      <main id="main" className="page" tabIndex={-1}>
        {children}
      </main>
    </>
  )
}
