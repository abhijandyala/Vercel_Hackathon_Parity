import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'

import { getAeoSnapshot } from '@/lib/aeo/source'

import { stubBrowser } from '../testing'
import { AiAgents } from './AiAgents'

beforeAll(stubBrowser)
beforeEach(() => window.localStorage.clear())

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const snapshot = () => getAeoSnapshot({ demo: true })!
const chartTable = () => screen.getByRole('table', { name: /mention your store, by week/ })
const chips = () => screen.getByRole('group', { name: 'Assistants on the chart' })

test('assistant chips change the lines on the chart, and measures switch', () => {
  render(<AiAgents snapshot={snapshot()} demo />)
  expect(within(chartTable()).getByRole('columnheader', { name: 'Gemini' })).toBeDefined()
  fireEvent.click(within(chips()).getByRole('button', { name: 'Gemini' }))
  expect(within(chartTable()).queryByRole('columnheader', { name: 'Gemini' })).toBeNull()
  expect(
    within(chartTable()).getByRole('columnheader', { name: 'All assistants (average)' }),
  ).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: '12 weeks' }))
  expect(within(chartTable()).getByRole('rowheader', { name: 'Sep 14' })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Right price' }))
  expect(screen.getByRole('table', { name: /quote your real price, by week/ })).toBeDefined()
})

test('the headline numbers and the honest note show', () => {
  render(<AiAgents snapshot={snapshot()} demo />)
  expect(screen.getAllByText('38%').length).toBeGreaterThan(0)
  expect(screen.getByText('+17 pts in 6 weeks')).toBeDefined()
  expect(
    screen.getByText('Sales impact not measured · these are answer-quality numbers'),
  ).toBeDefined()
  expect(screen.queryByText(/sales (went|grew) up|revenue/i)).toBeNull()
})

test('clicking a table row selects that assistant on the chart and shows its answers', () => {
  render(<AiAgents snapshot={snapshot()} demo />)
  expect(screen.getByText('What ChatGPT said')).toBeDefined()
  fireEvent.click(
    screen.getByRole('button', { name: 'Show Claude answers' }).closest('tr')!.querySelector('td')!,
  )
  expect(screen.getByText('What Claude said')).toBeDefined()
  expect(
    screen.getByRole('button', { name: 'Show Claude answers' }).getAttribute('aria-pressed'),
  ).toBe('true')
  const cols = within(chartTable())
    .getAllByRole('columnheader')
    .map((c) => c.textContent)
  expect(cols).toEqual(['Point', 'All assistants (average)', 'Claude'])
})

test('"Check all assistants now" shows the cross-check, then the summary', async () => {
  vi.useFakeTimers()
  render(<AiAgents snapshot={snapshot()} demo />)
  fireEvent.click(screen.getByRole('button', { name: 'Check all assistants now' }))
  expect(screen.getByText('Cross-checking every assistant…')).toBeDefined()
  await act(async () => {
    await vi.advanceTimersByTimeAsync(4000)
  })
  expect(
    within(screen.getByRole('list', { name: 'Live log' })).getAllByRole('listitem').length,
  ).toBeGreaterThan(3)
  await act(async () => {
    await vi.advanceTimersByTimeAsync(4500)
  })
  const status = screen.getByRole('status')
  expect(status.textContent).toMatch(/Run complete/)
  expect(status.textContent).toMatch(/240 answers checked/)
  expect(status.textContent).toMatch(/2 new right-price answers/)
  expect(status.textContent).toMatch(/1 new answer to fix/)
  expect(within(chartTable()).getByRole('rowheader', { name: 'Today' })).toBeDefined()
  expect(screen.getByText('Last full check: just now')).toBeDefined()
})

test('the schedule saves and shows the next check', () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 13, 12, 0))
  render(<AiAgents snapshot={snapshot()} demo />)
  expect(screen.getByText('Next check: Mon, Dec 14 · 9:00 AM')).toBeDefined()
  fireEvent.change(screen.getByRole('combobox', { name: 'Day' }), { target: { value: '3' } })
  fireEvent.change(screen.getByRole('combobox', { name: 'Time' }), { target: { value: '14' } })
  expect(screen.getByText('Next check: Wed, Dec 16 · 2:00 PM')).toBeDefined()
  expect(JSON.parse(window.localStorage.getItem('parity.aeo.schedule')!)).toEqual({
    frequency: 'weekly',
    day: 3,
    hour: 14,
  })
  cleanup()
  render(<AiAgents snapshot={snapshot()} demo />)
  expect(screen.getByText('Next check: Wed, Dec 16 · 2:00 PM')).toBeDefined()
})

test('a single assistant can be re-run from its row', async () => {
  vi.useFakeTimers()
  render(<AiAgents snapshot={snapshot()} demo />)
  const row = screen.getByRole('button', { name: 'Run Gemini now' }).closest('tr')!
  fireEvent.click(screen.getByRole('button', { name: 'Run Gemini now' }))
  expect(within(row).getByText('Running')).toBeDefined()
  await act(async () => {
    await vi.advanceTimersByTimeAsync(3000)
  })
  expect(within(row).getByText('just now')).toBeDefined()
})
