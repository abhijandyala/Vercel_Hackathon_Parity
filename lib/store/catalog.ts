/**
 * The Luma Botanics sample catalog (fictional, PRD page 2).
 *
 * Public text never says "fragrance-free": only the product image does. The
 * merchant's approved catalog confirms the attribute. That gap is the separate
 * discovery exercise, and it must not leak into anything a text-only shopper reads.
 */
export const STORE_REF = 'sample:luma'

export type VariantId = 'LUMA-50' | 'LUMA-100' | 'LUMA-200'

export type Variant = {
  id: VariantId
  size_ml: number
  base_cents: number
}

export const VARIANTS: readonly Variant[] = [
  { id: 'LUMA-50', size_ml: 50, base_cents: 2499 },
  { id: 'LUMA-100', size_ml: 100, base_cents: 3999 },
  { id: 'LUMA-200', size_ml: 200, base_cents: 6499 },
]

/** What any shopper, person or software, can read. */
export const PRODUCT = {
  id: 'LUMA-MOISTURIZER',
  brand: 'Luma Botanics',
  name: 'Luma Daily Moisturizer',
  description:
    'A rich everyday cream for dry skin. Softens rough patches and keeps skin comfortable through winter.',
  image: '/sample-store/luma-moisturizer.png',
  image_alt: 'Luma Daily Moisturizer jar with its front label',
} as const

/** Facts the merchant has approved, not published as text. For judges and the verifier only. */
export const APPROVED_ATTRIBUTES = {
  product: PRODUCT.id,
  skin_type: 'dry',
  fragrance_free: true,
  fragrance_free_source: 'Front label in the product image; confirmed in the approved catalog.',
} as const

export function findVariant(id: string): Variant | undefined {
  return VARIANTS.find((v) => v.id === id)
}
