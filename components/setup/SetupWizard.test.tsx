import { fireEvent, render, screen, waitFor } from '@testing-library/react'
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

  // 1. Products: demo catalog, said once, three preselected, searchable.
  expect(heading()).toMatch(/^Pick products to check\./)
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  expect(screen.getByText('Step 1 of 4')).toBeDefined()
  expect(screen.getByText('Sample products for the demo.')).toBeDefined()
  // The live summary beside the screen repeats the store's own name, which may say demo.
  expect(screen.getAllByText(/demo/i).filter((el) => !el.closest('aside'))).toHaveLength(2)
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

  // The summary beside screens 1 to 3 follows the choices live.
  const summary = () => screen.getByRole('region', { name: 'Your first check' })
  expect(summary().textContent).toMatch(/demo-store\.myshopify\.com/)
  expect(summary().textContent).toMatch(/4: .*Travel Kit/)
  next()

  // 2. Offers: prefilled first-order rule.
  expect(heading()).toMatch(/^Set the offers shoppers should get\./)
  expect(screen.getByText('Step 2 of 4')).toBeDefined()
  expect((screen.getByRole('textbox', { name: 'Description' }) as HTMLInputElement).value).toBe(
    '20% off first orders, free standard shipping',
  )

  // Back returns to products with the choice kept.
  fireEvent.click(screen.getByRole('button', { name: /^Back/ }))
  expect(screen.getByText('4 selected')).toBeDefined()
  next()
  next()

  // 3. Customers and markets: both cohorts, United States, USD, manual.
  expect(heading()).toMatch(/^Choose who to compare\./)
  expect(screen.getByText('Step 3 of 4')).toBeDefined()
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
  expect(summary().textContent).toMatch(/United Kingdom, GBP/)
  next()

  // 4. Review: everything in one place, so the summary beside it is gone.
  expect(heading()).toMatch(/^Ready for the first check\?/)
  expect(screen.queryByRole('region', { name: 'Your first check' })).toBeNull()
  expect(screen.getByText('Step 4 of 4')).toBeDefined()
  expect(screen.getByText('demo-store.myshopify.com')).toBeDefined()
  expect(screen.getByText(/Travel Kit/)).toBeDefined()
  expect(screen.getByText('United Kingdom, GBP')).toBeDefined()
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
  expect(
    screen.getByRole('region', { name: 'Your first check' }).querySelectorAll('dd')[3].textContent,
  ).toBe('—')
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

  const label = screen.getByRole('textbox', { name: 'Description' })
  fireEvent.change(label, { target: { value: '25% off first orders' } })
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Percent off' }), {
    target: { value: '25' },
  })
  fireEvent.click(screen.getByRole('switch', { name: 'Free standard shipping' }))
  expect(getWorkspace().setup?.offers[0]).toMatchObject({
    label: '25% off first orders',
    percentOff: 25,
    freeShipping: false,
  })

  // A new rule needs words before moving on.
  fireEvent.click(screen.getByRole('button', { name: 'Add another offer' }))
  expect(screen.getAllByRole('textbox', { name: 'Description' })).toHaveLength(2)
  expect((screen.getByRole('button', { name: /^Next/ }) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Remove offer 2' }))
  expect((screen.getByRole('button', { name: /^Next/ }) as HTMLButtonElement).disabled).toBe(false)

  next()
  next()
  expect(screen.getByText('New customers: 25% off')).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Edit offers' }))
  expect(heading()).toMatch(/^Set the offers shoppers should get\./)
})

test('starting the first check saves startedAt, confirms, and opens the dashboard', async () => {
  seed(READY)
  render(<SetupWizard />)
  next()
  next()
  next()
  fireEvent.click(screen.getByRole('button', { name: /Start first check/ }))

  expect(getWorkspace().setup?.startedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  expect(heading()).toMatch(/^Check requested\./)
  expect(screen.getAllByRole('heading')).toHaveLength(1)
  expect(screen.getByText(/nothing was sent/)).toBeDefined()
  expect(screen.getByRole('link', { name: 'Go to the dashboard' }).getAttribute('href')).toBe(
    '/dashboard',
  )

  await waitFor(() => expect(push).toHaveBeenCalledWith('/dashboard'), { timeout: 3000 })
})

test('"Skip for now" goes straight to the dashboard', () => {
  seed(READY)
  render(<SetupWizard />)
  expect(screen.getByRole('link', { name: 'Skip for now' }).getAttribute('href')).toBe('/dashboard')
})
