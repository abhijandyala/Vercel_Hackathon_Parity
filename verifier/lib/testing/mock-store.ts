import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

// A stand-in that mirrors Person 1's real sample store (tag sample-store-B1): the same page markup,
// paths, field names and response shapes. Used for tests and offline runs. The demo uses the real store.
//
// Modes: B1 seeded agent bug · P0 blanket fix · P1 good fix · BW sale misconfigured on both paths.

export type StoreMode = 'B1' | 'P0' | 'P1' | 'BW';
type Shopper = 'new' | 'returning';

const VARIANTS = [
  { id: 'LUMA-50', size_ml: 50, base_cents: 2499 },
  { id: 'LUMA-100', size_ml: 100, base_cents: 3999 },
  { id: 'LUMA-200', size_ml: 200, base_cents: 6499 },
];

type Promo = 'rule' | 'none' | 'everyone';
const agentPromo = (m: StoreMode): Promo => (m === 'B1' || m === 'BW' ? 'none' : m === 'P0' ? 'everyone' : 'rule');
const cartPromo = (m: StoreMode): Promo => (m === 'BW' ? 'none' : 'rule');

function quote(variant: string, quantity: number, shopper: Shopper, promo: Promo) {
  const v = VARIANTS.find((x) => x.id === variant);
  if (!v) return null;
  const eligible = promo === 'everyone' || (promo === 'rule' && shopper === 'new');
  const discount = eligible ? Math.round((v.base_cents * quantity * 20) / 100) : 0;
  return {
    variant,
    quantity,
    currency: 'USD',
    base_cents: v.base_cents * quantity,
    discount_cents: discount,
    line_cents: v.base_cents * quantity - discount,
    shipping_cents: shopper === 'new' ? 0 : 500,
    tax_included: false,
    next_action: 'review_cart',
  };
}

/** The storefront page. The cart is computed client-side, as in the real store. */
function storePage(mode: StoreMode) {
  const variants = JSON.stringify(VARIANTS);
  return `<!doctype html><html><head><meta charset="utf-8"><title>Luma Botanics (sample store)</title></head><body>
<h1>Luma Botanics</h1><span class="font-mono">Revision ${mode}</span>
<fieldset><legend>Sample shopper</legend>
  <label><input type="radio" name="shopper" value="new" checked> New customer (first order)</label>
  <label><input type="radio" name="shopper" value="returning"> Returning customer</label>
</fieldset>
<select name="market"><option value="US-USD">United States (USD)</option></select>
<img src="/sample-store/luma-moisturizer.png" alt="Luma Daily Moisturizer jar with its front label">
<fieldset><legend>Size</legend>
  ${VARIANTS.map((v) => `<label><input type="radio" name="variant" value="${v.id}" ${v.id === 'LUMA-100' ? 'checked' : ''}> ${v.size_ml} ml</label>`).join('')}
</fieldset>
<select name="quantity">${[1, 2, 3, 4, 5].map((n) => `<option value="${n}">${n}</option>`).join('')}</select>
<button type="button" id="add">Add to cart</button>
<section id="cart"><h2>Cart</h2><p>Your cart is empty.</p></section>
<script>
  const V = ${variants}; const PROMO = ${JSON.stringify(cartPromo(mode))};
  const val = (n) => document.querySelector('input[name="' + n + '"]:checked').value;
  document.querySelectorAll('input[name="shopper"]').forEach((r) => r.addEventListener('change', () => {
    document.getElementById('cart').innerHTML = '<h2>Cart</h2><p>Your cart is empty.</p>';
  }));
  document.getElementById('add').addEventListener('click', () => {
    const shopper = val('shopper'), variant = val('variant'), qty = Number(document.querySelector('select[name="quantity"]').value);
    const v = V.find((x) => x.id === variant);
    const eligible = PROMO === 'rule' && shopper === 'new';
    const discount = eligible ? Math.round(v.base_cents * qty * 20 / 100) : 0;
    const base = v.base_cents * qty, line = base - discount, ship = shopper === 'new' ? 0 : 500;
    document.getElementById('cart').innerHTML = '<h2>Cart</h2><dl data-variant="' + variant + '">' +
      '<dt>' + v.size_ml + ' ml × ' + qty + '</dt><dd data-field="base_cents" data-cents="' + base + '">' + base + '</dd>' +
      '<dt>Holiday discount</dt><dd data-field="discount_cents" data-cents="' + discount + '">' + discount + '</dd>' +
      '<dt>Item total</dt><dd data-field="line_cents" data-cents="' + line + '">' + line + '</dd>' +
      '<dt>Standard shipping</dt><dd data-field="shipping_cents" data-cents="' + ship + '">' + ship + '</dd>' +
      '<dt>Tax</dt><dd>Not included</dd></dl>' +
      '<button type="button" data-next-action="review_cart">Review cart</button>';
  });
</script></body></html>`;
}

export function startMockStore(mode: StoreMode, port = 0): Promise<{ url: string; server: Server }> {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://x');
    const json = (status: number, body: unknown) => {
      res.statusCode = status;
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify(body));
    };

    if (url.pathname === '/sample-store') {
      res.setHeader('content-type', 'text/html; charset=utf-8');
      return res.end(storePage(mode));
    }
    if (url.pathname === '/sample-store/approved') {
      res.setHeader('content-type', 'text/html; charset=utf-8');
      return res.end(
        '<!doctype html><html><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"></head><body>' +
          '<h1>Approved facts</h1><h2>Discovery: fragrance-free</h2>' +
          '<p>Approved catalog: <strong>fragrance-free is true</strong>.</p>' +
          '<p>Source: Front label in the product image; confirmed in the approved catalog.</p></body></html>',
      );
    }
    if (url.pathname === '/api/sample-store/catalog') {
      return json(200, {
        store_ref: 'sample:luma',
        revision: mode,
        currency: 'USD',
        products: [
          {
            id: 'LUMA-MOISTURIZER',
            brand: 'Luma Botanics',
            name: 'Luma Daily Moisturizer',
            description: 'A rich everyday cream for dry skin. Softens rough patches and keeps skin comfortable through winter.',
            image: '/sample-store/luma-moisturizer.png',
            variants: VARIANTS.map((v) => ({ id: v.id, size_ml: v.size_ml, list_price_cents: v.base_cents, in_stock: true })),
          },
        ],
      });
    }
    if (url.pathname === '/api/sample-store/quote' && req.method === 'POST') {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      let b: any;
      try {
        b = JSON.parse(raw);
      } catch {
        return json(400, { error: 'invalid_request' });
      }
      const missing = ['variant', 'quantity', 'shopper', 'market', 'currency'].filter((k) => !(k in b));
      if (missing.length) return json(400, { error: 'invalid_request', detail: `Missing: ${missing.join(', ')}.` });
      const q = quote(b.variant, b.quantity, b.shopper, agentPromo(mode));
      if (!q) return json(422, { error: 'unknown_variant' });
      return json(200, { store_ref: 'sample:luma', revision: mode, snapshot: 'HOLIDAY-1', quoted_at: new Date().toISOString(), request: b, quote: q });
    }
    res.statusCode = 404;
    res.end('not found');
  });
  return new Promise((resolve) =>
    server.listen(port, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, server })),
  );
}
