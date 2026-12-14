import { render, screen, within } from '@testing-library/react'
import { beforeAll, describe, expect, test, vi } from 'vitest'

import DashboardOverview from '@/app/dashboard/page'

import { DashboardProvider } from './DashboardProvider'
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

    expect(screen.getAllByText("Live checks aren't connected yet")).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Show demo data' })).toBeDefined()
    expect(screen.queryByRole('list', { name: 'Key numbers' })).toBeNull()
    expect(screen.queryByText('Price gap over checks')).toBeNull()
    expect(screen.queryByText('AI visibility trend')).toBeNull()
    expect(document.body.textContent).not.toMatch(/LUMA|Luma|sample-event|sample:/)
    // One message for this state: no impact line stacked on top of it.
    expect(screen.queryByText('Impact not measured')).toBeNull()
    // The documented cases are still there, with a link to all of them.
    expect(screen.getByText('Documented cases')).toBeDefined()
    expect(screen.getByRole('link', { name: 'All 5 cases' }).getAttribute('href')).toBe(
      '/dashboard/cases',
    )
  })
})

describe('overview with a live case', () => {
  test('answers with no gap after the approved fix', () => {
    renderWithCase(<DashboardOverview />)

    expect(screen.getByText('$0.00')).toBeDefined()
    expect(screen.getByText('AI agents now pay what shoppers pay')).toBeDefined()
    expect(screen.getByText('Fixed · verified by an independent retest')).toBeDefined()
    expect(screen.getByText('Impact not measured')).toBeDefined()
    expect(screen.queryByText("Live checks aren't connected yet")).toBeNull()
    expect(screen.queryByText('Documented cases')).toBeNull()

    const numbers = screen.getByRole('list', { name: 'Key numbers' })
    expect(within(numbers).getByText('2/2')).toBeDefined()
    // AI visibility is not tracked for a live store yet: no number is made up.
    expect(within(numbers).getByText('Not tracked yet')).toBeDefined()
    expect(screen.queryByText('AI visibility trend')).toBeNull()

    expect(screen.getByText('Nothing needs you')).toBeDefined()
  })

  test('asks for approval once the fix passes its retest', () => {
    renderWithCase(<DashboardOverview />, [1, 2, 3, 4, 5, 6, 7, 8, 9])

    expect(screen.getByText('Your fix is ready for your approval')).toBeDefined()
    expect(screen.getByRole('link', { name: 'Review the fix' }).getAttribute('href')).toBe(
      '/dashboard/fixes',
    )
  })

  test('charts the price in plain words, never internal revision codes', () => {
    renderWithCase(<DashboardOverview />)

    expect(screen.getByText('Price gap over checks')).toBeDefined()
    const table = screen.getByRole('table', { name: 'Price for new customers at each check' })
    const rows = within(table).getAllByRole('row')
    expect(rows.map((r) => r.querySelector('th')?.textContent)).toEqual([
      'Point',
      'Before',
      'First try',
      'After',
    ])
    expect(within(rows[1]!).getByText('$39.99')).toBeDefined()
    expect(document.body.textContent).not.toMatch(/\b(B1|P0|P1|A1|A2)\b/)
  })

  test('shows the $8.00 agent gap after the baseline only', () => {
    renderWithCase(<DashboardOverview />, [1, 2])

    expect(screen.getByText('+$8.00')).toBeDefined()
    expect(
      screen.getByText('AI agents are charged more than new customers should pay'),
    ).toBeDefined()
    expect(within(screen.getByRole('list', { name: 'Key numbers' })).getByText('1/2')).toBeDefined()
  })

  test('counts the open issue until a fix is approved', () => {
    renderWithCase(<DashboardOverview />, [1, 2, 3, 4, 5, 6, 7, 8, 9])
    const numbers = screen.getByRole('list', { name: 'Key numbers' })
    const open = within(numbers).getByText('Open issues').closest('li')!

    expect(within(open).getByText('1')).toBeDefined()
  })
})
