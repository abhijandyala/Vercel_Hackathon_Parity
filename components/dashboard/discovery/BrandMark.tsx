import { BRAND_PATHS } from '@/components/landing/brands'
import type { AeoAssistantId } from '@/lib/aeo/types'

/** Simple Icons keys for each assistant; a missing mark falls back to a colored initial. */
const KEY: Partial<Record<AeoAssistantId, string>> = {
  chatgpt: 'openai',
  claude: 'claude',
  gemini: 'googlegemini',
  perplexity: 'perplexity',
}

const COLOR: Record<AeoAssistantId, string> = {
  chatgpt: '#0f0f0f',
  claude: '#d97757',
  gemini: '#4a6ee0',
  perplexity: '#1f6f73',
  copilot: '#2a5bd7',
  meta: '#0467df',
}

/** The assistant's logo on a small white tile (like an app icon), or its initial. */
export function BrandMark({
  id,
  name,
  size = 28,
}: {
  id: AeoAssistantId
  name: string
  size?: number
}) {
  const key = KEY[id]
  const path = key ? (BRAND_PATHS as Record<string, string | undefined>)[key] : undefined
  const icon = Math.round(size * 0.62)

  return (
    <span
      aria-hidden
      style={{ width: size, height: size, borderRadius: Math.max(6, Math.round(size * 0.26)) }}
      className="flex shrink-0 items-center justify-center border border-black/[0.08] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
    >
      {path ? (
        <svg viewBox="0 0 24 24" width={icon} height={icon} style={{ color: COLOR[id] }}>
          <path d={path} fill="currentColor" />
        </svg>
      ) : (
        <span
          style={{ width: icon, height: icon, background: COLOR[id], fontSize: icon * 0.55 }}
          className="flex items-center justify-center rounded-full font-semibold text-white"
        >
          {name[0]}
        </span>
      )}
    </span>
  )
}
