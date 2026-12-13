import { ArrowRight, Snowflake, Store } from 'lucide-react'
import Link from 'next/link'

import { Headline } from './Headline'
import { PixelField } from './PixelField'

function Badge({ delay, children }: { delay: number; children: React.ReactNode }) {
  return (
    <span
      className="relative inline-flex h-[38px] items-center overflow-hidden rounded-full bg-black/25 backdrop-blur-sm"
      style={{
        animation: `badge-dot 0.5s cubic-bezier(.2,.7,.2,1) ${delay}s both, badge-stretch 0.22s ease-out ${delay + 0.55}s both`,
      }}
    >
      <span
        className="flex items-center gap-2 whitespace-nowrap px-5 text-[13px] font-medium text-white/90"
        style={{ animation: `fade-in 0.2s ease-out ${delay + 0.65}s both` }}
      >
        {children}
      </span>
    </span>
  )
}

/** The blue hero card (reference: 1400 × 722, radius 20, pixel blob field, content column at +222 px). */
export function Hero() {
  return (
    <section aria-label="Introduction" className="bg-dots px-5 pt-5">
      <div className="relative mx-auto flex min-h-[600px] max-w-[1400px] items-center overflow-hidden rounded-[20px] shadow-panel lg:min-h-[722px]">
        <PixelField seed={11} layoutKind="hero" />
        <div className="relative mx-auto w-full max-w-[956px] px-6 py-16 sm:px-10">
          <div className="mb-4 flex flex-wrap gap-4">
            <Badge delay={0.95}>
              <Snowflake aria-hidden="true" className="h-3.5 w-3.5" />
              Sleigh the Backlog · Dec 13, 2026
            </Badge>
            <Badge delay={1.05}>
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3 w-3 fill-white">
                <path d="M12 2 23 21H1z" />
              </svg>
              Built on Vercel
            </Badge>
          </div>
          <div className="animate-fade-up" style={{ animationDelay: '0.35s' }}>
            <Headline
              as="h1"
              size="hero"
              tone="dark"
              className="max-w-[880px]"
              lead="Can a shopping assistant get the same holiday offer as your customer?"
              rest="Parity checks both, shows where the prices split, and proves the fix."
            />
          </div>
          <div
            className="animate-fade-up mt-[34px] flex flex-wrap gap-[18px]"
            style={{ animationDelay: '0.65s', ['--rise' as string]: '7px' }}
          >
            <Link href="/run" className="pill pill-secondary !text-[#333]">
              Run the sample store
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
            <Link href="#start" className="pill pill-secondary !text-[#333]">
              <Store aria-hidden="true" className="h-4 w-4" />
              Check my store
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
