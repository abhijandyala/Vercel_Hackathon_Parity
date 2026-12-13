import { fireEvent, screen, within } from '@testing-library/react'
import { beforeAll, expect, test, vi } from 'vitest'

import { ChecksTable } from './ChecksTable'
import { renderWithCase, stubBrowser } from './testing'

vi.mock('next/navigation', () => ({
  useSelectedLayoutSegment: () => 'checks',
  usePathname: () => '/dashboard/checks',
}))

beforeAll(stubBrowser)

test('lists every check, one row per customer group', () => {
  renderWithCase(<ChecksTable />)
  const table = screen.getByRole('table', { name: /Every check/ })

  // Header + 3 checks × 2 cohorts.
  expect(within(table).getAllByRole('row')).toHaveLength(7)
  expect(within(table).getAllByText('baseline')).toHaveLength(2)
  expect(within(table).getAllByText('retest')).toHaveLength(4)
})

test('selecting a row shows website vs agent with the $8.00 discount difference', () => {
  renderWithCase(<ChecksTable />)
  fireEvent.click(screen.getByRole('button', { name: 'Open B1 for new customers' }))

  const replay = screen.getByRole('table', { name: /quotes for new customers on B1/ })
  const discount = within(replay).getByRole('row', { name: /Discount/ })
  expect(within(discount).getAllByText('$8.00')).toHaveLength(2) // should be, website
  expect(within(discount).getByText('$0.00')).toBeDefined() // agent
  expect(within(discount).getByText('≠ Differs')).toBeDefined()
  expect(within(replay).getByRole('row', { name: /Base price/ }).textContent).toMatch(/Same/)
  expect(screen.getByText('2 lines differ between the website and the agent.')).toBeDefined()
})

test('the newest check is open by default and matches on every line', () => {
  renderWithCase(<ChecksTable />)
  expect(
    screen
      .getByRole('button', { name: 'Open P1 for returning customers' })
      .getAttribute('aria-pressed'),
  ).toBe('true')
  expect(screen.getByText('Website and agent were quoted the same on every line.')).toBeDefined()
})
