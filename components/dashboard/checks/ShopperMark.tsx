import { Globe } from 'lucide-react'

import { BRAND_PATHS } from '@/components/landing/brands'
import type { Shopper } from '@/lib/dashboard/demoHistory'

const PATHS: Partial<Record<Shopper, string>> = {
  ChatGPT: BRAND_PATHS.openai,
  Perplexity: BRAND_PATHS.perplexity,
  Gemini: BRAND_PATHS.googlegemini,
  Claude: BRAND_PATHS.claude,
}

/** The shopper's mark: a globe for the website, the assistant's logo for AI agents. */
export function ShopperMark({
  shopper,
  className = 'h-3.5 w-3.5',
  inverted = false,
}: {
  shopper: Shopper
  className?: string
  /** White mark, for dark chips. */
  inverted?: boolean
}) {
  const d = PATHS[shopper]
  if (!d) {
    return (
      <Globe aria-hidden className={`${className} ${inverted ? 'text-white' : 'text-ink-soft'}`} />
    )
  }

  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className={`${className} shrink-0 ${inverted ? 'fill-white' : 'fill-ink'}`}
    >
      <path d={d} />
    </svg>
  )
}

/** "ChatGPT" → "ChatGPT agent"; the website stays "Website". */
export function shopperName(shopper: Shopper): string {
  return shopper === 'Website' ? 'Website' : `${shopper} agent`
}
