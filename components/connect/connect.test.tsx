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
  // jsdom has no layout, observers or canvas; the pixel fields only need them to animate.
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
  vi.stubGlobal('matchMedia', () => ({ matches: reducedMotion }))
  HTMLCanvasElement.prototype.getContext = () => null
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
  fireEvent.click(screen.getByRole('button', { name: /Continue to Shopify/ }))
}

test('the chooser shows all five platforms, each labeled as a demo connection', () => {
  render(<ConnectPage />)
  expect(screen.getByRole('heading', { level: 1, name: /^Where does your store live\?/ }))
  for (const p of PLATFORMS) {
    expect(screen.getByRole('heading', { level: 2, name: p.name })).toBeDefined()
    expect(screen.getByRole('link', { name: new RegExp(`${p.name}$`) }).getAttribute('href')).toBe(
      `/connect/${p.id}`,
    )
  }
  // One label beside the stepper, one on every card.
  expect(screen.getAllByText('Demo connection')).toHaveLength(1 + PLATFORMS.length)
  expect(screen.getAllByText('Limits')).toHaveLength(PLATFORMS.length)
})

test('connecting Shopify walks review, hand-off and checklist, then saves a demo connection', () => {
  vi.useFakeTimers()
  startShopify()
  expect(screen.getByRole('heading', { level: 1, name: /Waiting for Shopify approval/ }))
  expect(getWorkspace().connections).toHaveLength(0)

  fireEvent.click(screen.getByRole('button', { name: 'Approve (demo)' }))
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
  expect(screen.getByRole('heading', { level: 1, name: /Shopify is connected/ }))
  expect(screen.getByText('None')).toBeDefined()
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
  fireEvent.click(screen.getByRole('button', { name: 'Approve (demo)' }))
  expect(getWorkspace().connections[0]?.status).toBe('connected')
  expect(screen.getByRole('heading', { level: 1, name: /Shopify is connected/ }))
})

test('denying records a cancelled try and offers to try again', () => {
  startShopify()
  fireEvent.click(screen.getByRole('button', { name: 'Deny (demo)' }))
  expect(screen.getByRole('heading', { level: 2, name: /You cancelled the connection/ }))
  expect(getWorkspace().connections[0]?.status).toBe('cancelled')

  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(screen.getByLabelText('Store address')).toBeDefined()
})

test('a failed connection says Parity reports nothing about the store', () => {
  startShopify()
  fireEvent.click(screen.getByRole('button', { name: 'Simulate a failed connection' }))
  expect(screen.getByText(/reports nothing about this store/)).toBeDefined()
  expect(getWorkspace().connections[0]?.status).toBe('failed')
})

test('a malformed address is caught before the hand-off', () => {
  render(<ConnectFlow platformId="github" />)
  fireEvent.change(screen.getByLabelText('Repository'), { target: { value: 'not a repo' } })
  fireEvent.click(screen.getByRole('button', { name: /Continue to GitHub/ }))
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

test('a connected card can simulate expiry and then offers Reconnect', () => {
  act(() => upsertConnection(connected('wix')))
  render(<ConnectChooser />)
  expect(screen.getByText('wix-store')).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Simulate an expired connection' }))
  expect(getWorkspace().connections[0]?.status).toBe('expired')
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
