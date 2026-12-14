'use client'

import { Check, Search } from 'lucide-react'
import { useState } from 'react'

import { DEMO_CATALOG } from '@/lib/onboarding/demoCatalog'
import type { Setup } from '@/lib/onboarding/workspace'

import { formatMoney } from './format'
import { CARD, INPUT } from './ui'

/** Screen 1: a searchable checklist of the (demo) catalog. */
export function ProductsStep({
  products,
  onChange,
}: {
  products: Setup['products']
  onChange: (products: Setup['products']) => void
}) {
  const [query, setQuery] = useState('')
  const chosen = new Set(products.map((p) => p.id))
  const q = query.trim().toLowerCase()
  const shown = DEMO_CATALOG.filter(
    (p) => !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q),
  )

  function toggle(id: string) {
    const next = new Set(chosen)
    if (next.has(id)) {
      next.delete(id)
    } else {
      next.add(id)
    }
    // Catalog order, so the first product checked is predictable.
    onChange(DEMO_CATALOG.filter((p) => next.has(p.id)).map((p) => ({ id: p.id, name: p.name })))
  }

  return (
    <div className={`flex flex-col gap-4 p-5 sm:p-6 ${CARD}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="relative block w-full sm:max-w-[360px]">
          <span className="sr-only">Search products</span>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products"
            className={`${INPUT} pl-9`}
          />
        </label>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-ink-muted">
          <p>Sample products for the demo.</p>
          <span aria-live="polite" className="font-medium text-ink">
            {chosen.size} selected
          </span>
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-[8px] border border-dashed border-[#d9d9d9] px-4 py-6 text-center text-[14px] text-ink-muted">
          No products match &ldquo;{query}&rdquo;.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((p) => {
            const on = chosen.has(p.id)
            return (
              <li key={p.id}>
                <label
                  className={`flex h-full cursor-pointer items-start gap-3 rounded-[8px] border px-4 py-3 transition-colors ${on ? 'border-accent bg-[#f5faff]' : 'border-black/[0.06] hover:bg-[#fafafa]'}`}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => toggle(p.id)}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent ${
                      on ? 'border-accent bg-accent text-white' : 'border-[#cfcfcf] bg-white'
                    }`}
                  >
                    {on && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[15px] font-medium text-ink">{p.name}</span>
                    <span className="text-[13px] text-ink-muted">{p.category}</span>
                  </span>
                  <span className="font-mono text-[13px] text-ink-soft">
                    {formatMoney(p.priceCents, 'USD')}
                  </span>
                </label>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
