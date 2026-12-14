/**
 * Test-only helpers: a DashboardProvider fed by the shared sample fixture. The product UI shows
 * the live feed, or labeled sample data only after the merchant turns on the demo store.
 */
import { render } from '@testing-library/react'
import { vi } from 'vitest'

import { LUMA_01_CASE_ID, inOrder } from '@/fixtures/luma-01'
import { createFixtureFeed } from '@/lib/feed/feed'

import { DashboardProvider } from './DashboardProvider'

export function stubBrowser() {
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
  // Node's own experimental localStorage can shadow jsdom's; the workspace needs a working one.
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
    key: (i: number) => [...data.keys()][i] ?? null,
    get length() {
      return data.size
    },
  } satisfies Storage)
}

export const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

/** Renders `ui` inside a provider fed the sample messages with these numbers (1–10). */
export function renderWithCase(ui: React.ReactNode, numbers: number[] = ALL) {
  const events = inOrder(...numbers)
  const feed = createFixtureFeed(events)

  return {
    feed,
    ...render(
      <DashboardProvider feed={feed} caseId={LUMA_01_CASE_ID} initial={events}>
        {ui}
      </DashboardProvider>,
    ),
  }
}
