# Sample store baseline B1 (handoff)

Owner: Person 1. Read this before testing (Person 2) or repairing (Person 3) the sample store.

Luma Botanics is fictional. It has no real products, orders, payments or customer data. Every
page and response says `SAMPLE` and its revision.

## What B1 is

One product, **Luma Daily Moisturizer**, in three sizes with stable IDs:

| Variant    | Size   | List price |
| ---------- | ------ | ---------- |
| `LUMA-50`  | 50 ml  | $24.99     |
| `LUMA-100` | 100 ml | $39.99     |
| `LUMA-200` | 200 ml | $64.99     |

Approved offer policy **HOLIDAY-1** (US, USD, cart quote before tax), in `lib/store/policy.ts`:

| Shopper                   | Rule                                                                  | 100 ml × 1                          |
| ------------------------- | --------------------------------------------------------------------- | ----------------------------------- |
| New customer, first order | 20% off, discount rounded to the nearest cent, free standard shipping | 3,999 − 800 = **3,199**, shipping 0 |
| Returning customer        | Full price, 500 cents standard shipping                               | **3,999**, shipping 500             |

## The planted defect

| Path                            | New shopper, 100 ml                   | Returning shopper     |
| ------------------------------- | ------------------------------------- | --------------------- |
| Storefront cart (browser)       | 3,199, shipping 0 ✓                   | 3,999, shipping 500 ✓ |
| Agent cart quote (`quote_cart`) | **3,999**, shipping 0 ✕ (no discount) | 3,999, shipping 500 ✓ |

This is exactly the B1 check in the shared sample messages (`sample-event-02`, reason
`missing_promotion`). A test pins it: `lib/store/store.test.ts` compares both paths field by field
with that message.

## Person 2: how to test B1

**Path A, visible storefront:** open `/sample-store`.

1. Choose the shopper under "Sample shopper": New customer (first order) or Returning customer.
   Switching shopper starts a fresh, empty cart.
2. Market and currency: United States (USD), the only option.
3. Choose **100 ml**, quantity 1, then press **Add to cart**.
4. Read the cart. Each value has `data-field` and `data-cents` attributes (`base_cents`,
   `discount_cents`, `line_cents`, `shipping_cents`), and the cart has `data-variant`.
5. The next action is the **Review cart** button (`data-next-action="review_cart"`). It places
   nothing; the store stops there.

**Path B, shopping agent:** give the agent only these actions (also listed by
`GET /api/sample-store`):

- `GET /api/sample-store/catalog`: the text-only product feed.
- `POST /api/sample-store/quote` with JSON
  `{"variant":"LUMA-100","quantity":1,"shopper":"new","market":"US","currency":"USD"}`.
  It returns `store_ref`, `revision`, `snapshot`, `quoted_at`, the request, and `quote`, which
  uses the shared `quoteLine` shape: `variant, quantity, currency, base_cents, discount_cents,
line_cents, shipping_cents, tax_included, next_action`. Bad input gets a 400 or 422 with an
  `error` code, never a price.

**Discovery (a separate test):** only the product image says "fragrance-free". The page text, the
image's alt text and the catalog feed never do. The approved fact, and the image to inspect it, are
at `/sample-store/approved`. That page is for judges and the verifier only: it is not linked from
the store and is marked noindex. Pricing can pass while discovery stays unknown.

## Person 3: your isolated copy

- Branch from the frozen B1 commit. Don't change `person-1` or B1 itself.
- The agent quote is `lib/store/agent-quote.ts`. The storefront cart, `lib/store/cart-quote.ts`,
  applies the offer through `isHolidayEligible` and `holidayDiscountCents` in
  `lib/store/pricing.ts`. Never change `lib/store/policy.ts`: it is the approved answer, not the
  code under test.
- Set `NEXT_PUBLIC_STORE_REVISION` on each preview (P0, P1, …) so every page and quote names its
  revision.
- The B1 pin tests in `lib/store/store.test.ts` and `lib/store/api.test.ts` describe the defect.
  A real fix makes them fail; update them in your copy to the expected results.
- A fix that discounts every shopper (the P0 mistake) fails the returning control: they would get
  3,199 instead of 3,999.

## Freezing

B1 is frozen once its commit is tagged `sample-store-B1`. After that, B1 changes only by a new,
separately named baseline, never in place.
