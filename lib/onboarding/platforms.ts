/**
 * The platforms a merchant can connect, in one place.
 *
 * `connectUrl` is empty today: connections are UI only (docs/phases/dashboard-plan.md). When
 * Person 3 ships a real OAuth start URL for a platform, put it here and the UI uses it.
 * Phase 5–6 owns the wording; other phases only read this list.
 */
import type { PlatformId } from './workspace'

export type Platform = {
  id: PlatformId
  name: string
  kind: 'store' | 'source' | 'public'
  /** One short line under the name (eight words at most). */
  tagline: string
  /** What Parity would read, in plain words. */
  reads: string[]
  /** Real OAuth start URL from Person 3; empty means demo connection. */
  connectUrl: string
}

export const PLATFORMS: readonly Platform[] = [
  {
    id: 'shopify',
    name: 'Shopify',
    kind: 'store',
    tagline: 'Products, prices, discounts and cart quotes.',
    reads: ['Products and variants', 'Prices and discounts', 'Cart quotes'],
    connectUrl: '',
  },
  {
    id: 'wix',
    name: 'Wix',
    kind: 'store',
    tagline: 'Products, prices and coupons.',
    reads: ['Products', 'Prices and coupons'],
    connectUrl: '',
  },
  {
    id: 'squarespace',
    name: 'Squarespace',
    kind: 'store',
    tagline: 'Products and prices.',
    reads: ['Products', 'Prices'],
    connectUrl: '',
  },
  {
    id: 'github',
    name: 'GitHub',
    kind: 'source',
    tagline: 'Optional. Fixes proposed as code.',
    reads: ['One repository you choose'],
    connectUrl: '',
  },
  {
    id: 'public_url',
    name: 'Public URL',
    kind: 'public',
    tagline: 'Any public product page.',
    reads: ['Public product pages'],
    connectUrl: '',
  },
]

export function platformById(id: string): Platform | undefined {
  return PLATFORMS.find((p) => p.id === id)
}
