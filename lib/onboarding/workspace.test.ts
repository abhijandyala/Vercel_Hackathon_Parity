import { beforeEach, expect, test, vi } from 'vitest'

import { getWorkspace, nextStep, setAccount, signIn, signOut, upsertConnection } from './workspace'

// Node 25 ships its own localStorage that hides jsdom's; use a plain in-memory one.
beforeEach(() => {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  })
})

const demo = {
  name: 'Ada',
  email: 'ada@example.com',
  storeName: 'Ada Goods',
  kind: 'demo' as const,
  createdAt: '2026-12-13T22:00:00Z',
}

test('signing out keeps a demo account so signing in restores it and its progress', () => {
  setAccount(demo)
  upsertConnection({
    platform: 'shopify',
    status: 'connected',
    displayName: 'ada-goods.myshopify.com',
    reads: ['Products'],
    connectedAt: '2026-12-13T22:01:00Z',
    demo: true,
  })
  signOut()
  expect(getWorkspace().account).toBeUndefined()
  expect(nextStep(getWorkspace())).toBe('/signup')

  expect(signIn('nobody@example.com')).toBeUndefined()
  const back = signIn(' ADA@example.com ')
  expect(back?.account?.email).toBe('ada@example.com')
  expect(nextStep(getWorkspace())).toBe('/setup')
})

test('signing out a guest forgets everything', () => {
  setAccount({ ...demo, kind: 'guest', email: '' })
  signOut()
  expect(getWorkspace()).toEqual({ connections: [] })
})
