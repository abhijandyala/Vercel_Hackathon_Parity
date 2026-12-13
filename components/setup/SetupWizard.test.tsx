import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'

import { getWorkspace, type Workspace } from '@/lib/onboarding/workspace'

import { SetupWizard } from './SetupWizard'

const { push } = vi.hoisted(() => ({ push: vi.fn() }))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
}))

const KEY = 'parity.workspace.v1'

const READY: Workspace = {
  account: {
    name: 'Sam',
    email: 'sam@example.com',
    storeName: 'Demo Store',
    kind: 'demo',
    createdAt: '2026-12-13T09:00:00Z',
  },
  connections: [
    {
      platform: 'shopify',
      status: 'connected',
      displayName: 'demo-store.myshopify.com',
      reads: ['Products and variants'],
      connectedAt: '2026-12-13T09:05:00Z',
      demo: true,
    },
  ],
}

function seed(ws: Workspace) {
  window.localStorage.setItem(KEY, JSON.stringify(ws))
}

const next = () => fireEvent.click(screen.getByRole('button', { name: /^Next/ }))
const heading = () => screen.getByRole('heading', { level: 1 }).textContent

beforeAll(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  HTMLCanvasElement.prototype.getContext = () => null

  // Node's own experimental localStorage can shadow jsdom's; give the workspace a real one.
  const data = new Map<string, string>()
  const storage: Storage = {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, String(v)),
  }
  Object.defineProperty(window, 'localStorage', { value: storage, configurable: true })
})

beforeEach(() => {
  window.localStorage.clear()
  push.mockClear()
})

afterEach(() => {
  window.localStorage.clear()
})

test('without an account it links to sign up', () => {
  render(<SetupWizard />)
  expect(screen.getByRole('link', { name: 'Create a workspace' }).getAttribute('href')).toBe(
    '/signup',
  )
})

test('without a connected platform it links to connect, without redirecting', () => {
  seed({ ...READY, connections: [{ ...READY.connections[0], status: 'failed' }] })
  render(<SetupWizard />)
  expect(screen.getByRole('link', { name: 'Connect a store' }).getAttribute('href')).toBe(
    '/connect',
  )
  expect(push).not.toHaveBeenCalled()
})

test('walks all four screens, Back works, and progress is saved', () => {
  seed(READY)
  render(<SetupWizard />)

  // 1. Products: demo catalog, labelled, three preselected, searchable.
  expect(heading()).toMatch(/^Which products should Parity check\?/)
  expect(screen.getByText(/1 of 4/)).toBeDefined()
  expect(screen.getByText('Demo catalog')).toBeDefined()
  expect(screen.getByText('3 selected')).toBeDefined()
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search products' }), {
    target: { value: 'serum' },
  })
  expect(screen.getAllByRole('checkbox')).toHaveLength(1)
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search products' }), {
    target: { value: '' },
  })
  fireEvent.click(screen.getByRole('checkbox', { name: /Travel Kit/ }))
  expect(screen.getByText('4 selected')).toBeDefined()
  expect(getWorkspace().setup?.products.map((p) => p.id)).toContain('travel-kit')
  expect(getWorkspace().setup?.startedAt).toBeUndefined()
  next()

  // 2. Offers: prefilled first-order rule.
  expect(heading()).toMatch(/^Which offers should every shopper get\?/)
  expect(screen.getByText(/2 of 4/)).toBeDefined()
  expect((screen.getByRole('textbox', { name: 'In plain words' }) as HTMLInputElement).value).toBe(
    '20% off first orders, free standard shipping',
  )

  // Back returns to products with the choice kept.
  fireEvent.click(screen.getByRole('button', { name: /^Back/ }))
  expect(screen.getByText('4 selected')).toBeDefined()
  next()
  next()

  // 3. Customers and markets: both cohorts, United States, USD, manual.
  expect(screen.getByText(/3 of 4/)).toBeDefined()
  expect(
    (screen.getByRole('checkbox', { name: /New customers/ }) as HTMLInputElement).checked,
  ).toBe(true)
  expect(
    (screen.getByRole('checkbox', { name: /Returning customers/ }) as HTMLInputElement).checked,
  ).toBe(true)
  expect((screen.getByRole('combobox', { name: 'Market' }) as HTMLSelectElement).value).toBe('US')
  expect((screen.getByRole('combobox', { name: 'Currency' }) as HTMLSelectElement).value).toBe(
    'USD',
  )
  fireEvent.change(screen.getByRole('combobox', { name: 'Market' }), { target: { value: 'GB' } })
  expect((screen.getByRole('combobox', { name: 'Currency' }) as HTMLSelectElement).value).toBe(
    'GBP',
  )
  fireEvent.click(screen.getByRole('radio', { name: /Daily/ }))
  next()

  // 4. Review: everything in one place.
  expect(heading()).toMatch(/^Ready for the first check\?/)
  expect(screen.getByText(/4 of 4/)).toBeDefined()
  expect(screen.getByText('Travel Kit')).toBeDefined()
  expect(screen.getByText('United Kingdom')).toBeDefined()
  expect(screen.getByText('GBP')).toBeDefined()
  expect(screen.getByText('Daily')).toBeDefined()
  expect(screen.getByText('New customers and Returning customers')).toBeDefined()

  const saved = getWorkspace().setup
  expect(saved).toMatchObject({ market: 'GB', currency: 'GBP', schedule: 'daily' })
  expect(saved?.startedAt).toBeUndefined()
})

test('at least one customer type is required', () => {
  seed(READY)
  render(<SetupWizard />)
  next()
  next()
  fireEvent.click(screen.getByRole('checkbox', { name: /New customers/ }))
  expect(screen.queryByRole('alert')).toBeNull()
  fireEvent.click(screen.getByRole('checkbox', { name: /Returning customers/ }))
  expect(screen.getByRole('alert').textContent).toMatch(/Choose at least one customer type/)
  expect((screen.getByRole('button', { name: /^Next/ }) as HTMLButtonElement).disabled).toBe(true)

  fireEvent.click(screen.getByRole('checkbox', { name: /Returning customers/ }))
  expect(screen.queryByRole('alert')).toBeNull()
  expect((screen.getByRole('button', { name: /^Next/ }) as HTMLButtonElement).disabled).toBe(false)
  expect(getWorkspace().setup?.cohorts).toEqual(['returning'])
})

test('offers can be edited, added and removed, and the review links back to edit them', () => {
  seed(READY)
  render(<SetupWizard />)
  next()

  const label = screen.getByRole('textbox', { name: 'In plain words' })
  fireEvent.change(label, { target: { value: '25% off first orders' } })
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Percent off' }), {
    target: { value: '25' },
  })
  fireEvent.click(screen.getByRole('switch', { name: 'Free standard shipping' }))
  expect(screen.getByText('New customers: 25% off')).toBeDefined()
  expect(getWorkspace().setup?.offers[0]).toMatchObject({
    label: '25% off first orders',
    percentOff: 25,
    freeShipping: false,
  })

  // A new rule needs words before moving on.
  fireEvent.click(screen.getByRole('button', { name: 'Add another offer' }))
  expect(screen.getAllByRole('textbox', { name: 'In plain words' })).toHaveLength(2)
  expect((screen.getByRole('button', { name: /^Next/ }) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Remove offer 2' }))
  expect((screen.getByRole('button', { name: /^Next/ }) as HTMLButtonElement).disabled).toBe(false)

  next()
  next()
  expect(screen.getByText('25% off first orders')).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Edit offers' }))
  expect(heading()).toMatch(/^Which offers should every shopper get\?/)
})

test('starting the first check saves startedAt, confirms, and opens the dashboard', async () => {
  seed(READY)
  render(<SetupWizard />)
  next()
  next()
  next()
  fireEvent.click(screen.getByRole('button', { name: /Start first check/ }))

  expect(getWorkspace().setup?.startedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  const panel = screen
    .getByRole('heading', { level: 2, name: 'Check requested' })
    .closest('section')
  expect(panel).not.toBeNull()
  expect(within(panel as HTMLElement).getByText('shopify:demo-store.myshopify.com')).toBeDefined()
  expect(within(panel as HTMLElement).getByText(/^OFFERS-/)).toBeDefined()

  await waitFor(() => expect(push).toHaveBeenCalledWith('/dashboard'), { timeout: 3000 })
})
