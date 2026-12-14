import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeAll, expect, test, vi } from 'vitest'

import { resetWorkspace, setDemoData } from '@/lib/onboarding/workspace'

import { ChecksView } from './checks/ChecksView'
import { ChecksTable } from './ChecksTable'
import { DashboardProvider } from './DashboardProvider'
import { renderWithCase, stubBrowser } from './testing'

vi.mock('next/navigation', () => ({
  useSelectedLayoutSegment: () => 'checks',
  usePathname: () => '/dashboard/checks',
}))

beforeAll(stubBrowser)
afterEach(resetWorkspace)

test('lists every check, one row per customer group, in plain words', () => {
  renderWithCase(<ChecksTable />)
  const table = screen.getByRole('table', { name: /Every check/ })

  // Header + 3 checks × 2 cohorts.
  expect(within(table).getAllByRole('row')).toHaveLength(7)
  expect(within(table).getAllByText('Before the fix')).toHaveLength(2)
  expect(within(table).getAllByText('First try')).toHaveLength(2)
  expect(within(table).getAllByText('After the fix')).toHaveLength(2)
  // No internal revision codes.
  expect(table.textContent).not.toMatch(/\b(B1|P0|P1)\b/)
})

test('selecting a row shows website vs agent with the $8.00 discount difference', () => {
  renderWithCase(<ChecksTable />)
  fireEvent.click(screen.getByRole('button', { name: 'Open before the fix for new customers' }))

  const replay = screen.getByRole('table', { name: /prices for new customers, before the fix/ })
  const discount = within(replay).getByRole('row', { name: /Discount/ })
  expect(within(discount).getAllByText('$8.00')).toHaveLength(2) // should be, website
  expect(within(discount).getByText('$0.00')).toBeDefined() // agent
  expect(within(discount).getByText('Differs')).toBeDefined()
  expect(within(replay).getByRole('row', { name: /Base price/ }).textContent).toMatch(/Same/)
  expect(screen.getByText('2 lines differ.')).toBeDefined()
})

test('the newest check is open by default and matches on every line', () => {
  renderWithCase(<ChecksTable />)
  expect(
    screen
      .getByRole('button', { name: 'Open after the fix for returning customers' })
      .getAttribute('aria-pressed'),
  ).toBe('true')
  expect(screen.getByText('Same price on every line.')).toBeDefined()
})

test('the checks view leads with the newest result per customer group and the chart', () => {
  renderWithCase(<ChecksView />)

  // Newest check passes: the answer is $0.00.
  expect(screen.getByText('Every price matches').parentElement?.textContent).toMatch(/^\$0\.00/)
  const table = screen.getByRole('table', { name: 'Newest check by customer group' })
  const fresh = within(table).getByRole('row', { name: /New customers/ })
  expect(within(fresh).getAllByText('$31.99')).toHaveLength(3)
  expect(within(fresh).getByText('Pass')).toBeDefined()
  expect(within(table).getByRole('row', { name: /Returning customers/ })).toBeDefined()
  expect(screen.getByRole('img', { name: /Price per check for new customers/ })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Returning customers' }))
  expect(screen.getByRole('img', { name: /Price per check for returning customers/ })).toBeDefined()
  // The line-by-line table sits behind a collapsed disclosure.
  expect(screen.getByText('Show line-by-line').closest('details')?.open).toBe(false)
})

test('the baseline alone shows the gap in blue: AI agent +$8.00 for new customers', () => {
  renderWithCase(<ChecksView />, [1, 2])

  expect(screen.getByText('Price gap now')).toBeDefined()
  expect(screen.getByText('AI agents are charged more than new customers should pay')).toBeDefined()
  const table = screen.getByRole('table', { name: 'Newest check by customer group' })
  const fresh = within(table).getByRole('row', { name: /New customers/ })
  // The AI agent cell differs: blue, with the gap beside the price.
  const agent = within(fresh).getByText('+$8.00').closest('td')
  expect(agent?.className).toMatch(/text-accent/)
  expect(agent?.textContent).toMatch(/\$39\.99/)
  expect(screen.getAllByText('+$8.00').length).toBeGreaterThanOrEqual(2) // answer + table
})

test('the over-time chart reads each check out on hover or arrow keys', () => {
  renderWithCase(<ChecksView />)
  const chart = screen.getByRole('group', { name: /Price per check for new customers/ })

  fireEvent.focus(chart)
  fireEvent.keyDown(chart, { key: 'Home' })
  // The tooltip lists every series at the first check (before the fix).
  expect(chart.textContent).toMatch(/Before.*AI agent.*\$39\.99/)
})

test('with the demo store on: 30-day numbers and every sample check, filterable', () => {
  setDemoData(true)
  render(
    <DashboardProvider>
      <ChecksView />
    </DashboardProvider>,
  )

  const numbers = screen.getByRole('list', { name: 'Key numbers' })
  expect(within(numbers).getByText('Match rate')).toBeDefined()
  const list = screen.getByRole('list', { name: 'Every sample check' })
  expect(within(list).getAllByRole('listitem')).toHaveLength(10)

  // Clicking a day in the chart narrows the list to that day; Clear brings every check back.
  const chart = screen.getByRole('group', { name: /Price checks per day/ })
  const bars = within(chart).getAllByRole('button')
  fireEvent.click(bars[bars.length - 1]!)
  const today = within(screen.getByRole('list', { name: 'Every sample check' })).getAllByRole(
    'listitem',
  )
  expect(today.length).toBeLessThan(10)
  fireEvent.click(screen.getByRole('button', { name: /Show every day/ }))

  fireEvent.click(screen.getByRole('button', { name: /^Mismatches/ }))
  expect(
    within(screen.getByRole('list', { name: 'Every sample check' })).getAllByRole('listitem'),
  ).toHaveLength(3)

  fireEvent.click(screen.getByRole('button', { name: /^Claude agent/ }))
  const claude = screen.getByRole('list', { name: 'Every sample check' })
  fireEvent.click(within(claude).getByRole('button', { name: /Holiday Gift Set/ }))
  expect(screen.getByText('Agent checkout ignored the welcome offer.')).toBeDefined()
  expect(document.body.textContent).not.toMatch(/\b(B1|P0|P1|r7)\b/)
})

test('with the demo store on: products × shoppers shows which AI saw which gap, and filters', () => {
  setDemoData(true)
  render(
    <DashboardProvider>
      <ChecksView />
    </DashboardProvider>,
  )

  const grid = screen.getByRole('table', { name: 'Products by shopper' })
  expect(within(grid).getAllByRole('row')).toHaveLength(5) // header + 4 products
  const gift = within(grid).getByRole('row', { name: /Holiday Gift Set/ })
  // Claude saw the $8.00 gap on the gift set; the website matched; Perplexity never tried it.
  const claude = within(gift).getByRole('button', { name: /Holiday Gift Set · Claude agent/ })
  expect(claude.textContent).toBe('+$8.00')
  expect(within(gift).getByRole('button', { name: /Holiday Gift Set · Website/ }).textContent).toBe(
    'Match',
  )
  expect(within(gift).getByText('Holiday Gift Set · Perplexity agent: not tested')).toBeDefined()

  fireEvent.click(claude)
  expect(claude.getAttribute('aria-pressed')).toBe('true')
  const list = screen.getByRole('list', { name: 'Every sample check' })
  expect(within(list).getAllByRole('listitem')).toHaveLength(1)
  fireEvent.click(within(list).getByRole('button', { name: /Holiday Gift Set/ }))
  expect(screen.getByText('Agent checkout ignored the welcome offer.')).toBeDefined()

  fireEvent.click(screen.getByRole('button', { name: /Show every product and shopper/ }))
  expect(
    within(screen.getByRole('list', { name: 'Every sample check' })).getAllByRole('listitem'),
  ).toHaveLength(10)
})
