import Link from 'next/link'

import { ParityMark } from '@/components/ParityMark'

const COLUMNS = [
  {
    title: 'Product',
    links: [
      ['How it works', '/#how-it-works'],
      ['Evidence', '/#evidence'],
      ['Ways to start', '/#start'],
      ['FAQ', '/#faq'],
    ],
  },
  {
    title: 'Demo',
    links: [
      ['Run the sample', '/run'],
      ['Case LUMA-01', '/case/LUMA-01'],
      ['Sample store', '/sample-store'],
      ['Approved facts', '/sample-store/approved'],
    ],
  },
  {
    title: 'Sources',
    links: [
      [
        'Adobe holiday 2025 data',
        'https://news.adobe.com/news/2026/01/adobe-holiday-shopping-season',
      ],
      [
        'Adobe AI traffic report',
        'https://business.adobe.com/blog/ai-driven-traffic-surges-across-industries',
      ],
      [
        'Google UCP announcement',
        'https://blog.google/products/ads-commerce/agentic-commerce-ai-tools-protocol-retailers-platforms/',
      ],
    ],
  },
] as const

export function Footer() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto grid max-w-[1400px] gap-12 px-5 py-16 lg:grid-cols-[1fr_auto]">
        <div className="flex flex-col gap-3">
          <span className="flex items-center gap-2.5 text-ink">
            <ParityMark className="h-[22px] w-[22px]" />
            <span className="text-[17px] font-semibold tracking-tight">Parity</span>
          </span>
          <p className="max-w-[280px] text-[14px] text-ink-muted">
            Checks that people and shopping agents get the same offer, and proves a fix before
            release.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-x-10 gap-y-10 sm:grid-cols-3">
          {COLUMNS.map((col) => (
            <div key={col.title} className="min-w-[150px]">
              <p className="text-[15px] text-ink-muted">{col.title}</p>
              <ul className="mt-3 flex flex-col gap-[10px] text-[15px]">
                {col.links.map(([label, href]) => (
                  <li key={label}>
                    {href.startsWith('http') ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noreferrer"
                        className="text-black hover:text-ink-muted"
                      >
                        {label}
                      </a>
                    ) : (
                      <Link href={href} className="text-black hover:text-ink-muted">
                        {label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="mx-auto max-w-[1400px] border-t border-line px-5 py-6 text-[13px] text-ink-muted">
        Built for Sleigh the Backlog, San Francisco, Dec 13 2026. Luma Botanics, Sarah, Maya, Daniel
        and all sample data are fictional. Company names belong to their owners and are used only
        for context.
      </div>
    </footer>
  )
}
