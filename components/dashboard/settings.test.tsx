import { render, screen, within } from '@testing-library/react'
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'

import { DashboardProvider } from './DashboardProvider'
import { DashboardTopBar } from './DashboardTopBar'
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
  const connections = screen.getByRole('region', { name: 'Connections' })
  expect(within(connections).getByText('rivera-ceramics.myshopify.com')).toBeDefined()
  expect(within(connections).getByText('Demo connection')).toBeDefined()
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

test('AI visibility shows the reported discovery coverage and invents no results', () => {
  renderWithCase(<DiscoveryStatus />)
  expect(screen.getByText('No AI visibility results yet')).toBeDefined()
  expect(screen.getByText('out of scope')).toBeDefined()
  expect(screen.getByRole('link', { name: /Shopify merchant/ }).getAttribute('href')).toBe(
    '/dashboard/cases/shopify-mugs',
  )
})

test('AI visibility with the stub feed says nothing is connected', () => {
  render(
    <DashboardProvider>
      <DiscoveryStatus />
    </DashboardProvider>,
  )
  expect(screen.getByText(/Live checks aren’t connected yet/)).toBeDefined()
})
