import type { CheckPoint } from '@/lib/dashboard/selectors'

const TRIES = ['First try', 'Second try', 'Third try', 'Fourth try']

/**
 * Plain x-axis labels for a store owner, never revision codes: the baseline is "Before", each
 * retest is a try, and a passing newest retest is "After".
 */
export function plainLabels(points: CheckPoint[]): string[] {
  let tries = 0

  return points.map((p, i) => {
    if (p.kind === 'baseline') {
      return 'Before'
    }
    if (i === points.length - 1 && p.status === 'pass') {
      return 'After'
    }
    tries += 1
    return TRIES[tries - 1] ?? `Try ${tries}`
  })
}

/** "new" → "new customers". */
export function customers(cohort: string): string {
  return `${cohort.replaceAll('_', ' ')} customers`
}
