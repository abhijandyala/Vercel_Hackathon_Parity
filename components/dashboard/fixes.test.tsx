import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'

import { setDemoData } from '@/lib/onboarding/workspace'

import { BeforeAfter } from './BeforeAfter'
import { DashboardProvider } from './DashboardProvider'
import { DecisionBar } from './DecisionBar'
import { FixHero } from './fixes/FixHero'
import { FixHistory } from './fixes/FixHistory'
import { historyStats } from './fixes/history'
import { relativeTime } from './fixes/time'
import { FixProgress } from './fixes/FixProgress'
import { RepairTimeline } from './RepairTimeline'
import { renderWithCase, stubBrowser } from './testing'

vi.mock('next/navigation', () => ({
  useSelectedLayoutSegment: () => 'fixes',
  usePathname: () => '/dashboard/fixes',
}))

beforeAll(stubBrowser)
beforeEach(() => window.localStorage.clear())

const buttons = () =>
  ['Approve fix', 'Ask for changes', 'Reject'].map((name) => screen.getByRole('button', { name }))

test.each([
  [[1, 2], 'No fix has been proposed yet.'],
  [[1, 2, 3, 4], 'The fix is still being prepared.'],
  [[1, 2, 3, 4, 5], "The fix hasn't been checked again yet."],
  [[1, 2, 3, 4, 5, 6], "The fix didn't pass its check."],
  [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'You already decided on this fix.'],
])('decision bar is off with the reason as text (events %j)', (numbers, reason) => {
  renderWithCase(<DecisionBar />, numbers)

  for (const b of buttons()) {
    expect((b as HTMLButtonElement).disabled).toBe(true)
  }
  expect(screen.getByText(`Decisions are off: ${reason}`)).toBeDefined()
})

test('a verified preview enables the decision, which is sent as decision.recorded', async () => {
  const { feed } = renderWithCase(<DecisionBar />, [1, 2, 3, 4, 5, 6, 7, 8, 9])
  const send = vi.spyOn(feed, 'send')

  for (const b of buttons()) {
    expect((b as HTMLButtonElement).disabled).toBe(false)
  }
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Approve fix' }))
  })

  expect(send).toHaveBeenCalledTimes(1)
  const message = send.mock.calls[0]![0]
  expect(message).toMatchObject({
    kind: 'decision.recorded',
    owner: 1,
    case_id: 'LUMA-01',
    run_id: 'R3',
    data: {
      reviewer: 'reviewer',
      attempt: 'A2',
      preview_revision: 'P1',
      decision: 'approve_for_release_review',
      production_changed: false,
    },
  })
  expect(screen.getByText('Saved. You approved the fix.')).toBeDefined()
  // The feed echoed it back, so the decision now stands and the bar is off again.
  expect((buttons()[0] as HTMLButtonElement).disabled).toBe(true)
})

test('the reviewer is the workspace account when there is one', async () => {
  window.localStorage.setItem(
    'parity.workspace.v1',
    JSON.stringify({
      account: {
        name: 'Sam',
        email: 'sam@store.test',
        storeName: 'Store',
        kind: 'demo',
        createdAt: '2026-12-13T00:00:00Z',
      },
      connections: [],
    }),
  )
  const { feed } = renderWithCase(<DecisionBar />, [1, 2, 3, 4, 5, 6, 7, 8, 9])
  const send = vi.spyOn(feed, 'send')
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Ask for changes' }))
  })

  expect(send.mock.calls[0]![0].data).toMatchObject({
    reviewer: 'sam@store.test',
    decision: 'request_changes',
  })
})

test('the history keeps the failed try visible next to the one that passed', () => {
  renderWithCase(<RepairTimeline />)

  expect(screen.getByText('Problem found')).toBeDefined()
  expect(screen.getByText('First try')).toBeDefined()
  expect(screen.getByText("Didn't pass")).toBeDefined()
  expect(screen.getByText('Kept for the record')).toBeDefined()
  expect(screen.getByText('Second try')).toBeDefined()
  expect(screen.getByText('Passed: prices match')).toBeDefined()
  expect(screen.getByText('Your decision')).toBeDefined()
  expect(document.body.textContent).not.toMatch(/\b(A1|A2|P0|P1|sample:)/)
})

test('before / after shows each price per customer group and what changed, in one table', () => {
  renderWithCase(<BeforeAfter />)
  const column = (name: string) =>
    screen.getAllByRole('columnheader').findIndex((h) => h.textContent === name)
  const cell = (group: string, name: string) =>
    screen.getByRole('rowheader', { name: group }).closest('tr')!.children[column(name)]!

  const agent = cell('New customers', 'AI agent') as HTMLElement
  expect(within(agent).getByText('$39.99')).toBeDefined()
  expect(within(agent).getByText('$31.99')).toBeDefined()
  expect(agent.textContent).toMatch(/−\$8\.00/)
  expect(cell('Returning customers', 'AI agent').textContent).toMatch(/No change/)
  expect(cell('New customers', 'Should be').textContent).toBe('$31.99')
})

test('the hero shows the agent price before and after, verified, with the decision', () => {
  renderWithCase(<FixHero />, [1, 2, 3, 4, 5, 6, 7, 8, 9])

  expect(screen.getByLabelText('Before the fix $39.99, after the fix $31.99')).toBeDefined()
  expect(screen.getByText('Checked again: prices match')).toBeDefined()
  expect((screen.getByRole('button', { name: 'Approve fix' }) as HTMLButtonElement).disabled).toBe(
    false,
  )
})

test('a failed retest says so in the hero and keeps the decision off', () => {
  renderWithCase(<FixHero />, [1, 2, 3, 4, 5, 6])

  expect(screen.getByText('Retest failed: prices still differ')).toBeDefined()
  expect((screen.getByRole('button', { name: 'Approve fix' }) as HTMLButtonElement).disabled).toBe(
    true,
  )
})

test('progress marks each step done with its time, and the next one as current', () => {
  renderWithCase(<FixProgress />, [1, 2, 3, 4, 5])

  const steps = screen.getAllByRole('listitem')
  expect(steps.map((s) => s.textContent)).toEqual([
    expect.stringMatching(/Problem found/),
    expect.stringMatching(/Fix proposed/),
    expect.stringMatching(/Tested on a copy/),
    expect.stringMatching(/Checked again/),
  ])
  // Relative time on screen, the exact time on hover.
  expect(steps[2]!.querySelector('time')!.getAttribute('title')).toMatch(/Dec 13/)
  expect(steps[3]!.getAttribute('aria-current')).toBe('step')
})

const withDemo = () => {
  setDemoData(true)
  return render(
    <DashboardProvider>
      <FixHistory />
    </DashboardProvider>,
  )
}

test('fix history is sample data only: nothing renders without the demo store', () => {
  renderWithCase(<FixHistory />)
  expect(screen.queryByText('Fix history')).toBeNull()
})

test('fix history lists every demo fix with totals, the newest open with its event log', () => {
  withDemo()
  const totals = screen.getByLabelText('Fix totals')
  const kpi = (label: string) => within(totals).getByText(label).closest('li') as HTMLElement
  expect(within(kpi('Fixes proposed')).getByText('4')).toBeDefined()
  expect(within(kpi('Approved')).getByText('2')).toBeDefined()
  expect(within(kpi('Prices corrected')).getByText('$13.00 gap closed')).toBeDefined()
  expect(within(kpi('Avg time to fix')).getByText('14h 31m')).toBeDefined()

  const rows = within(screen.getByRole('list', { name: 'Fixes' })).getAllByRole('button')
  expect(rows).toHaveLength(4)
  expect(rows[0]!.getAttribute('aria-expanded')).toBe('true')
  expect(rows[1]!.getAttribute('aria-expanded')).toBe('false')
  expect(rows[0]!.textContent).toMatch(/Approved/)
  expect(rows[0]!.textContent).toMatch(/\$39\.99.*\$31\.99/)
  expect(rows[0]!.textContent).toMatch(/2 days ago/)

  const log = screen.getByRole('list', { name: 'Events' })
  expect(within(log).getAllByRole('listitem')).toHaveLength(5)
  expect(log.textContent).toMatch(/Dec 12, 21:14/)
  expect(log.textContent).toMatch(/First try/)
  expect(screen.getByText(/applies WELCOME20/)).toBeDefined()

  // Open another row: its log appears too.
  fireEvent.click(rows[3]!)
  expect(rows[3]!.getAttribute('aria-expanded')).toBe('true')
  expect(screen.getAllByRole('list', { name: 'Events' })).toHaveLength(2)
  expect(document.body.textContent).not.toMatch(/\b(B1|P0|P1|verifier|control)\b/)
})

test('fix history filters by status, with counts on each chip', () => {
  withDemo()
  const chip = (name: RegExp) => screen.getByRole('button', { name })
  expect(chip(/^All\s*4$/).getAttribute('aria-pressed')).toBe('true')
  expect(chip(/^Rejected\s*1$/)).toBeDefined()

  fireEvent.click(chip(/^Failed\s*1$/))
  const rows = within(screen.getByRole('list', { name: 'Fixes' })).getAllByRole('button')
  expect(rows).toHaveLength(1)
  expect(rows[0]!.textContent).toMatch(/Honor the loyalty price/)
  expect(chip(/^Failed\s*1$/).getAttribute('aria-pressed')).toBe('true')
})

test('history numbers: average time to fix comes from the steps', () => {
  expect(relativeTime('2026-12-11T16:31:00Z', Date.parse('2026-12-13T20:00:00Z'))).toBe(
    '2 days ago',
  )
  expect(relativeTime('2026-12-13T18:00:00Z', Date.parse('2026-12-13T20:00:00Z'))).toBe('2h ago')
  const stats = historyStats([])
  expect(stats).toMatchObject({ proposed: 0, approved: 0, avgTimeToFix: undefined })
})
