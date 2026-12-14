export const CARD =
  'rounded-[10px] border border-black/[0.06] bg-white shadow-[0_1px_2px_rgba(0,0,0,.03),0_18px_44px_rgba(0,0,0,.07)]'

export const INPUT =
  'h-11 w-full rounded-[8px] border border-black/[0.06] bg-white px-3 text-[15px] text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none'

/** A screen-level note: one sentence and one way forward. The h1 above already names it. */
export function NotePanel({
  body,
  children,
}: {
  body: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <section className={`flex max-w-[640px] flex-col items-start gap-4 p-6 ${CARD}`}>
      <p className="text-[15px] leading-[22px] text-ink-muted">{body}</p>
      {children}
    </section>
  )
}
