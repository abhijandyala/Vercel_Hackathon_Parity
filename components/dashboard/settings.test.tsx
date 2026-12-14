import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'

import { DashboardProvider } from './DashboardProvider'
import { DashboardTopBar } from './DashboardTopBar'
import { getWorkspace, setDemoData } from '@/lib/onboarding/workspace'

import { DiscoveryStatus } from './DiscoveryStatus'
import { WorkspaceSummary } from './WorkspaceSummary'
import { renderWithCase, stubBrowser } from './testing'

vi.mock('next/navigation', () => ({
  useSelectedLayoutSegment: () => 'settings',
  usePathname: () => '/dashboard/settings',
}))

beforeAll(stubBrowser)
beforeEach(() => window.localStorage.clear())

const WORKSPACE = {
  account: {
    name: 'Sam Rivera',
    email: 'sam@store.test',
    storeName: 'Rivera Ceramics',
    kind: 'demo',
    createdAt: '2026-12-13T00:00:00Z',
  },
  connections: [
    {
      platform: 'shopify',
      status: 'connected',
      displayName: 'rivera-ceramics.myshopify.com',
      reads: ['Products and prices'],
      connectedAt: '2026-12-13T00:00:00Z',
      demo: true,
    },
  ],
  setup: {
    products: [{ id: 'p1', name: 'Speckled mug' }],
    offers: [{ id: 'o1', label: '20% off first orders', appliesTo: 'new', percentOff: 20 }],
    cohorts: ['new', 'returning'],
    market: 'US',
    currency: 'USD',
    schedule: 'daily',
  },
}

test('settings empty states link to sign up, connect and setup', () => {
  render(<WorkspaceSummary />)

  expect(screen.getByText('No account in this browser.')).toBeDefined()
  expect(screen.getByRole('link', { name: 'Create an account' }).getAttribute('href')).toBe(
    '/signup',
  )
  expect(screen.getByRole('link', { name: 'Connect a store' }).getAttribute('href')).toBe(
    '/connect',
  )
  expect(screen.getByRole('link', { name: 'Set up checks' }).getAttribute('href')).toBe('/setup')
})

test('settings summarizes the workspace, read-only, with honest labels', () => {
  window.localStorage.setItem('parity.workspace.v1', JSON.stringify(WORKSPACE))
  render(<WorkspaceSummary />)

  expect(screen.getByText('Sam Rivera')).toBeDefined()
  expect(screen.getByText('Rivera Ceramics')).toBeDefined()
  expect(screen.getByText('Demo account')).toBeDefined()
  const connections = screen.getByRole('region', { name: 'Store connections' })
  expect(within(connections).getByText('rivera-ceramics.myshopify.com')).toBeDefined()
  expect(within(connections).getByText('Demo store')).toBeDefined()
  expect(within(connections).getAllByText('Not connected')).toHaveLength(4)
  expect(screen.getByRole('link', { name: 'Manage connections' }).getAttribute('href')).toBe(
    '/connect',
  )
  expect(screen.getByRole('link', { name: 'Edit setup' }).getAttribute('href')).toBe('/setup')
  expect(screen.getByText('Speckled mug')).toBeDefined()
  expect(screen.getByText('Daily')).toBeDefined()
})

test('the top bar falls back to the workspace connection when the feed has no store', () => {
  render(
    <DashboardProvider>
      <DashboardTopBar />
    </DashboardProvider>,
  )
  expect(screen.getByText('No store connected')).toBeDefined()
  expect(screen.getByRole('link', { name: 'Connect a store' }).getAttribute('href')).toBe(
    '/connect',
  )
})

test('the top bar shows the first connected platform, labeled as a demo connection', () => {
  window.localStorage.setItem('parity.workspace.v1', JSON.stringify(WORKSPACE))
  render(
    <DashboardProvider>
      <DashboardTopBar />
    </DashboardProvider>,
  )
  expect(screen.getByText('rivera-ceramics.myshopify.com')).toBeDefined()
  expect(screen.getByText('Shopify · Demo connection')).toBeDefined()
})

test('AI agents without demo data says runs are not connected and invents nothing', () => {
  renderWithCase(<DiscoveryStatus />)
  expect(screen.getByText("AI agent runs aren't connected yet")).toBeDefined()
  expect(screen.queryByText('Trending questions')).toBeNull()
  expect(screen.queryByText(/%/)).toBeNull()
  expect(screen.getByRole('link', { name: /barely in AI answers/ }).getAttribute('href')).toBe(
    '/dashboard/cases/shopify-mugs',
  )
})

test('AI agents with demo data shows the big chart, the table and flags the wrong price', () => {
  setDemoData(true)
  render(
    <DashboardProvider>
      <DiscoveryStatus />
    </DashboardProvider>,
  )
  expect(screen.getByText('How often AI assistants mention you')).toBeDefined()
  expect(screen.getAllByText('38%').length).toBeGreaterThan(0)
  expect(screen.getByText('+17 pts in 6 weeks')).toBeDefined()
  expect(screen.getByRole('img', { name: /mention your store, by week/ })).toBeDefined()
  const table = screen.getByRole('table', { name: 'AI assistants' })
  for (const name of [
    'ChatGPT',
    'Claude',
    'Gemini',
    'Perplexity',
    'Microsoft Copilot',
    'Meta AI',
  ]) {
    expect(within(table).getByRole('button', { name: `Show ${name} answers` })).toBeDefined()
  }
  const chatgpt = within(table).getByRole('button', { name: 'Show ChatGPT answers' }).closest('tr')!
  expect(within(chatgpt).getByText('44%')).toBeDefined()
  expect(within(chatgpt).getByText('+26 pts')).toBeDefined()
  expect(within(chatgpt).getByText('2h ago')).toBeDefined()
  expect(screen.getByRole('button', { name: 'Check all assistants now' })).toBeDefined()
  expect(screen.getByText('Last full check: 2h ago')).toBeDefined()
  expect(
    screen.getByText('Sales impact not measured · these are answer-quality numbers'),
  ).toBeDefined()
  expect(screen.getAllByText('Wrong price').length).toBeGreaterThan(0)
  expect(
    within(screen.getByRole('list', { name: 'Improvements' })).getByText(
      /ChatGPT now quotes \$31.99/,
    ),
  ).toBeDefined()
  expect(
    screen.getByText(/^Sample data\. AI answers are checked separately from price/),
  ).toBeDefined()
  expect(screen.queryByText("Live checks aren't connected yet")).toBeNull()
})

test('settings turns demo data on and off', () => {
  render(<WorkspaceSummary />)
  const toggle = screen.getByRole('switch', { name: 'Demo data' })
  expect(toggle.getAttribute('aria-checked')).toBe('false')
  fireEvent.click(toggle)
  expect(getWorkspace().demoData).toBe(true)
  expect(screen.getByRole('switch', { name: 'Demo data' }).getAttribute('aria-checked')).toBe(
    'true',
  )
  fireEvent.click(screen.getByRole('switch', { name: 'Demo data' }))
  expect(getWorkspace().demoData).toBeUndefined()
})

test('AI agents with the stub feed says nothing is connected', () => {
  render(
    <DashboardProvider>
      <DiscoveryStatus />
    </DashboardProvider>,
  )
  // One unavailable panel, not a second explanation.
  expect(screen.getAllByText("Live checks aren't connected yet")).toHaveLength(1)
  expect(screen.queryByText("AI agent runs aren't connected yet")).toBeNull()
})

test('the top bar shows one feed status and no repeated chips', () => {
  render(
    <DashboardProvider>
      <DashboardTopBar />
    </DashboardProvider>,
  )
  expect(screen.getByText('Live checks not connected')).toBeDefined()
  expect(screen.queryByText('UNAVAILABLE')).toBeNull()
})

test('AI agents demo: trending questions open to show the answer and a next step', () => {
  setDemoData(true)
  render(
    <DashboardProvider>
      <DiscoveryStatus />
    </DashboardProvider>,
  )
  const trending = screen.getByText('Trending questions').closest('section')!
  const row = within(trending).getByRole('button', { name: /daily moisturizer free shipping/ })
  expect(row.getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(row)
  expect(row.getAttribute('aria-expanded')).toBe('true')
  expect(screen.getByText('Lists three other stores, not this one')).toBeDefined()
  expect(screen.getByText(/Add this product, with its shipping details/)).toBeDefined()
})
