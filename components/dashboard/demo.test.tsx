import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'

import DashboardOverview from '@/app/dashboard/page'
import { ConnectChooser } from '@/components/connect/ConnectChooser'
import { getWorkspace, resetWorkspace, setDemoData } from '@/lib/onboarding/workspace'

import { DashboardFrame } from './DashboardFrame'
import { DashboardProvider } from './DashboardProvider'
import { stubBrowser } from './testing'

const push = vi.fn()
vi.mock('next/navigation', () => ({
  useSelectedLayoutSegment: () => null,
  usePathname: () => '/dashboard',
  useRouter: () => ({ push, replace: vi.fn(), prefetch: vi.fn() }),
}))

beforeAll(stubBrowser)
beforeEach(() => {
  resetWorkspace()
  push.mockClear()
})

function Dashboard() {
  return (
    <DashboardProvider>
      <DashboardFrame>
        <DashboardOverview />
      </DashboardFrame>
    </DashboardProvider>
  )
}

test('"Use demo store" connects a demo store, finishes setup and opens the dashboard', () => {
  render(<ConnectChooser />)
  fireEvent.click(screen.getByRole('button', { name: 'Use demo store' }))

  const ws = getWorkspace()
  expect(ws.demoData).toBe(true)
  expect(ws.connections[0]).toMatchObject({ platform: 'shopify', status: 'connected', demo: true })
  expect(ws.setup?.startedAt).toBeTruthy()
  expect(push).toHaveBeenCalledWith('/dashboard')
})

test('demo data fills the dashboard under a "Sample data" banner, and turns off', () => {
  setDemoData(true)
  render(<Dashboard />)

  expect(screen.getByRole('status').textContent).toMatch(
    /Sample data\. A demo store, not your results\./,
  )
  const numbers = screen.getByRole('list', { name: 'Key numbers' })
  expect(screen.getByText('Price gap over checks')).toBeDefined()
  // Sample AI-visibility numbers only appear with the demo store on.
  expect(within(numbers).getByText('44%')).toBeDefined()
  expect(screen.getByText('AI visibility trend')).toBeDefined()

  // Thirty days of sample price checks: a KPI strip, a stacked bar chart and recent checks.
  expect(screen.getByText('Price checks')).toBeDefined()
  const month = screen.getByRole('list', { name: 'Last 30 days' })
  expect(within(month).getByText('Match rate')).toBeDefined()
  expect(screen.getByRole('img', { name: /Price checks per day/ })).toBeDefined()
  const recent = screen.getByRole('list', { name: 'Recent checks' })
  expect(within(recent).getAllByRole('listitem')).toHaveLength(5)

  fireEvent.click(screen.getByRole('button', { name: 'Turn off' }))
  expect(getWorkspace().demoData).toBeUndefined()
  expect(screen.queryByText(/Sample data\./)).toBeNull()
  expect(screen.getByText("Live checks aren't connected yet")).toBeDefined()
  expect(screen.queryByText('AI visibility trend')).toBeNull()
  expect(screen.queryByText('Price checks')).toBeNull()
})

test('clicking a day filters the recent checks; a row opens to compare prices', () => {
  setDemoData(true)
  render(<Dashboard />)

  fireEvent.click(screen.getByRole('button', { name: /^Fri, Dec 4: / }))
  expect(screen.getByRole('button', { name: /^Fri, Dec 4: / }).getAttribute('aria-pressed')).toBe(
    'true',
  )
  const day = screen.getByRole('list', { name: 'Checks on Fri, Dec 4' })
  expect(within(day).getAllByRole('listitem')).toHaveLength(1)
  const row = within(day).getByRole('button', { name: /Vitamin C Serum/ })
  fireEvent.click(row)
  expect(row.getAttribute('aria-expanded')).toBe('true')
  expect(screen.getByText('First sign of the gap: the agent saw the full price.')).toBeDefined()
  expect(within(day).getAllByText('$27.19')).toHaveLength(2) // should be, website
  expect(within(day).getByText('$33.99')).toBeDefined() // AI agent

  fireEvent.click(screen.getByRole('button', { name: /Clear the selected day/ }))
  expect(screen.getByRole('list', { name: 'Recent checks' })).toBeDefined()

  // The mismatches tab charts only the days a price differed.
  fireEvent.click(screen.getByRole('tab', { name: 'Mismatches' }))
  expect(screen.getByRole('img', { name: /different price per day/ })).toBeDefined()
})

test('without demo data the dashboard offers it but shows none', () => {
  render(<Dashboard />)
  expect(screen.queryByRole('list', { name: 'Key numbers' })).toBeNull()
  act(() => {
    fireEvent.click(screen.getByRole('button', { name: 'Show demo data' }))
  })
  expect(screen.getByRole('list', { name: 'Key numbers' })).toBeDefined()
})
