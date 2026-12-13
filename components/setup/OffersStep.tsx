'use client'

import { Plus, Trash2 } from 'lucide-react'

import type { OfferRule } from '@/lib/onboarding/workspace'

import { AUDIENCES, describeOffer, newOffer } from './options'
import { CARD, Chip, INPUT } from './ui'

function OfferCard({
  rule,
  index,
  onChange,
  onRemove,
}: {
  rule: OfferRule
  index: number
  onChange: (rule: OfferRule) => void
  onRemove: () => void
}) {
  const n = index + 1
  const id = `offer-${rule.id}`

  return (
    <li className="flex flex-col gap-4 rounded-[18px] border border-black/[0.06] bg-white p-5">
      <div className="flex items-center justify-between gap-3">
        <Chip>Offer {n}</Chip>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove offer ${n}`}
          className="flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] text-ink-muted transition-colors hover:bg-[#f3f3f3] hover:text-ink"
        >
          <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
          Remove
        </button>
      </div>

      <label htmlFor={`${id}-label`} className="flex flex-col gap-1.5">
        <span className="text-[13px] font-medium text-ink-soft">In plain words</span>
        <input
          id={`${id}-label`}
          value={rule.label}
          onChange={(e) => onChange({ ...rule, label: e.target.value })}
          placeholder="e.g. Free shipping on every order"
          className={INPUT}
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-[1fr_140px_auto] sm:items-end">
        <label htmlFor={`${id}-who`} className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-ink-soft">Who gets it</span>
          <select
            id={`${id}-who`}
            value={rule.appliesTo}
            onChange={(e) =>
              onChange({ ...rule, appliesTo: e.target.value as OfferRule['appliesTo'] })
            }
            className={INPUT}
          >
            {AUDIENCES.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </select>
        </label>

        <label htmlFor={`${id}-pct`} className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-ink-soft">Percent off</span>
          <span className="relative block">
            <input
              id={`${id}-pct`}
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              step={1}
              value={rule.percentOff ?? ''}
              onChange={(e) => {
                const raw = e.target.value
                const pct =
                  raw === '' ? undefined : Math.min(100, Math.max(0, Math.round(Number(raw))))
                onChange({ ...rule, percentOff: Number.isNaN(pct) ? undefined : pct })
              }}
              placeholder="0"
              className={`${INPUT} pr-8`}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[14px] text-ink-muted"
            >
              %
            </span>
          </span>
        </label>

        <div className="flex h-11 items-center gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(rule.freeShipping)}
            aria-labelledby={`${id}-ship`}
            onClick={() => onChange({ ...rule, freeShipping: !rule.freeShipping })}
            className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${rule.freeShipping ? 'bg-accent' : 'bg-[#d9d9d9]'}`}
          >
            <span
              aria-hidden="true"
              className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${rule.freeShipping ? 'translate-x-5' : ''}`}
            />
          </button>
          <span id={`${id}-ship`} className="text-[14px] text-ink-soft">
            Free standard shipping
          </span>
        </div>
      </div>

      <p className="flex flex-wrap items-center gap-2 border-t border-[#eeeeee] pt-3 text-[13px] text-ink-muted">
        <span className="font-mono text-[11px] tracking-[0.06em] uppercase">Should be</span>
        <span className="text-ink-soft">{describeOffer(rule)}</span>
      </p>
    </li>
  )
}

/** Screen 2: the offers every shopper should get, in the merchant's own words. */
export function OffersStep({
  offers,
  onChange,
}: {
  offers: OfferRule[]
  onChange: (offers: OfferRule[]) => void
}) {
  return (
    <div className={`flex flex-col gap-5 p-6 sm:p-8 ${CARD}`}>
      <p className="text-[15px] leading-[22px] text-ink-muted">
        This is the <span className="font-medium text-ink">&ldquo;should be&rdquo;</span> price:
        every check measures what the website shopper and the AI agent actually got against these
        rules.
      </p>

      {offers.length === 0 ? (
        <p className="rounded-[18px] border border-dashed border-[#d9d9d9] px-4 py-6 text-center text-[14px] text-ink-muted">
          No offers yet. Add the one your customers should see.
        </p>
      ) : (
        <ol className="flex flex-col gap-4">
          {offers.map((rule, i) => (
            <OfferCard
              key={rule.id}
              rule={rule}
              index={i}
              onChange={(next) => onChange(offers.map((o) => (o.id === rule.id ? next : o)))}
              onRemove={() => onChange(offers.filter((o) => o.id !== rule.id))}
            />
          ))}
        </ol>
      )}

      <div>
        <button
          type="button"
          onClick={() => onChange([...offers, newOffer()])}
          className="pill pill-sm pill-secondary"
        >
          <Plus aria-hidden="true" className="h-4 w-4" />
          {offers.length ? 'Add another offer' : 'Add an offer'}
        </button>
      </div>
    </div>
  )
}
