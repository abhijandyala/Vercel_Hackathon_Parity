/**
 * One headline in two tones, read in a single glance: a short statement in ink, then a gray
 * continuation that carries what a separate eyebrow and paragraph used to say.
 */
export function Headline({
  as: Tag = 'h2',
  id,
  lead,
  rest,
  tone = 'light',
  size = 'section',
  className = '',
}: {
  as?: 'h1' | 'h2'
  id?: string
  lead: React.ReactNode
  rest: React.ReactNode
  /** `dark` is for white text on the blue hero and CTA panels. */
  tone?: 'light' | 'dark'
  size?: 'hero' | 'section'
  className?: string
}) {
  const sizes =
    size === 'hero'
      ? 'text-[clamp(32px,3.6vw,52px)] leading-[1.12] font-semibold tracking-[-0.015em]'
      : 'text-[clamp(30px,3.4vw,56px)] leading-[1.1] font-medium tracking-[-0.035em]'

  return (
    <Tag
      id={id}
      className={`max-w-[1040px] text-balance ${sizes} ${tone === 'dark' ? 'text-white' : 'text-ink'} ${className}`}
    >
      {lead} <span className={tone === 'dark' ? 'text-white/65' : 'text-[#8a8a8a]'}>{rest}</span>
    </Tag>
  )
}
