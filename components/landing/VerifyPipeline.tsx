'use client'

import {
  Check,
  ClipboardList,
  Eye,
  Gavel,
  KanbanSquare,
  RotateCcw,
  Scale,
  Wrench,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState } from 'react'

import { prefersReducedMotion, useInView } from './useInView'

const NODES: { kind: string; label: string; done: string; wait: string; icon: LucideIcon }[] = [
  {
    kind: 'run.requested',
    label: 'Sarah via Parity',
    done: '“Quote the holiday deal”',
    wait: '“Quote the holiday deal”',
    icon: ClipboardList,
  },
  {
    kind: 'run.checked',
    label: 'Compare',
    done: 'Agent quote $8 higher',
    wait: 'Two shoppers, one task',
    icon: Scale,
  },
  {
    kind: 'issue.opened',
    label: 'Board task',
    done: 'One task, no duplicates',
    wait: 'Opens on a mismatch',
    icon: KanbanSquare,
  },
  {
    kind: 'repair.claimed',
    label: 'Factory',
    done: 'Claimed by repair',
    wait: 'Waiting for a task',
    icon: Wrench,
  },
  {
    kind: 'preview.ready',
    label: 'Preview',
    done: 'Isolated revision ready',
    wait: 'Never production',
    icon: Eye,
  },
  {
    kind: 'retest.checked',
    label: 'Retest',
    done: 'Control unchanged',
    wait: 'Same task, plus control',
    icon: RotateCcw,
  },
  {
    kind: 'decision.recorded',
    label: 'Your decision',
    done: 'Release review only',
    wait: 'Waiting for the retest',
    icon: Gavel,
  },
]

const SCENARIOS = [
  {
    pill: 'luma-01.preview_P1',
    failAt: -1,
    failText: '',
    outcome: 'Verified preview: approve for release review',
  },
  {
    pill: 'luma-01.preview_P0',
    failAt: 5,
    failText: 'Control got the discount',
    outcome: 'Control got the discount: approval stays off',
  },
]

const STEPS = [
  {
    title: 'Request and compare',
    body: 'Two customers shop the same item, and every price is saved.',
    nodes: [0, 1],
  },
  {
    title: 'Open one task',
    body: 'A repeatable mismatch becomes one Vercel Board task, never duplicates.',
    nodes: [2],
  },
  {
    title: 'Repair in a preview',
    body: 'Factory proposes a small change in a preview copy of the store.',
    nodes: [3, 4],
  },
  {
    title: 'Retest and decide',
    body: 'The verifier reruns both customers. Only then can you approve.',
    nodes: [5, 6],
  },
]

const GREEN = '#13983e'
const RED = '#d61f20'
const BLUE = '#1e57e7'
const HOP_MS = 1250

/** The reference's "Govern" pipeline: a call pill hops one node every 1.25 s; the finished path turns green (or red). */
export function VerifyPipeline() {
  const [ref, inView] = useInView<HTMLDivElement>(0.3)
  const [scenario, setScenario] = useState(0)
  const [at, setAt] = useState(0)
  const s = SCENARIOS[scenario]!
  const done = at >= NODES.length - 1 || (s.failAt >= 0 && at >= s.failAt)
  const failed = s.failAt >= 0 && at >= s.failAt

  useEffect(() => {
    if (!inView || prefersReducedMotion()) {
      return
    }
    const t = setTimeout(
      () => {
        if (done) {
          setAt(0)
          setScenario((scenario + 1) % SCENARIOS.length)
        } else {
          setAt(at + 1)
        }
      },
      done ? 2700 : HOP_MS,
    )

    return () => clearTimeout(t)
  }, [inView, at, done, scenario])

  const finalColor = failed ? RED : GREEN
  const activeStep = STEPS.findIndex((st) => st.nodes.includes(at))

  return (
    <div ref={ref}>
      <div className="overflow-x-auto border border-[#e1e1e1] bg-white">
        <div className="relative mx-auto h-[269px] min-w-[900px] px-10">
          {/* rail */}
          <div className="absolute top-[100px] right-[calc(40px+(100%-80px)/14)] left-[calc(40px+(100%-80px)/14)] h-0">
            <div className="absolute inset-x-0 border-t border-dashed border-[#d2d2d2]" />
            <div
              className="absolute left-0 h-0.5 -translate-y-px transition-[width,background-color] duration-500 ease-out"
              style={{
                width: `${(at / (NODES.length - 1)) * 100}%`,
                backgroundColor: done ? finalColor : BLUE,
              }}
            />
          </div>
          <ol className="relative grid h-full grid-cols-7">
            {NODES.map((n, i) => {
              const passed = i < at || (done && i === at && !failed)
              const isFail = failed && i === s.failAt
              const isCurrent = i === at && !done
              const Icon = n.icon

              return (
                <li key={n.kind} className="flex flex-col items-center pt-[82px] text-center">
                  <span
                    className="relative flex h-9 w-9 items-center justify-center rounded-full border transition-colors duration-300"
                    style={{
                      backgroundColor: isFail ? '#fbeced' : passed ? '#e9f6ec' : '#fff',
                      borderColor: isFail
                        ? '#f5b5b0'
                        : passed
                          ? '#bfe0c7'
                          : isCurrent
                            ? '#b9c5e5'
                            : '#e1e1e1',
                      color: isFail ? RED : passed ? GREEN : i === 0 ? '#d97757' : '#8a8a8a',
                      boxShadow: '0 2px 6px rgba(0,0,0,.06)',
                    }}
                  >
                    <Icon aria-hidden="true" className="h-4 w-4" />
                    {(passed || isFail) && (
                      <span
                        className="animate-fade-in absolute -right-1 -bottom-1 flex h-3.5 w-3.5 items-center justify-center rounded-full text-white ring-2 ring-white"
                        style={{ backgroundColor: isFail ? RED : GREEN }}
                      >
                        {isFail ? <X className="h-2 w-2" /> : <Check className="h-2 w-2" />}
                      </span>
                    )}
                  </span>
                  <span className="mt-2.5 text-[14px] font-medium text-black">{n.label}</span>
                  <span
                    className="mt-0.5 max-w-[150px] text-[12px] leading-[15px] transition-colors"
                    style={{ color: isFail ? RED : passed ? '#147334' : '#8a8a8a' }}
                  >
                    {isFail ? s.failText : passed || i === 0 ? n.done : n.wait}
                  </span>
                  <span className="mt-1 font-mono text-[9.5px] text-[#b0b0b0]">{n.kind}</span>
                </li>
              )
            })}
          </ol>
          {/* The hopping call pill */}
          <span
            className="absolute top-[34px] flex -translate-x-1/2 items-center gap-1.5 rounded-[4px] border border-[#e1e1e1] bg-white px-2 py-1 font-mono text-[11px] whitespace-nowrap text-[#333] shadow-[0_2px_6px_rgba(0,0,0,.06)] transition-[left] duration-500 ease-out"
            style={{ left: `calc(40px + (100% - 80px) * ${(at + 0.5) / NODES.length})` }}
          >
            <span
              className="h-[5px] w-[5px] rounded-full"
              style={{ backgroundColor: done ? finalColor : BLUE }}
            />
            {s.pill}
          </span>
          <p
            key={`${scenario}-${done}`}
            className="animate-fade-in absolute inset-x-0 bottom-4 text-center text-[13px] font-medium"
            style={{ color: done ? finalColor : '#777' }}
          >
            {done ? s.outcome : 'Running…'}
          </p>
        </div>
      </div>

      <ol className="mt-12 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((st, i) => (
          <li key={st.title} className="relative">
            {i < STEPS.length - 1 && (
              <span
                aria-hidden="true"
                className="absolute top-[19px] right-3 left-[50px] hidden h-px bg-[#e5e5e5] lg:block"
              />
            )}
            <span
              className="relative flex h-[38px] w-[38px] items-center justify-center rounded-full border text-[14px] font-medium transition-colors duration-300"
              style={{
                backgroundColor: i === activeStep ? '#0d0d0d' : '#fff',
                borderColor: i === activeStep ? '#0d0d0d' : '#e5e5e5',
                color: i === activeStep ? '#fff' : '#0f0f0f',
              }}
            >
              {i + 1}
            </span>
            <h3 className="mt-5 text-[18px] leading-[1.3] font-medium tracking-[-0.015em] text-ink">
              {st.title}. <span className="text-[#8a8a8a]">{st.body}</span>
            </h3>
          </li>
        ))}
      </ol>
    </div>
  )
}
