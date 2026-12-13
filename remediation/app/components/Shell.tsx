import Link from 'next/link'
import '../globals.css'

/** Page frame shared by the public trace pages. Server component; no client JS. */
export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="site-header__inner">
          <Link className="brand" href="/">
            Parity · Repair trace
          </Link>
          <nav className="site-nav" aria-label="Cases">
            <Link href="/case/LUMA-01">Case LUMA-01</Link>
            <Link href="/case/mission">Mission case</Link>
          </nav>
        </div>
      </header>
      <main id="main" className="page">
        {children}
      </main>
    </>
  )
}
