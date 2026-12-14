/**
 * Measured, not sample: Vercel's Is Agentic scan (scored by Ora) of the Parity test store, before
 * and after the readiness fix Person 3's Factory workstream opened. Every number links to its scan.
 */
export interface ReadinessScan {
  label: string
  score: number
  verdict: string
  essential: string
  url: string
}

export const READINESS = {
  store: 'Parity test store',
  before: {
    label: 'Before',
    score: 55,
    verdict: 'Important blockers remain',
    essential: '3 of 6 essential checks',
    url: 'https://is-agentic.com/scan/parity-luma-repairs-53uji4yj8-abhijandyalas-projects.vercel.app',
  } satisfies ReadinessScan,
  after: {
    label: 'After the fix',
    score: 96,
    verdict: 'Strong technical baseline',
    essential: '6 of 6 essential checks',
    url: 'https://is-agentic.com/scan/parity-luma-repairs-rc8ceriaj-abhijandyalas-projects.vercel.app',
  } satisfies ReadinessScan,
  fixPr: 'https://github.com/cibarbia05/parity-luma-repairs/pull/14',
  guardCheck: 'https://github.com/cibarbia05/parity-luma-repairs/pull/15#issuecomment-7684136560',
  changes: [
    'Server-rendered pages',
    'Markdown for agents',
    'llms.txt',
    'Sitemap',
    'Product JSON-LD',
    'Trust pages',
  ],
} as const
