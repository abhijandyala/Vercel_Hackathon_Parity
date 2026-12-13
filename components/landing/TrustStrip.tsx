import { BRAND_PATHS, type BrandKey } from './brands'

const VERCEL_SOURCE = 'https://vercel.com/i/agentic-commerce'

/** Companies publicly building or enabling AI-agent shopping (see the sources in the footer). */
const BRANDS: { name: string; mark?: BrandKey }[] = [
  { name: 'Google', mark: 'google' },
  { name: 'Shopify', mark: 'shopify' },
  { name: 'Walmart' },
  { name: 'Target', mark: 'target' },
  { name: 'Etsy', mark: 'etsy' },
  { name: 'Wayfair' },
  { name: 'Visa', mark: 'visa' },
  { name: 'Mastercard', mark: 'mastercard' },
  { name: 'Stripe', mark: 'stripe' },
  { name: 'PayPal', mark: 'paypal' },
  { name: 'Perplexity', mark: 'perplexity' },
]

function Row({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[1fr_minmax(0,1400px)_1fr] border-b border-line">
      <div className="bg-hatch" />
      <div className="grid grid-cols-[0_minmax(0,1fr)_0] border-x border-line md:grid-cols-[100px_minmax(0,1fr)_100px]">
        <div className="md:border-r md:border-line" />
        {children}
        <div className="md:border-l md:border-line" />
      </div>
      <div className="bg-hatch" />
    </div>
  )
}

/** The reference's full-width "blueprint" grid: a logo marquee row and a quote row, hatched outside the container. */
export function TrustStrip() {
  const track = [...BRANDS, ...BRANDS]

  return (
    <section
      aria-label="Who is building agent shopping"
      className="mt-5 border-t border-line bg-white"
    >
      <Row>
        <div className="flex min-h-[131px] flex-col justify-center gap-4 px-6 py-6 md:flex-row md:items-center md:px-[60px]">
          <div className="shrink-0">
            <h2 className="text-[17px] text-ink-muted">Agent shopping is being built by</h2>
            <p className="mt-0.5 text-[11px] text-ink-faint">
              Named for context. Not Parity customers or partners.
            </p>
          </div>
          <div
            className="relative min-w-0 flex-1 overflow-hidden"
            style={{
              maskImage:
                'linear-gradient(90deg, transparent, #000 48px, #000 calc(100% - 48px), transparent)',
            }}
          >
            <ul
              className="flex w-max items-center gap-16"
              style={{ animation: 'marquee 60s linear infinite' }}
            >
              {track.map((b, i) => (
                <li
                  key={`${b.name}-${i}`}
                  aria-hidden={i >= BRANDS.length}
                  className="flex items-center gap-2 text-[19px] font-semibold tracking-tight whitespace-nowrap text-[#1a1a1a]"
                >
                  {b.mark && (
                    <svg
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                      className="h-[22px] w-[22px] fill-current"
                    >
                      <path d={BRAND_PATHS[b.mark]} />
                    </svg>
                  )}
                  {b.name}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Row>
      <Row>
        <figure className="grid md:grid-cols-[1fr_280px]">
          <div className="flex items-center px-6 py-10 md:px-[60px]">
            <blockquote
              cite={VERCEL_SOURCE}
              className="text-[clamp(20px,1.6vw,26px)] leading-[1.3] font-medium text-black"
            >
              <span className="-ml-[0.45em]">“</span>Your product page, your feed, and your checkout
              API will eventually <span className="text-accent">disagree about price</span>,
              availability, or the return window. Agents cross-check those sources, and when they
              conflict the agent can&apos;t tell which one is right.”
            </blockquote>
          </div>
          <figcaption className="flex flex-col justify-center border-line px-6 pb-10 md:border-l md:px-10 md:py-10">
            <span className="flex h-[76px] w-[76px] items-center justify-center rounded-full bg-black shadow-[0_6px_16px_rgba(0,0,0,.18)]">
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-8 w-8 fill-white">
                <path d="M12 3 23 21H1z" />
              </svg>
            </span>
            <span className="mt-5 text-[16px] font-semibold text-black">Vercel</span>
            <a
              href={VERCEL_SOURCE}
              target="_blank"
              rel="noreferrer"
              className="link-dotted mt-1.5 text-[14px] text-[#666]"
            >
              Agentic commerce guide
            </a>
            <span className="mt-1 text-[12px] text-ink-muted">
              The problem Parity is built to catch
            </span>
          </figcaption>
        </figure>
      </Row>
    </section>
  )
}
