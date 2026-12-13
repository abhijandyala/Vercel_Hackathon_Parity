import { describe, expect, test } from 'vitest'

import { runRequestedData } from '@/lib/contract/schemas'

import { buildRunRequest, offerSnapshot } from './runRequest'
import type { Connection, OfferRule, Workspace } from './workspace'

const shopify: Connection = {
  platform: 'shopify',
  status: 'connected',
  displayName: 'demo-store.myshopify.com',
  reads: ['Products and variants'],
  connectedAt: '2026-12-13T10:00:00Z',
  demo: true,
}

const firstOrder: OfferRule = {
  id: 'offer-1',
  label: '20% off first orders, free standard shipping',
  appliesTo: 'new',
  percentOff: 20,
  freeShipping: true,
}

function workspace(overrides: Partial<Workspace> = {}): Workspace {
  return {
    account: {
      name: 'Sam',
      email: 'sam@example.com',
      storeName: 'Demo Store',
      kind: 'demo',
      createdAt: '2026-12-13T09:00:00Z',
    },
    connections: [shopify],
    setup: {
      products: [
        { id: 'daily-moisturizer-100ml', name: 'Daily Moisturizer 100 ml' },
        { id: 'holiday-gift-set', name: 'Holiday Gift Set' },
      ],
      offers: [firstOrder],
      cohorts: ['new', 'returning'],
      market: 'US',
      currency: 'USD',
      schedule: 'manual',
    },
    ...overrides,
  }
}

describe('buildRunRequest', () => {
  test('builds run.requested data that the shared contract accepts', () => {
    const data = buildRunRequest(workspace())
    expect(runRequestedData.safeParse(data).success).toBe(true)
    expect(data).toEqual({
      store_ref: 'shopify:demo-store.myshopify.com',
      scenario: 'holiday_offer',
      variant: 'daily-moisturizer-100ml',
      market: 'US',
      currency: 'USD',
      quantity: 1,
      cohort: ['new', 'returning'],
      target_revision: 'live',
      permission_ref: 'shopify:read-only',
      snapshot: offerSnapshot([firstOrder]),
    })
    expect(data?.snapshot).toMatch(/^OFFERS-[0-9A-Z]+$/)
  })

  test('uses the first connected store, not a source or a failed connection', () => {
    const data = buildRunRequest(
      workspace({
        connections: [
          { ...shopify, platform: 'github', displayName: 'acme/storefront' },
          { ...shopify, platform: 'wix', displayName: 'broken', status: 'failed' },
          { ...shopify, platform: 'squarespace', displayName: 'acme.squarespace.com' },
        ],
      }),
    )
    expect(data?.store_ref).toBe('squarespace:acme.squarespace.com')
    expect(data?.permission_ref).toBe('squarespace:read-only')
  })

  test('returns null without a setup, a connection, a product or a cohort', () => {
    expect(buildRunRequest(workspace({ setup: undefined }))).toBeNull()
    expect(buildRunRequest(workspace({ connections: [] }))).toBeNull()
    const base = workspace().setup!
    expect(buildRunRequest(workspace({ setup: { ...base, products: [] } }))).toBeNull()
    expect(buildRunRequest(workspace({ setup: { ...base, cohorts: [] } }))).toBeNull()
  })
})

describe('offerSnapshot', () => {
  test('is stable for the same offers, whatever their ids or order', () => {
    const other: OfferRule = { id: 'offer-2', label: 'Free shipping', appliesTo: 'everyone' }
    const a = offerSnapshot([firstOrder, other])
    expect(offerSnapshot([firstOrder, other])).toBe(a)
    expect(
      offerSnapshot([
        { ...other, id: 'x' },
        { ...firstOrder, id: 'y' },
      ]),
    ).toBe(a)
  })

  test('changes when what a shopper should get changes', () => {
    const a = offerSnapshot([firstOrder])
    expect(offerSnapshot([{ ...firstOrder, percentOff: 15 }])).not.toBe(a)
    expect(offerSnapshot([{ ...firstOrder, appliesTo: 'everyone' }])).not.toBe(a)
    expect(offerSnapshot([{ ...firstOrder, freeShipping: false }])).not.toBe(a)
    expect(offerSnapshot([{ ...firstOrder, label: '25% off first orders' }])).not.toBe(a)
  })
})
