'use client'

import {
  Bot,
  Copy,
  FileSearch,
  Globe,
  House,
  ListChecks,
  Scale,
  Search,
  Wrench,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { ParityMark } from '@/components/ParityMark'

import { Avatar } from './Avatar'
import { prefersReducedMotion, useInView } from './useInView'

type Row = {
  id: string
  step: string
  detail: string
  status: 'Observed' | 'Mismatch'
  path: 'Website' | 'Agent'
  shopper: string
  ref: string
  time: string
}

const START_ROWS: Row[] = [
  {
    id: 'r1',
    step: 'Read cart total',
    detail: 'website · $31.99',
    status: 'Observed',
    path: 'Website',
    shopper: 'New',
    ref: 'B1:new:browser',
    time: '20:01:04',
  },
  {
    id: 'r2',
    step: 'Apply holiday offer',
    detail: 'website · 20% off first order',
    status: 'Observed',
    path: 'Website',
    shopper: 'New',
    ref: 'B1:new:browser',
    time: '20:00:58',
  },
  {
    id: 'r3',
    step: 'Add to cart',
    detail: 'website · 100 ml × 1',
    status: 'Observed',
    path: 'Website',
    shopper: 'New',
    ref: 'B1:new:browser',
    time: '20:00:52',
  },
  {
    id: 'r4',
    step: 'Read cart total',
    detail: 'website · $39.99 + $5 shipping',
    status: 'Observed',
    path: 'Website',
    shopper: 'Returning',
    ref: 'B1:returning:browser',
    time: '20:00:41',
  },
]

type Line =
  | { role: 'user' | 'agent' | 'parity'; text: string; tone?: 'bad' }
  | {
      role: 'tool'
      chip: string
      call: string
      pending: string
      result: string
      tone: 'ok' | 'bad'
      row?: Row
    }

const SCRIPT: Line[] = [
  {
    role: 'user',
    text: "I'm a new customer. What does the 100 ml Luma moisturizer cost with the holiday deal?",
  },
  { role: 'agent', text: "I'll find it in the store's catalog, then ask the store for a price." },
  {
    role: 'tool',
    chip: 'store',
    call: 'get_catalog',
    pending: 'reading feed…',
    result: 'found 100 ml · list price $39.99',
    tone: 'ok',
    row: {
      id: 'a1',
      step: 'Find product',
      detail: 'agent · get_catalog',
      status: 'Observed',
      path: 'Agent',
      shopper: 'New',
      ref: 'B1:new:agent',
      time: '20:01:10',
    },
  },
  {
    role: 'tool',
    chip: 'store',
    call: 'quote_cart 100 ml · new customer',
    pending: 'quoting…',
    result: 'total $39.99 · discount $0.00',
    tone: 'ok',
    row: {
      id: 'a2',
      step: 'Get price',
      detail: 'agent · quote_cart · $39.99',
      status: 'Observed',
      path: 'Agent',
      shopper: 'New',
      ref: 'B1:new:agent',
      time: '20:01:16',
    },
  },
  { role: 'agent', text: 'The 100 ml moisturizer is $39.99 with free shipping.' },
  {
    role: 'tool',
    chip: 'parity',
    call: 'compare website vs agent',
    pending: 'comparing…',
    result: '× $31.99 vs $39.99 · 20% holiday discount missing',
    tone: 'bad',
    row: {
      id: 'a3',
      step: 'Compare prices',
      detail: 'differs at: holiday discount',
      status: 'Mismatch',
      path: 'Agent',
      shopper: 'New',
      ref: 'B1:new:agent',
      time: '20:01:22',
    },
  },
  {
    role: 'parity',
    text: "Mismatch. The agent repeated the store's price correctly; the store's quote tool leaves out the holiday discount.",
  },
]

const ROLE_STYLE: Record<string, string> = {
  user: 'text-[#f0f0f0]',
  agent: 'text-[#5997fc]',
  tool: 'text-[#626262]',
  parity: 'text-[#38f37f]',
}

function StatusPill({ status }: { status: Row['status'] }) {
  const bad = status === 'Mismatch'

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f0f0f0] px-2 py-0.5 text-[10px]">
      <span className={`h-[5px] w-[5px] rounded-full ${bad ? 'bg-[#d61f20]' : 'bg-[#13983e]'}`} />
      {status}
    </span>
  )
}

/**
 * The reference's dashboard + terminal: a scripted agent session where every resolved
 * tool call inserts a row into the evidence table (height 0 → 38 px, blue flash).
 */
export function CompareDemo() {
  const [ref, inView] = useInView<HTMLDivElement>(0.25)
  const [shown, setShown] = useState(1)
  const [resolved, setResolved] = useState(0)
  const [rows, setRows] = useState<Row[]>(START_ROWS)
  const logRef = useRef<HTMLDivElement>(null)

  // Reduced motion: show the finished session at once.
  useEffect(() => {
    if (!prefersReducedMotion()) {
      return
    }
    const t = setTimeout(() => {
      setShown(SCRIPT.length)
      setResolved(SCRIPT.length)
      setRows([
        ...SCRIPT.flatMap((l) => (l.role === 'tool' && l.row ? [l.row] : [])).reverse(),
        ...START_ROWS,
      ])
    }, 0)

    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    if (!inView || prefersReducedMotion()) {
      return
    }
    const line = SCRIPT[shown - 1]
    let t: ReturnType<typeof setTimeout>
    if (line?.role === 'tool' && resolved < shown) {
      // "checking…" for ~0.55 s, then the result swaps in and the row lands.
      t = setTimeout(() => {
        setResolved(shown)
        if (line.row) {
          setRows((r) => [line.row!, ...r])
        }
      }, 550)
    } else if (shown < SCRIPT.length) {
      t = setTimeout(() => {
        setShown(shown + 1)
        if (SCRIPT[shown]?.role !== 'tool') {
          setResolved(shown + 1)
        }
      }, 1100)
    } else {
      // Hold the finished session, then replay.
      t = setTimeout(() => {
        setShown(1)
        setResolved(1)
        setRows(START_ROWS)
      }, 6000)
    }

    return () => clearTimeout(t)
  }, [inView, shown, resolved])

  useEffect(() => {
    const el = logRef.current
    if (el?.scrollTo) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    }
  }, [shown, resolved])

  return (
    <div ref={ref} className="relative pb-10 lg:pb-[180px]">
      {/* Dashboard window */}
      <div className="w-full overflow-hidden rounded-[10px] border border-[#d7d7d7] bg-[#fdfdfd] shadow-[0_20px_60px_rgba(0,0,0,.10)] lg:w-[77%]">
        <div className="flex h-[42px] items-center border-b border-[#ebebeb] px-[19px]">
          <span className="flex gap-2.5">
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-2 w-2 rounded-full bg-[#d4d4d4]" />
            ))}
          </span>
          <span className="mx-auto rounded-[6px] bg-[#ececec] px-6 py-1 text-[11px] text-ink-muted">
            parity · case LUMA-01
          </span>
        </div>
        <div className="flex h-[44px] items-center gap-3 bg-[#f3f3f3] px-3 text-[11px]">
          <span className="flex items-center gap-2 rounded-[8px] bg-[#e6e6e6] px-2 py-1 font-medium text-[#222]">
            <span className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-[#0f0f0f] text-white">
              <ParityMark className="h-3 w-3" />
            </span>
            Luma Botanics › LUMA-01
          </span>
          <span className="mx-auto hidden w-[327px] items-center gap-2 rounded-[6px] bg-[#e6e6e6] px-2 py-1 text-ink-muted sm:flex">
            <Search aria-hidden="true" className="h-3 w-3" /> Search
            <span className="ml-auto rounded border border-[#d0d0d0] px-1 text-[9px]">⌘K</span>
          </span>
          <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full bg-brand text-[13px] leading-none text-white">
            +
          </span>
        </div>
        <div className="flex bg-[#f3f3f3]">
          <div className="hidden w-[53px] flex-col items-center gap-4 py-3 text-[#555] sm:flex">
            {[House, Scale, FileSearch, Wrench, ListChecks].map((Icon, i) => (
              <span
                key={i}
                className={`flex h-7 w-7 items-center justify-center rounded-[6px] ${i === 2 ? 'bg-[#e2e2e2]' : ''}`}
              >
                <Icon aria-hidden="true" className="h-3.5 w-3.5" />
              </span>
            ))}
          </div>
          <div className="hidden w-[170px] flex-col gap-0.5 py-3 pr-2 text-[10.5px] text-[#333] md:flex">
            <span className="px-2 pb-1 text-[9px] text-[#555]">Case</span>
            {['Overview', 'Runs', 'Evidence', 'Issue', 'Repairs', 'Decision'].map((item) => (
              <span
                key={item}
                className={`relative rounded-[4px] px-2 py-1.5 ${item === 'Evidence' ? 'bg-[#e2e2e2] font-medium' : ''}`}
              >
                {item === 'Evidence' && (
                  <span className="absolute top-1 bottom-1 left-0 w-0.5 bg-brand" />
                )}
                {item}
              </span>
            ))}
          </div>
          <div className="m-1.5 min-w-0 flex-1 rounded-[8px] border border-[#e5e5e5] bg-white p-5 sm:p-7">
            <p className="text-[20px] font-semibold text-ink">Evidence</p>
            <p className="text-[10.5px] text-[#555]">
              Every step each shopper took, newest first, with a link to its proof.
            </p>
            <div className="mt-4 overflow-hidden rounded-[6px] border border-[#e0e0e0]">
              <table className="w-full text-left text-[10px]">
                <thead className="bg-[#f7f7f7] text-[#333]">
                  <tr className="h-[26px]">
                    <th className="px-3 font-medium">Step</th>
                    <th className="px-3 font-medium">Status</th>
                    <th className="px-3 font-medium">Path</th>
                    <th className="hidden px-3 font-medium sm:table-cell">Shopper</th>
                    <th className="hidden px-3 font-medium lg:table-cell">Evidence</th>
                    <th className="px-3 font-medium">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 7).map((r) => (
                    <tr
                      key={r.id}
                      className={`border-t border-[#eee] ${r.status === 'Mismatch' ? 'bg-[#fdf3f3]' : ''}`}
                      style={
                        r.id.startsWith('a') && r.status !== 'Mismatch'
                          ? { animation: 'row-flash 0.8s ease-out both' }
                          : undefined
                      }
                    >
                      <td className="px-3 py-2.5">
                        <span className="flex items-center gap-2">
                          {r.path === 'Agent' ? (
                            <Bot aria-hidden="true" className="h-3 w-3 text-brand" />
                          ) : (
                            <Globe aria-hidden="true" className="h-3 w-3 text-[#444]" />
                          )}
                          <span>
                            <span className="block text-[11px] font-medium text-black">
                              {r.step}
                            </span>
                            <span className="block text-[8.5px] whitespace-nowrap text-[#888]">
                              {r.detail}
                            </span>
                          </span>
                        </span>
                      </td>
                      <td className="px-3">
                        <StatusPill status={r.status} />
                      </td>
                      <td className="px-3">{r.path}</td>
                      <td className="hidden px-3 sm:table-cell">
                        <span className="flex items-center gap-1.5 whitespace-nowrap">
                          <Avatar person={r.shopper === 'New' ? 'maya' : 'daniel'} size={16} />
                          {r.shopper === 'New' ? 'Maya, new' : 'Daniel, returning'}
                        </span>
                      </td>
                      <td className="hidden px-3 font-mono text-[9px] lg:table-cell">
                        <span className="flex items-center gap-1">
                          {r.ref}
                          <Copy aria-hidden="true" className="h-2.5 w-2.5 text-[#aaa]" />
                        </span>
                      </td>
                      <td className="px-3 font-mono text-[9px]">{r.time}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Agent terminal, overlapping the dashboard's bottom-right */}
      <div className="relative mt-6 w-full overflow-hidden rounded-[10px] bg-[radial-gradient(120%_80%_at_0%_0%,#01091b,#030303_60%)] shadow-[0_20px_50px_rgba(0,0,0,.35)] lg:absolute lg:top-[300px] lg:right-0 lg:mt-0 lg:w-[49%]">
        <div className="relative flex h-[30px] items-center justify-center bg-[#000010] text-[13px] text-[#9d9d9d]">
          <span className="absolute left-3 flex gap-2">
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-[9px] w-[9px] rounded-full bg-[#3a3a3a]" />
            ))}
          </span>
          Agent shopper
        </div>
        <div className="flex h-[46px] items-center gap-2 border-b border-[#1a1f2e] px-5 font-mono text-[12px] text-[#b3b3b3]">
          <span className="h-2 w-2 rounded-full bg-[#38f37f]" /> Maya · new customer · Luma Botanics
          <span className="ml-auto text-[#717171]">session live</span>
        </div>
        <div
          ref={logRef}
          className="h-[300px] overflow-y-auto px-5 py-4 font-mono text-[12.5px] leading-[21px]"
          aria-live="polite"
        >
          {SCRIPT.slice(0, shown).map((line, i) => (
            <div
              key={i}
              className="animate-fade-up mb-3 grid grid-cols-[64px_1fr] gap-3"
              style={{ ['--rise' as string]: '4px' }}
            >
              <span className={`text-right font-semibold ${ROLE_STYLE[line.role]}`}>
                {line.role}
              </span>
              {line.role === 'tool' ? (
                <span className="text-[#e1e1e1]">
                  <span className="mr-2 rounded-full border border-[#2a3f6b] bg-[#0c1429] px-2 py-0.5 text-[11px] text-[#82b2fd]">
                    {line.chip}
                  </span>
                  {line.call}{' '}
                  {resolved > i ? (
                    <span
                      className={`animate-fade-in ${line.tone === 'bad' ? 'text-[#f25c54]' : 'text-[#38f37f]'}`}
                    >
                      ⟶ {line.result}
                    </span>
                  ) : (
                    <span className="text-[#717171]">{line.pending}</span>
                  )}
                </span>
              ) : (
                <span className={line.role === 'user' ? 'text-[#e1e1e1]' : 'text-[#cfcfcf]'}>
                  {line.text}
                </span>
              )}
            </div>
          ))}
        </div>
        <div className="mx-6 mb-6 border border-[#3e3e3e] px-3 py-3 font-mono text-[13px] text-[#8a8a8a]">
          → Ask the agent to shop for Maya…
          <span className="mt-1 block text-[10px] text-[#555]">
            Store tools the agent can use: get_catalog, quote_cart
          </span>
        </div>
      </div>
    </div>
  )
}
