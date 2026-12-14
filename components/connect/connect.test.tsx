import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'

import ConnectPage from '@/app/connect/page'
import { PLATFORMS } from '@/lib/onboarding/platforms'
import {
  getWorkspace,
  setAccount,
  upsertConnection,
  type Connection,
} from '@/lib/onboarding/workspace'

import { ConnectChooser } from './ConnectChooser'
import { ConnectFlow } from './ConnectFlow'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => '/connect',
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
}))

let reducedMotion = false

beforeAll(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: reducedMotion }))
  // Node 25 ships its own (file-less) localStorage that shadows jsdom's; use a plain in-memory one.
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() {
      return store.size
    },
  })
})

beforeEach(() => {
  window.localStorage.clear()
  reducedMotion = false
  setAccount({
    name: 'Ada',
    email: 'ada@example.com',
    storeName: 'Luma Botanics',
    kind: 'demo',
    createdAt: '2026-12-13T00:00:00.000Z',
  })
})

afterEach(() => {
  vi.useRealTimers()
})

const connected = (platform: Connection['platform']): Connection => ({
  platform,
  status: 'connected',
  displayName: `${platform}-store`,
  reads: ['Products'],
  connectedAt: '2026-12-13T00:00:00.000Z',
  demo: true,
})

function startShopify(address = 'luma-botanics') {
  render(<ConnectFlow platformId="shopify" />)
  fireEvent.change(screen.getByLabelText('Store address'), { target: { value: address } })
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
}

test('the chooser shows all five platforms under one demo label', () => {
  render(<ConnectPage />)
  expect(screen.getByRole('heading', { level: 1, name: /^Connect your store\./ }))
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  for (const p of PLATFORMS) {
    expect(screen.getByRole('heading', { level: 2, name: p.name })).toBeDefined()
    expect(screen.getByRole('link', { name: new RegExp(`${p.name}$`) }).getAttribute('href')).toBe(
      `/connect/${p.id}`,
    )
  }
  // One label beside the stepper; the cards carry no chips and no reads or limits lists.
  expect(screen.getAllByText('Demo connection')).toHaveLength(1)
  expect(screen.queryByText('Products and variants')).toBeNull()
})

test('connecting Shopify walks review, hand-off and checklist, then saves a demo connection', () => {
  vi.useFakeTimers()
  render(<ConnectFlow platformId="shopify" />)
  expect(screen.getByRole('heading', { level: 2, name: 'Parity reads' }))
  expect(screen.getByText('Products and variants')).toBeDefined()
  expect(screen.getByText('Places orders')).toBeDefined()
  fireEvent.change(screen.getByLabelText('Store address'), { target: { value: 'luma-botanics' } })
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
  expect(screen.getByRole('heading', { level: 1, name: /Waiting for Shopify/ }))
  expect(screen.getByText(/Nothing opens Shopify in this demo/)).toBeDefined()
  expect(screen.getByText('luma-botanics.myshopify.com')).toBeDefined()
  expect(getWorkspace().connections).toHaveLength(0)

  fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
  expect(screen.getByRole('list', { name: 'Connection progress' })).toBeDefined()
  expect(getWorkspace().connections).toHaveLength(0)

  act(() => {
    vi.advanceTimersByTime(3000)
  })
  const [c] = getWorkspace().connections
  expect(c).toMatchObject({
    platform: 'shopify',
    status: 'connected',
    displayName: 'luma-botanics.myshopify.com',
    reads: ['Products and variants', 'Prices and discounts', 'Cart quotes'],
    demo: true,
  })
  expect(c?.expiresAt).toBeDefined()
  expect(screen.getByRole('heading', { level: 1, name: /Shopify connected/ }))
  expect(screen.getByText('luma-botanics.myshopify.com')).toBeDefined()
  expect(screen.getByRole('link', { name: /Continue to setup/ }).getAttribute('href')).toBe(
    '/setup',
  )
  expect(screen.getByRole('link', { name: 'Connect another platform' }).getAttribute('href')).toBe(
    '/connect',
  )
})

test('with reduced motion the connection completes without the animation', () => {
  reducedMotion = true
  startShopify('luma.myshopify.com')
  fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
  expect(getWorkspace().connections[0]?.status).toBe('connected')
  expect(screen.getByRole('heading', { level: 1, name: /Shopify connected/ }))
})

test('denying records a cancelled try and offers to try again', () => {
  startShopify()
  fireEvent.click(screen.getByRole('button', { name: 'Deny' }))
  expect(screen.getByRole('heading', { level: 1, name: /Connection cancelled/ }))
  expect(getWorkspace().connections[0]?.status).toBe('cancelled')

  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(screen.getByLabelText('Store address')).toBeDefined()
})

test('a failed connection says Parity reports nothing about the store', () => {
  startShopify()
  fireEvent.click(screen.getByRole('button', { name: 'Simulate a failure' }))
  expect(screen.getByText(/reports nothing about a store/)).toBeDefined()
  expect(getWorkspace().connections[0]?.status).toBe('failed')
})

test('a malformed address is caught before the hand-off', () => {
  render(<ConnectFlow platformId="github" />)
  fireEvent.change(screen.getByLabelText('Repository'), { target: { value: 'not a repo' } })
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
  expect(screen.getByText(/owner\/repo form/)).toBeDefined()
  expect(screen.getByLabelText('Repository').getAttribute('aria-invalid')).toBe('true')
})

test('continue stays disabled until a store or public URL is connected', () => {
  render(<ConnectChooser />)
  const button = () => screen.getByRole('button', { name: /Continue to setup/ })
  expect((button() as HTMLButtonElement).disabled).toBe(true)

  act(() => upsertConnection(connected('github')))
  expect((button() as HTMLButtonElement).disabled).toBe(true)
  expect(screen.getByText(/GitHub alone has no store to check/)).toBeDefined()

  act(() => upsertConnection(connected('shopify')))
  expect(screen.getByRole('link', { name: /Continue to setup/ }).getAttribute('href')).toBe(
    '/setup',
  )
})

test('a connected card shows the store name, and expiry turns it into Reconnect', () => {
  act(() => upsertConnection(connected('wix')))
  const chooser = render(<ConnectChooser />)
  expect(screen.getByRole('link', { name: 'Manage Wix connection' }).textContent).toBe('wix-store')
  expect(screen.queryByRole('link', { name: 'Connect Wix' })).toBeNull()
  chooser.unmount()

  const flow = render(<ConnectFlow platformId="wix" />)
  fireEvent.click(screen.getByRole('button', { name: 'Simulate expiry' }))
  expect(getWorkspace().connections[0]?.status).toBe('expired')
  expect(screen.getByText(/Access to wix-store expired/)).toBeDefined()
  flow.unmount()

  render(<ConnectChooser />)
  expect(screen.getByText('Expired')).toBeDefined()
  expect(screen.getByRole('link', { name: 'Reconnect Wix' }).getAttribute('href')).toBe(
    '/connect/wix',
  )
})

test('a real connect URL replaces the demo flow', () => {
  const url = 'https://auth.example.test/shopify/start'
  const platforms = PLATFORMS.map((p) => (p.id === 'shopify' ? { ...p, connectUrl: url } : p))
  render(<ConnectChooser platforms={platforms} />)
  expect(screen.getByRole('link', { name: 'Connect Shopify' }).getAttribute('href')).toBe(url)
  expect(screen.getByRole('link', { name: 'Connect Wix' }).getAttribute('href')).toBe(
    '/connect/wix',
  )
})

test('without an account the page points to sign up instead of redirecting', () => {
  window.localStorage.clear()
  render(<ConnectChooser />)
  expect(screen.getByRole('link', { name: 'Go to sign up' }).getAttribute('href')).toBe('/signup')
})

test('"Skip for now" goes straight to the dashboard', () => {
  render(<ConnectChooser />)
  expect(screen.getByRole('link', { name: 'Skip for now' }).getAttribute('href')).toBe('/dashboard')
})
