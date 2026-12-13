import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeAll, describe, expect, test, vi } from 'vitest'

import DashboardOverview from '@/app/dashboard/page'

import { DashboardProvider } from './DashboardProvider'
import { KpiTiles } from './KpiTiles'
import { PriceChart } from './PriceChart'
import { renderWithCase, stubBrowser } from './testing'

vi.mock('next/navigation', () => ({
  useSelectedLayoutSegment: () => null,
  usePathname: () => '/dashboard',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}))

beforeAll(stubBrowser)

describe('overview with the default (stub) feed', () => {
  test('says live checks are not connected and shows no sample data', () => {
    render(
      <DashboardProvider>
        <DashboardOverview />
      </DashboardProvider>,
    )

    expect(screen.getByText("Live checks aren't connected yet")).toBeDefined()
    expect(screen.queryByRole('list', { name: 'Key numbers' })).toBeNull()
    expect(screen.queryByText('Price over time')).toBeNull()
    expect(document.body.textContent).not.toMatch(/LUMA|Luma|sample-event|sample:/)
    // Honest impact panel and the documented cases are still there.
    expect(screen.getByText('Impact not measured')).toBeDefined()
    expect(screen.getByText('Documented cases')).toBeDefined()
  })
})

describe('KPI tiles', () => {
  test('show checks passed with the denominator after the full case', () => {
    renderWithCase(<KpiTiles />)
    const tiles = screen.getByRole('list', { name: 'Key numbers' })

    expect(within(tiles).getByText('2 of 2')).toBeDefined()
    expect(within(tiles).getByText('No gap')).toBeDefined()
  })

  test('show 1 of 2 and the $8.00 agent gap after the baseline only', () => {
    renderWithCase(<KpiTiles />, [1, 2])
    const tiles = screen.getByRole('list', { name: 'Key numbers' })

    expect(within(tiles).getByText('1 of 2')).toBeDefined()
    expect(within(tiles).getByText('$8.00')).toBeDefined()
    expect(
      within(tiles).getByText(/AI agent quote above what new customers should pay/),
    ).toBeDefined()
  })

  test('count the open Board task until a fix is approved', () => {
    renderWithCase(<KpiTiles />, [1, 2, 3, 4, 5, 6, 7, 8, 9])
    const open = screen.getByText('Open issues').parentElement!
    expect(within(open).getByText('1')).toBeDefined()
  })
})

describe('price-over-time line graph', () => {
  test('has one point per check for each series, labeled with prices and verdicts', () => {
    renderWithCase(<PriceChart />)

    for (const series of [
      'new customers, Website',
      'new customers, AI agent',
      'returning customers, AI agent',
    ]) {
      expect(screen.getAllByRole('img', { name: new RegExp(series) })).toHaveLength(3)
    }
    const b1Agent = screen.getByRole('img', { name: /^B1, new customers, AI agent/ })
    expect(b1Agent.getAttribute('aria-label')).toMatch(
      /\$39\.99, should be \$31\.99, off by \+\$8\.00, check fail/,
    )
    expect(b1Agent.getAttribute('tabindex')).toBe('0')
  })

  test('labels a failing check with text, not only color', () => {
    renderWithCase(<PriceChart />)
    const panel = screen.getByRole('group', { name: 'Price over time for new customers' })

    expect(within(panel).getAllByText('Fail')).toHaveLength(2)
    expect(within(panel).getAllByText('Pass')).toHaveLength(1)
    expect(within(panel).getByText('B1')).toBeDefined()
  })

  test('shows the time on focus and has a table fallback', () => {
    renderWithCase(<PriceChart />)
    fireEvent.focus(screen.getByRole('img', { name: /^P0, returning customers, AI agent/ }))
    expect(screen.getAllByText('Dec 13, 20:05 UTC').length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: 'Show as table' }))
    const table = screen.getByRole('table', { name: /Price over time/ })
    expect(within(table).getAllByRole('row')).toHaveLength(1 + 3 * 2)
  })
})
