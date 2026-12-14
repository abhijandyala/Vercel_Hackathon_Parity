'use client'

import { ChevronRight } from 'lucide-react'
import { useState } from 'react'

import type { AeoAssistant, AeoOutcome, AeoQuestionResult } from '@/lib/aeo/types'

import { Tile } from '../ui/Tile'
import { BrandMark } from './BrandMark'

export const OUTCOME: Record<
  AeoOutcome,
  { word: string; style: string; meaning: string; next: string }
> = {
  found: {
    word: 'Found',
    style: 'bg-pass-soft text-pass',
    meaning: 'Names your store with the right price.',
    next: 'Nothing to do. Keep the product page and price as they are.',
  },
  wrong_price: {
    word: 'Wrong price',
    style: 'bg-fail-soft text-fail',
    meaning: 'Mentions your store but quotes the wrong price.',
    next: 'Update the price in the product feed AI assistants read, then check again.',
  },
  missing: {
    word: 'Missing',
    style: 'bg-idle-soft text-idle',
    meaning: 'Leaves your store out of the answer.',
    next: 'Add this product, with its shipping details, to the feed AI assistants read.',
  },
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-3 text-[13px] leading-5">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-ink-soft">{children}</dd>
    </div>
  )
}

/** Question rows that open to show what the answer said and the next step. */
export function QuestionList({
  questions,
  assistants,
  idPrefix,
}: {
  questions: AeoQuestionResult[]
  assistants: AeoAssistant[]
  idPrefix: string
}) {
  const key = (q: AeoQuestionResult) => `${q.assistantId}:${q.question}`
  const [open, setOpen] = useState<string | null>(null)
  const nameOf = (id: string) => assistants.find((a) => a.id === id)?.name ?? id

  return (
    <ul className="overflow-hidden rounded-[8px] border border-black/[0.06] bg-white/70">
      {questions.map((q, i) => {
        const o = OUTCOME[q.outcome]
        const isOpen = open === key(q)
        const id = `${idPrefix}-${i}`
        const name = nameOf(q.assistantId)
        return (
          <li key={key(q)} className="border-b border-black/[0.06] last:border-b-0">
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={id}
              onClick={() => setOpen(isOpen ? null : key(q))}
              className={`grid w-full grid-cols-[minmax(0,1fr)_auto_16px] items-center gap-x-3 px-3.5 py-2.5 text-left transition-colors hover:bg-black/[0.02] sm:grid-cols-[minmax(0,1fr)_150px_96px_16px] ${
                isOpen ? 'bg-black/[0.015]' : ''
              }`}
            >
              <span className="truncate text-[13.5px] font-medium text-ink">“{q.question}”</span>
              <span className="hidden items-center gap-1.5 text-[12.5px] text-ink-soft sm:flex">
                <BrandMark id={q.assistantId} name={name} size={24} />
                {name}
              </span>
              <span
                className={`w-fit justify-self-end rounded-full px-2 py-0.5 text-[12px] font-medium whitespace-nowrap ${o.style}`}
              >
                {o.word}
              </span>
              <ChevronRight
                aria-hidden
                className={`h-4 w-4 text-ink-faint transition-transform ${isOpen ? 'rotate-90' : ''}`}
              />
            </button>
            {isOpen && (
              <dl
                id={id}
                className="flex flex-col gap-1 border-t border-black/[0.06] bg-black/[0.015] px-3.5 py-3"
              >
                <Detail label="The answer said">{q.said}</Detail>
                <Detail label="Outcome">{o.meaning}</Detail>
                <Detail label="Next step">
                  <span className={q.outcome === 'wrong_price' ? 'text-accent' : undefined}>
                    {o.next}
                  </span>
                </Detail>
              </dl>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** What shoppers ask AI assistants, and what each answer said about the store. Click to open. */
export function TrendingQuestions({
  questions,
  assistants,
}: {
  questions: AeoQuestionResult[]
  assistants: AeoAssistant[]
}) {
  return (
    <Tile
      title="Trending questions"
      info="Shopping questions people ask AI assistants in your category, and whether the answer named your store correctly."
    >
      <QuestionList
        questions={questions.filter((q) => q.trending)}
        assistants={assistants}
        idPrefix="trending"
      />
    </Tile>
  )
}
