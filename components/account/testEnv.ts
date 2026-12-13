import { vi } from 'vitest'

/** jsdom has no layout, observers or canvas; PixelField (inside OnboardingShell) needs them. */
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
}

/**
 * An in-memory localStorage. Recent Node versions ship their own `localStorage` global, which
 * shadows jsdom's and has no working methods unless Node is started with a storage file.
 */
export function stubLocalStorage() {
  const data = new Map<string, string>()
  const storage: Storage = {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, String(value)),
  }
  vi.stubGlobal('localStorage', storage)
  Object.defineProperty(window, 'localStorage', { value: storage, configurable: true })
}
