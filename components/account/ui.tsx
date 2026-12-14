import { Ban, Eye, ShieldCheck } from 'lucide-react'

import type { Account } from '@/lib/onboarding/workspace'

/** The white card used across onboarding and the dashboard states. */
export const CARD =
  'flex flex-col gap-6 rounded-[10px] border border-white/70 bg-white/95 p-7 shadow-[0_1px_2px_rgba(0,0,0,.03),0_24px_60px_rgba(0,0,0,.12)] backdrop-blur-xl sm:p-9'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isEmail(value: string) {
  return EMAIL.test(value.trim())
}

/** Two letters for the avatar: first and last word of the name, or "G" for a guest. */
export function initialsOf(account: Pick<Account, 'name'>) {
  const words = account.name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) {
    return '?'
  }
  const first = words[0]?.[0] ?? ''
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? '') : ''

  return (first + last).toUpperCase()
}

/** The dashed mono chip used for anything that is not real (see the plan's ground rule 2). */
export function DemoChip({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-[6px] border border-dashed border-ink-muted bg-white px-2 py-1 font-mono text-[11px] tracking-[0.06em] whitespace-nowrap text-ink-muted uppercase">
      {children}
    </span>
  )
}

/** A labeled input with its error read out by screen readers. */
export function Field({
  id,
  label,
  error,
  ...input
}: {
  id: string
  label: string
  error?: string
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const errorId = `${id}-error`

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[14px] font-medium text-ink">
        {label}
      </label>
      <input
        id={id}
        name={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="h-12 w-full rounded-[6px] border border-black/[0.06] bg-white px-4 text-[15px] text-ink shadow-[inset_0_1px_2px_rgba(0,0,0,.04)] transition-colors placeholder:text-ink-faint focus:border-accent aria-invalid:border-fail"
        {...input}
      />
      {error && (
        <p id={errorId} className="text-[13px] text-fail">
          {error}
        </p>
      )}
    </div>
  )
}

const PROMISES = [
  {
    icon: Eye,
    title: 'Reads only what you approve',
    body: 'Products, prices and offer rules, as your connection allows.',
  },
  {
    icon: Ban,
    title: 'Never buys anything',
    body: 'No orders, no payments, no carts left behind in your store.',
  },
  {
    icon: ShieldCheck,
    title: 'Never changes your live store',
    body: 'Fixes are proposals. Nothing ships until you approve it.',
  },
]

/** What Parity reads and what it never does, under the account forms. */
export function Promises() {
  return (
    <ul aria-label="What Parity does with your store" className="grid gap-4 sm:grid-cols-3">
      {PROMISES.map((p) => {
        const Icon = p.icon
        return (
          <li key={p.title} className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#eef5fc] text-accent">
              <Icon aria-hidden="true" className="h-4 w-4" />
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="text-[14px] font-medium text-ink">{p.title}</span>
              <span className="text-[13px] leading-[19px] text-ink-muted">{p.body}</span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
