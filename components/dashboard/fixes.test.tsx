import { act, fireEvent, screen, within } from '@testing-library/react'
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'

import { BeforeAfter } from './BeforeAfter'
import { DecisionBar } from './DecisionBar'
import { RepairTimeline } from './RepairTimeline'
import { renderWithCase, stubBrowser } from './testing'

vi.mock('next/navigation', () => ({
  useSelectedLayoutSegment: () => 'fixes',
  usePathname: () => '/dashboard/fixes',
}))

beforeAll(stubBrowser)
beforeEach(() => window.localStorage.clear())

const buttons = () =>
  ['Approve for release review', 'Request changes', 'Reject'].map((name) =>
    screen.getByRole('button', { name }),
  )

test.each([
  [[1, 2], 'No proposed change to review yet.'],
  [[1, 2, 3, 4], 'Waiting for a preview of attempt A1.'],
  [[1, 2, 3, 4, 5], 'Approval needs a retest of P0.'],
  [[1, 2, 3, 4, 5, 6], 'The retest of P0 failed.'],
  [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'A decision is already recorded for P1.'],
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
    fireEvent.click(screen.getByRole('button', { name: 'Approve for release review' }))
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
  expect(screen.getByText('Recorded: approve for release review for P1.')).toBeDefined()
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
    fireEvent.click(screen.getByRole('button', { name: 'Request changes' }))
  })

  expect(send.mock.calls[0]![0].data).toMatchObject({
    reviewer: 'sam@store.test',
    decision: 'request_changes',
  })
})

test('the timeline keeps the rejected attempt visible next to the verified one', () => {
  renderWithCase(<RepairTimeline />)

  expect(screen.getByText('Board task opened')).toBeDefined()
  expect(screen.getByText('Attempt A1')).toBeDefined()
  expect(screen.getByText('Rejected by the retest')).toBeDefined()
  expect(screen.getByText('Kept for the record')).toBeDefined()
  expect(screen.getByText('Attempt A2')).toBeDefined()
  expect(screen.getByText('Verified by an independent retest')).toBeDefined()
  expect(screen.getByText('Your decision')).toBeDefined()
})

test('before / after compares the baseline with the newest retest per customer group', () => {
  renderWithCase(<BeforeAfter />)
  const fresh = screen.getByRole('table', { name: /new customers/i })
  const agent = within(fresh).getByRole('row', { name: /AI agent/ })

  expect(within(agent).getByText('$39.99')).toBeDefined()
  expect(within(agent).getByText('$31.99')).toBeDefined()
  expect(agent.textContent).toMatch(/−\$8\.00/)
  const returning = screen.getByRole('table', { name: /returning customers/i })
  expect(within(returning).getByRole('row', { name: /AI agent/ }).textContent).toMatch(/No change/)
})
