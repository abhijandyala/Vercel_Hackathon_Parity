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
  /** One line under the name. */
  tagline: string
  /** What Parity would read, in plain words. */
  reads: string[]
  /** What it cannot do, shown before connecting. */
  limits: string[]
  /** Real OAuth start URL from Person 3; empty means demo connection. */
  connectUrl: string
}

export const PLATFORMS: readonly Platform[] = [
  {
    id: 'shopify',
    name: 'Shopify',
    kind: 'store',
    tagline: 'Products, prices, discounts and the cart quote.',
    reads: ['Products and variants', 'Prices and discounts', 'Cart quotes'],
    limits: ['Never places orders', 'Never changes your live store'],
    connectUrl: '',
  },
  {
    id: 'wix',
    name: 'Wix',
    kind: 'store',
    tagline: 'Products, prices and coupons.',
    reads: ['Products', 'Prices and coupons'],
    limits: ['Never places orders', 'Never changes your live store', 'No cart quotes yet'],
    connectUrl: '',
  },
  {
    id: 'squarespace',
    name: 'Squarespace',
    kind: 'store',
    tagline: 'Products and prices.',
    reads: ['Products', 'Prices'],
    limits: ['Never places orders', 'Never changes your live store', 'No discounts or carts yet'],
    connectUrl: '',
  },
  {
    id: 'github',
    name: 'GitHub',
    kind: 'source',
    tagline: 'Your storefront code, so a fix can be proposed on a preview.',
    reads: ['One repository you choose'],
    limits: ['Proposes changes on a preview branch only', 'Gives no access to your store'],
    connectUrl: '',
  },
  {
    id: 'public_url',
    name: 'Public URL',
    kind: 'public',
    tagline: 'Any public storefront. No account needed.',
    reads: ['Public product pages'],
    limits: ['Read only', 'Cannot check carts or private rules'],
    connectUrl: '',
  },
]

export function platformById(id: string): Platform | undefined {
  return PLATFORMS.find((p) => p.id === id)
}
