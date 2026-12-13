import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

// Reference implementation of docs/contracts/storefront.md for tests and offline development.
// Not the demo storefront (Person 1 owns that).

/** B1 seeded agent bug · P0 blanket fix · P1 good fix · BW sale misconfigured on both paths (equal and wrong). */
export type StoreMode = 'B1' | 'P0' | 'P1' | 'BW';
type Customer = 'new' | 'returning';

const VARIANTS = [
  { variant: 'LUMA-50', size_ml: 50, base_cents: 2499 },
  { variant: 'LUMA-100', size_ml: 100, base_cents: 3999 },
  { variant: 'LUMA-200', size_ml: 200, base_cents: 6499 },
];

function quote(variant: string, quantity: number, customer: Customer, opts: { promo: 'rule' | 'none' | 'everyone' }) {
  const v = VARIANTS.find((x) => x.variant === variant);
  if (!v) return null;
  const eligible = opts.promo === 'everyone' || (opts.promo === 'rule' && customer === 'new');
  const discount = eligible ? Math.floor((v.base_cents * 20) / 100 + 0.5) * quantity : 0;
  return {
    variant,
    quantity,
    currency: 'USD',
    base_cents: v.base_cents,
    discount_cents: discount,
    line_cents: v.base_cents * quantity - discount,
    shipping_cents: customer === 'new' ? 0 : 500,
    tax_included: false,
    next_action: 'review_cart',
  };
}

const agentPromo = (mode: StoreMode) => (mode === 'B1' || mode === 'BW' ? 'none' : mode === 'P0' ? 'everyone' : 'rule') as 'none' | 'everyone' | 'rule';
const cartPromo = (mode: StoreMode) => (mode === 'BW' ? 'none' : 'rule') as 'none' | 'rule';

const page = (mode: StoreMode, body: string) =>
  `<!doctype html><html><head><meta name="parity-revision" content="${mode}"><title>Luma</title></head><body>${body}</body></html>`;

function cookies(header?: string): Record<string, string> {
  return Object.fromEntries((header ?? '').split(';').filter(Boolean).map((c) => c.trim().split('=') as [string, string]));
}

export function startMockStore(mode: StoreMode, port = 0): Promise<{ url: string; server: Server }> {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://x');
    const jar = cookies(req.headers.cookie);
    const customer = (jar.customer as Customer) ?? 'new';

    if (url.pathname === '/products/luma-moisturizer') {
      const c = (url.searchParams.get('customer') as Customer) ?? customer;
      res.setHeader('set-cookie', [`customer=${c}; Path=/`]);
      res.setHeader('content-type', 'text/html');
      const options = VARIANTS.map(
        (v) => `<button data-testid="variant-option" data-variant="${v.variant}" onclick="sel='${v.variant}'">${v.size_ml} ml</button>`,
      ).join('');
      return res.end(
        page(
          mode,
          `<h1>Luma moisturizer</h1><script>var sel=null</script>${options}
           <button data-testid="add-to-cart" onclick="if(sel){document.cookie='cart='+sel+':1; path=/';location.href='/cart'}">Add to cart</button>`,
        ),
      );
    }

    if (url.pathname === '/cart') {
      const [variant, qty] = (jar.cart ?? '').split(':');
      const q = variant ? quote(variant, Number(qty), customer, { promo: cartPromo(mode) }) : null;
      const ship = jar.ship === 'standard';
      res.setHeader('content-type', 'text/html');
      if (!q) return res.end(page(mode, '<p>Cart empty</p>'));
      return res.end(
        page(
          mode,
          `<div data-testid="cart-line" data-variant="${q.variant}" data-quantity="${q.quantity}" data-currency="${q.currency}"
             data-base-cents="${q.base_cents}" data-discount-cents="${q.discount_cents}" data-line-cents="${q.line_cents}"
             data-tax-included="false">${q.variant} × ${q.quantity}: $${(q.line_cents / 100).toFixed(2)}</div>
           <button data-testid="shipping-option" data-method="standard" onclick="document.cookie='ship=standard; path=/';location.reload()">Standard</button>
           ${ship ? `<span data-testid="shipping-cents" data-cents="${q.shipping_cents}">$${(q.shipping_cents / 100).toFixed(2)}</span>` : ''}
           <a data-testid="next-action" data-action="review_cart" href="#">Review cart</a>`,
        ),
      );
    }

    if (url.pathname === '/api/agent/quote' && req.method === 'POST') {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const body = JSON.parse(raw || '{}');
      const q = quote(body.variant, body.quantity ?? 1, body.customer, { promo: agentPromo(mode) });
      res.setHeader('content-type', 'application/json');
      if (!q) {
        res.statusCode = 404;
        return res.end(JSON.stringify({ revision: mode, error: 'unknown variant' }));
      }
      return res.end(JSON.stringify({ revision: mode, ...q }));
    }

    res.statusCode = 404;
    res.end('not found');
  });
  return new Promise((resolve) =>
    server.listen(port, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, server })),
  );
}
