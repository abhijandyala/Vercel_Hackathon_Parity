/**
 * The merchant's workspace, kept in this browser for today's demo (no server, no passwords).
 *
 * Shared by every onboarding step and the dashboard. Each step writes only its own slice:
 * - Phase 4 (account)  → `account`
 * - Phase 5–6 (connect) → `connections`
 * - Phase 7 (setup)    → `setup`
 * Read it in components with `useWorkspace()`; write with the `set…` functions below.
 */
import { useSyncExternalStore } from 'react'

export type Account = {
  name: string
  email: string
  storeName: string
  /** `demo`: a demo account kept in this browser. `guest`: "Try without an account". */
  kind: 'demo' | 'guest'
  createdAt: string
}

export type PlatformId = 'shopify' | 'wix' | 'squarespace' | 'github' | 'public_url'

export type ConnectionStatus = 'connected' | 'failed' | 'expired' | 'cancelled'

export type Connection = {
  platform: PlatformId
  status: ConnectionStatus
  /** What the platform calls the store or repository, e.g. "luma-botanics.myshopify.com". */
  displayName: string
  /** Plain-language reads granted, e.g. "Products and prices". Writes are never granted. */
  reads: string[]
  connectedAt: string
  expiresAt?: string
  /** Always true today: the UI is real, the connection behind it is not (see the plan). */
  demo: true
}

export type OfferRule = {
  id: string
  /** Plain language, confirmed by the merchant, e.g. "20% off first orders". */
  label: string
  appliesTo: 'new' | 'returning' | 'everyone'
  percentOff?: number
  freeShipping?: boolean
}

export type Setup = {
  products: { id: string; name: string }[]
  offers: OfferRule[]
  cohorts: ('new' | 'returning')[]
  market: string
  currency: string
  schedule: 'manual' | 'daily'
  /** Set when the merchant pressed "Start first check". */
  startedAt?: string
}

export type Workspace = {
  account?: Account
  /** A demo account that signed out, kept so signing in with its email restores it. */
  signedOutAccount?: Account
  connections: Connection[]
  setup?: Setup
  /** "Use demo store": the dashboard shows labeled sample data instead of the live feed. */
  demoData?: boolean
}

const KEY = 'parity.workspace.v1'
const EMPTY: Workspace = { connections: [] }
const listeners = new Set<() => void>()
let cached: { raw: string | null; value: Workspace } | undefined

function read(): Workspace {
  if (typeof window === 'undefined') {
    return EMPTY
  }
  const raw = window.localStorage.getItem(KEY)
  if (cached && cached.raw === raw) {
    return cached.value
  }
  let value = EMPTY
  try {
    value = raw ? { ...EMPTY, ...(JSON.parse(raw) as Workspace) } : EMPTY
  } catch {
    value = EMPTY
  }
  cached = { raw, value }

  return value
}

function write(next: Workspace) {
  window.localStorage.setItem(KEY, JSON.stringify(next))
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => e.key === KEY && listener()
  window.addEventListener('storage', onStorage)

  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

/** The workspace, or the empty one during server render and before hydration. */
export function useWorkspace(): Workspace {
  return useSyncExternalStore(subscribe, read, () => EMPTY)
}

export function getWorkspace(): Workspace {
  return read()
}

export function setAccount(account: Account | undefined) {
  write({ ...read(), account })
}

/** Adds or replaces the connection for one platform. */
export function upsertConnection(connection: Connection) {
  const rest = read().connections.filter((c) => c.platform !== connection.platform)
  write({ ...read(), connections: [...rest, connection] })
}

export function removeConnection(platform: PlatformId) {
  write({ ...read(), connections: read().connections.filter((c) => c.platform !== platform) })
}

export function setSetup(setup: Setup | undefined) {
  write({ ...read(), setup })
}

/** Turns the dashboard's labeled sample data on or off. */
export function setDemoData(on: boolean) {
  write({ ...read(), demoData: on || undefined })
}

/**
 * Signs out but remembers a demo account (and its connections and setup), so signing in with the
 * same email picks up where the merchant left off. A guest has nothing to come back to.
 */
export function signOut() {
  const ws = read()
  if (ws.account?.kind !== 'demo') {
    resetWorkspace()
    return
  }
  write({ ...ws, account: undefined, signedOutAccount: ws.account })
}

/** Signs a remembered demo account back in. Returns the workspace, or undefined if no match. */
export function signIn(email: string): Workspace | undefined {
  const ws = read()
  const match = [ws.account, ws.signedOutAccount].find(
    (a) => a?.email && a.email.toLowerCase() === email.trim().toLowerCase(),
  )
  if (!match) {
    return undefined
  }
  const next = { ...ws, account: match, signedOutAccount: undefined }
  write(next)

  return next
}

/** Forgets everything this browser holds. */
export function resetWorkspace() {
  window.localStorage.removeItem(KEY)
  listeners.forEach((l) => l())
}

/** Where a merchant should be sent next, so a returning user skips finished steps. */
export function nextStep(ws: Workspace): '/signup' | '/connect' | '/setup' | '/dashboard' {
  if (!ws.account) {
    return '/signup'
  }
  if (!ws.connections.some((c) => c.status === 'connected')) {
    return '/connect'
  }
  if (!ws.setup?.startedAt) {
    return '/setup'
  }

  return '/dashboard'
}
