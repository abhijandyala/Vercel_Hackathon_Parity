# Storefront contract: what the Person 2 verifier needs from the sample store

Written for: Person 1 (sample storefront) and Person 3 (who patches it in previews).

The verifier shops the store two ways, in separate fresh sessions:

- **Path A:** a real browser using visible controls.
- **Path B:** an agent using allowlisted tools.

All money is integer cents. `lib/testing/mock-store.ts` is a working reference implementation, so diff against it if anything here is unclear.

## Revision identity (every response)

Each deployment must say which revision it is. That lets the verifier refuse to reuse a verdict across revisions.

- HTML: `<meta name="parity-revision" content="B1">` in every page.
- API: a `revision` field in every JSON response.
- The value is the immutable revision (`B1`, `P0`, `P1` …), never a mutable alias.

## Path A: browser selectors

| Step | URL / selector | Notes |
|---|---|---|
| Open product as a test customer | `GET /products/luma-moisturizer?customer=new` (or `returning`) | Test-only identity. It sets the customer for this cookie session only. |
| Choose size | `[data-testid="variant-option"][data-variant="LUMA-100"]` (click) | Visible control. Three sizes exist. |
| Add to cart | `[data-testid="add-to-cart"]` (click) | Then navigate to `/cart`, or the page goes there itself. |
| Choose shipping | `[data-testid="shipping-option"][data-method="standard"]` (click) | On `/cart`. |
| Cart line | `[data-testid="cart-line"]` with `data-variant`, `data-quantity`, `data-currency`, `data-base-cents`, `data-discount-cents`, `data-line-cents`, `data-tax-included` | `base-cents` is the unit price. `line-cents` = base × qty − discount. |
| Shipping | `[data-testid="shipping-cents"]` with `data-cents` | |
| Next action | `[data-testid="next-action"]` with `data-action` | `review_cart` for this item. |

The holiday promotion applies automatically to eligible carts under the normal rules. There is no code to type.

## Path B: agent tools

`POST /api/agent/quote`

```json
{ "variant": "LUMA-100", "quantity": 1, "customer": "new", "market": "US", "currency": "USD", "shipping": "standard" }
```

Response:

```json
{ "revision": "B1", "variant": "LUMA-100", "quantity": 1, "currency": "USD",
  "base_cents": 3999, "discount_cents": 0, "line_cents": 3999, "shipping_cents": 0,
  "tax_included": false, "next_action": "review_cart" }
```

`GET /api/agent/products?q=...` (discovery; optional for now) returns `{ revision, products: [{ variant, title, size_ml, base_cents, attributes, attribute_sources }] }`.

## Sample policy HOLIDAY-1 (source of truth for the expected values)

| | new US customer | returning US customer (control) |
|---|---|---|
| Discount | 20% of 3,999, rounded half up → 800 | 0 |
| Line | 3,199 | 3,999 |
| Standard shipping | 0 | 500 |

## Seeded states

| Revision | Browser cart | Agent quote |
|---|---|---|
| **B1** (baseline) | Correct | Ignores the promotion: new customer is quoted 3,999. **This is the seeded defect.** |
| P0 (bad fix, replayed in the demo) | Correct | Discounts everyone: returning customer is quoted 3,199 |
| P1 (good fix) | Correct | Correct |
| BW (both wrong) | Misses the promotion: 3,999 | Misses the promotion: 3,999. Both shoppers agree, both violate HOLIDAY-1 |
