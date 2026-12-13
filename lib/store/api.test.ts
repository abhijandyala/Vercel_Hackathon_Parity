// @vitest-environment node
import { describe, expect, test } from 'vitest'

import { GET as getIndex } from '@/app/api/sample-store/route'
import { GET as getCatalog } from '@/app/api/sample-store/catalog/route'
import { POST as postQuote } from '@/app/api/sample-store/quote/route'

const quote = (body: unknown, raw = false) =>
  postQuote(
    new Request('http://localhost/api/sample-store/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: raw ? (body as string) : JSON.stringify(body),
    }),
  )

const newShopper = {
  variant: 'LUMA-100',
  quantity: 1,
  shopper: 'new',
  market: 'US',
  currency: 'USD',
}

describe('sample store API (the agent path)', () => {
  test('the index lists exactly the two allowed actions', async () => {
    const body = await getIndex().json()
    expect(body.revision).toBe('B1')
    expect(body.actions.map((a: { name: string }) => a.name)).toEqual(['get_catalog', 'quote_cart'])
  })

  test('the catalog feed has three sizes and never mentions fragrance', async () => {
    const res = getCatalog()
    const text = await res.text()
    expect(text).not.toMatch(/fragrance/i)
    const body = JSON.parse(text)
    expect(body.products[0].variants.map((v: { id: string }) => v.id)).toEqual([
      'LUMA-50',
      'LUMA-100',
      'LUMA-200',
    ])
  })

  test('B1: the new shopper is quoted $39.99 with no discount (the defect)', async () => {
    const res = await quote(newShopper)
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')
    const body = await res.json()
    expect(body).toMatchObject({ store_ref: 'sample:luma', revision: 'B1', snapshot: 'HOLIDAY-1' })
    expect(body.quoted_at).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/)
    expect(body.quote).toMatchObject({
      base_cents: 3999,
      discount_cents: 0,
      line_cents: 3999,
      shipping_cents: 0,
    })
  })

  test('B1: the returning control is quoted correctly', async () => {
    const body = await (await quote({ ...newShopper, shopper: 'returning' })).json()
    expect(body.quote).toMatchObject({ discount_cents: 0, line_cents: 3999, shipping_cents: 500 })
  })

  test('bad requests get a clear refusal, never a price', async () => {
    expect((await quote('not json', true)).status).toBe(400)
    expect((await quote([1, 2])).status).toBe(400)
    const missing = await quote({ variant: 'LUMA-100' })
    expect(missing.status).toBe(400)
    expect((await missing.json()).detail).toBe('Missing: quantity, shopper, market, currency.')
    const wrong = await quote({ ...newShopper, quantity: '1' })
    expect(wrong.status).toBe(422)
    expect(await wrong.json()).toEqual({ error: 'invalid_quantity' })
    expect(await (await quote({ ...newShopper, market: 'CA' })).json()).toEqual({
      error: 'unsupported_market',
    })
  })
})
