import Link from 'next/link'

const NAV = [
  { href: '/', label: 'Home' },
  { href: '/run', label: 'Run' },
  { href: '/case/LUMA-01', label: 'Case LUMA-01' },
  { href: '/sample-store', label: 'Sample store' },
]

export function AppHeader() {
  return (
    <header className="border-b border-line bg-surface">
      <nav
        aria-label="Main"
        className="mx-auto flex w-full max-w-5xl items-center gap-6 px-6 py-3 text-sm"
      >
        <Link href="/" className="font-semibold text-ink">
          Parity
        </Link>
        <ul className="flex gap-4">
          {NAV.slice(1).map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="text-ink-muted hover:text-ink">
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  )
}
