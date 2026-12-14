'use client'

import { useId, useRef, useState } from 'react'

/**
 * A small "?" that explains a number or chart in one plain sentence. Opens on hover, focus or
 * click; the text is also the button's description for screen readers.
 */
export function InfoTip({ text, label = 'What is this?' }: { text: string; label?: string }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  // Which way the bubble opens, so it never runs off the screen edge.
  const [side, setSide] = useState<'center' | 'left' | 'right'>('center')
  const button = useRef<HTMLButtonElement>(null)
  const show = () => {
    const r = button.current?.getBoundingClientRect()
    if (r) {
      setSide(r.right + 140 > window.innerWidth ? 'right' : r.left < 140 ? 'left' : 'center')
    }
    setOpen(true)
  }

  return (
    <span className="relative inline-flex">
      <button
        type="button"
        aria-label={label}
        aria-describedby={id}
        aria-expanded={open}
        ref={button}
        onClick={() => (open ? setOpen(false) : show())}
        onMouseEnter={show}
        onMouseLeave={() => setOpen(false)}
        onFocus={show}
        onBlur={() => setOpen(false)}
        className="flex h-4 w-4 items-center justify-center rounded-full border border-current text-[10px] leading-none font-semibold opacity-45 transition-opacity hover:opacity-90 focus-visible:opacity-90"
      >
        ?
      </button>
      <span
        id={id}
        role="tooltip"
        // Hidden while closed (still read as the button's description), so it never widens a card.
        hidden={!open}
        className={`absolute top-6 z-30 w-60 rounded-[8px] bg-ink px-3 py-2 text-[12px] leading-[1.45] font-normal tracking-normal text-white shadow-[0_10px_30px_rgba(0,0,0,.2)] ${
          side === 'right' ? 'right-0' : side === 'left' ? 'left-0' : 'left-1/2 -translate-x-1/2'
        }`}
      >
        {text}
      </span>
    </span>
  )
}
