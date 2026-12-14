/**
 * Connection wording and helpers that only the connect screens need (Phases 5–6).
 * The platform list itself lives in `lib/onboarding/platforms.ts`.
 */
import type { Platform } from '@/lib/onboarding/platforms'
import type { Connection, PlatformId } from '@/lib/onboarding/workspace'

/** Days a demo connection lasts before it asks to reconnect. Public URLs have no account to expire. */
export const EXPIRY_DAYS = 30

type Copy = {
  /** Label and placeholder for the one address the merchant types. */
  field: string
  placeholder: string
  hint: string
  /** What Parity never does with this connection, shown once on the review step. */
  never: string[]
  /** The connecting checklist, in order. */
  steps: [string, string, string]
}

export const COPY: Record<PlatformId, Copy> = {
  shopify: {
    field: 'Store address',
    placeholder: 'your-store.myshopify.com',
    hint: 'Your .myshopify.com address or the store name.',
    never: ['Places orders', 'Changes your store', 'Asks for a password or key'],
    steps: ['Authorized', 'Access checked', 'Products read'],
  },
  wix: {
    field: 'Site URL',
    placeholder: 'www.your-store.com',
    hint: 'The address shoppers visit.',
    never: ['Places orders', 'Changes your store', 'Asks for a password or key'],
    steps: ['Authorized', 'Access checked', 'Products read'],
  },
  squarespace: {
    field: 'Site URL',
    placeholder: 'your-store.squarespace.com',
    hint: 'Your .squarespace.com address or your own domain.',
    never: ['Places orders', 'Changes your store', 'Asks for a password or key'],
    steps: ['Authorized', 'Access checked', 'Products read'],
  },
  github: {
    field: 'Repository',
    placeholder: 'owner/repo',
    hint: 'The repository behind your storefront.',
    never: ['Pushes to your main branch', 'Merges anything', 'Asks for a password or token'],
    steps: ['Authorized', 'Access checked', 'Repository read'],
  },
  public_url: {
    field: 'Store or product page URL',
    placeholder: 'https://www.your-store.com/products/…',
    hint: 'Any page shoppers can open without signing in.',
    never: ['Signs in anywhere', 'Adds to carts or orders', 'Reads pages behind a login'],
    steps: ['Page reached', 'Reading allowed', 'Products read'],
  },
}

/**
 * Where "Connect" goes: Person 3's real OAuth start URL when one exists, otherwise Parity's own
 * demo flow.
 */
export function connectHref(platform: Platform): string {
  return platform.connectUrl || `/connect/${platform.id}`
}

/** True for connections that let setup start: a store platform or a public URL. GitHub alone can't. */
export function canStartSetup(connections: Connection[]): boolean {
  return connections.some((c) => c.status === 'connected' && c.platform !== 'github')
}

/**
 * Cleans what the merchant typed into the name Parity shows, or returns an error to show
 * beside the field. Nothing is fetched: this only checks the shape.
 */
export function normalizeAddress(
  id: PlatformId,
  input: string,
): { ok: true; value: string } | { ok: false; error: string } {
  const raw = input.trim()
  if (!raw) {
    return { ok: false, error: `Enter the ${COPY[id].field.toLowerCase()}.` }
  }
  if (id === 'github') {
    const repo = raw.replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').replace(/\/+$/, '')
    return /^[\w.-]+\/[\w.-]+$/.test(repo)
      ? { ok: true, value: repo }
      : { ok: false, error: 'Use the owner/repo form, for example acme/storefront.' }
  }
  const bare = raw
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '')
    .toLowerCase()
  const host = bare.split('/')[0] ?? ''
  if (id === 'shopify' && /^[a-z0-9][a-z0-9-]*$/.test(host) && host === bare) {
    return { ok: true, value: `${host}.myshopify.com` }
  }
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host)) {
    return { ok: false, error: `That doesn't look like an address. Try ${COPY[id].placeholder}` }
  }

  return { ok: true, value: id === 'public_url' ? bare : host }
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}
