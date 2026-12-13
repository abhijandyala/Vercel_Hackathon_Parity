'use client'

import {
  BadgeCheck,
  Bot,
  Check,
  CircleAlert,
  Gift,
  Globe,
  Rss,
  ShieldCheck,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'

import { ParityMark } from '@/components/ParityMark'

import { Avatar } from './Avatar'
import { useInView } from './useInView'

type State = {
  key: string
  tab: string
  icon: LucideIcon
  badgeIcon: LucideIcon
  color: string
  soft: string
  leafBorder: string
  badgeBorder: string
  line: string
  dashed: boolean
  chips?: string[]
  leaves: { title: string; sub: string; badge: string }[]
  captions: { title: string; body: string }[]
}

const STATES: State[] = [
  {
    key: 'unchecked',
    tab: 'Unchecked',
    icon: CircleAlert,
    badgeIcon: TriangleAlert,
    color: '#d61f20',
    soft: '#fbeced',
    leafBorder: '#f5c1c0',
    badgeBorder: '#f5b5b0',
    line: '#f29e9b',
    dashed: true,
    leaves: [
      { title: 'Website cart', sub: 'New customer sees $31.99', badge: 'Looks fine' },
      { title: 'AI agent quote', sub: 'Same customer, $39.99', badge: '$8 too high' },
      { title: 'Returning customer', sub: 'Never checked', badge: 'Unchecked' },
    ],
    captions: [
      {
        title: 'The cart looks right',
        body: 'Sarah sees the sale price and assumes everyone does.',
      },
      {
        title: 'The agent misses the deal',
        body: 'An AI agent is quoted $39.99 for the same item.',
      },
      {
        title: 'Nobody checks the rest',
        body: 'Without a returning customer, a fix could give the deal to everyone.',
      },
    ],
  },
  {
    key: 'compared',
    tab: 'Compared by Parity',
    icon: ShieldCheck,
    badgeIcon: Check,
    color: '#13983e',
    soft: '#e9f6ec',
    leafBorder: '#c3e4c9',
    badgeBorder: '#bdd8c4',
    line: '#89c999',
    dashed: false,
    chips: ['Same item', 'Same shopper', 'Same moment'],
    leaves: [
      { title: 'Website cart', sub: 'New customer: $31.99', badge: 'Expected' },
      { title: 'AI agent quote', sub: 'New customer: $39.99', badge: 'Mismatch' },
      { title: 'Returning customer', sub: '$39.99 + $5 shipping', badge: 'Correct' },
    ],
    captions: [
      {
        title: 'Same customer, two ways in',
        body: 'Parity shops as one new customer on the website and through an agent.',
      },
      {
        title: 'Exactly where it differs',
        body: 'The 20% discount is on the website and missing for the agent.',
      },
      {
        title: 'A check that must not change',
        body: 'A returning customer is tested every time and must still pay full price.',
      },
    ],
  },
  {
    key: 'proven',
    tab: 'Proven fix',
    icon: BadgeCheck,
    badgeIcon: BadgeCheck,
    color: '#1e57e7',
    soft: '#ebf0fd',
    leafBorder: '#becff9',
    badgeBorder: '#b9c5e5',
    line: '#85a2f3',
    dashed: false,
    chips: ['Factory preview P1', 'Fresh retest', 'Your approval'],
    leaves: [
      { title: 'Website cart', sub: 'Still $31.99', badge: 'Pass' },
      { title: 'AI agent quote', sub: 'Now $31.99 too', badge: 'Fixed' },
      { title: 'Returning customer', sub: 'Still $39.99 + $5', badge: 'Unchanged' },
    ],
    captions: [
      {
        title: 'Fixed in an isolated preview',
        body: 'Factory changes a preview copy. The live store is never touched.',
      },
      {
        title: 'Retested by someone else',
        body: 'A separate verifier reruns both customers on that exact preview.',
      },
      {
        title: 'You approve that revision',
        body: 'Sarah approves P1 for release review. Nothing ships without her.',
      },
    ],
  },
]

const AUTO_MS = 6500

/** A vertical connector with a dot that flows down it every 1.5 s (reference: 22–24 px/s, cascading phases). */
function Wire({ s, height = 35, phase = 0 }: { s: State; height?: number; phase?: number }) {
  return (
    <div className="relative mx-auto" style={{ height, width: 2 }}>
      <div
        className="absolute inset-0 mx-auto w-0"
        style={{ borderLeft: `1.5px ${s.dashed ? 'dashed' : 'solid'} ${s.line}` }}
      />
      <span
        className="absolute left-1/2 h-[7px] w-[7px] rounded-full"
        style={{
          backgroundColor: s.color,
          boxShadow: `0 0 0 3px ${s.color}33`,
          animation: `flow-y 1.5s linear ${phase}s infinite`,
        }}
      />
    </div>
  )
}

function Port({ edge }: { edge: 'top' | 'bottom' }) {
  return (
    <span
      className={`absolute left-1/2 h-1.5 w-1.5 -translate-x-1/2 border border-[#aaa] bg-white ${
        edge === 'top' ? '-top-[3.5px]' : '-bottom-[3.5px]'
      }`}
    />
  )
}

function Node({ children, width }: { children: React.ReactNode; width: number }) {
  return (
    <div
      className="relative mx-auto flex h-[57px] w-max items-center gap-3 rounded-[2px] border border-line bg-white px-3 whitespace-nowrap shadow-[0_4px_12px_rgba(0,0,0,.06)]"
      style={{ minWidth: width }}
    >
      <Port edge="top" />
      {children}
      <Port edge="bottom" />
    </div>
  )
}

function Tile({ icon: Icon, className = '' }: { icon: LucideIcon; className?: string }) {
  return (
    <span
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border border-[#e2e2e2] ${className}`}
    >
      <Icon aria-hidden="true" className="h-4 w-4" />
    </span>
  )
}

function Diagram({ s }: { s: State }) {
  const BadgeIcon = s.badgeIcon

  return (
    <div className="min-w-[940px] py-10">
      <Node width={250}>
        <Tile icon={Gift} className="bg-[#f0f0f0] text-[#555]" />
        <span className="text-[15px] font-medium text-black">
          Holiday offer: 20% off first order
        </span>
      </Node>
      <Wire s={s} phase={0} />
      <Node width={250}>
        <Tile icon={Globe} className="text-[#0f0f0f]" />
        <Tile icon={Bot} className="text-brand" />
        <Tile icon={Rss} className="text-[#d97757]" />
        <span className="text-[15px] font-medium text-black">Website and AI agents</span>
      </Node>
      <Wire s={s} phase={0.35} />

      {s.chips ? (
        <div
          key={`bar-${s.key}`}
          className="animate-fade-in relative mx-auto flex h-[63px] w-[935px] items-center justify-center gap-2.5 rounded-[2px] border border-[#c8d0e5] bg-[linear-gradient(180deg,#fff,#f0f5fd)] shadow-[0_12px_30px_rgba(30,87,231,.10)]"
        >
          <span className="absolute -top-[11px] left-[19px] flex h-[21px] items-center gap-1 rounded-[2px] bg-[#0d0d0d] px-2 text-[11px] font-semibold text-white">
            <ParityMark className="h-3 w-3" /> Parity
          </span>
          <Port edge="top" />
          {s.chips.map((c) => (
            <span
              key={c}
              className="flex h-6 items-center gap-1.5 rounded-full border border-line bg-white px-2.5 text-[13px] text-[#333]"
            >
              <span className="h-[5px] w-[5px] rounded-full" style={{ backgroundColor: s.color }} />
              {c}
            </span>
          ))}
          <Port edge="bottom" />
        </div>
      ) : (
        <div
          key="none"
          className="animate-fade-in relative mx-auto flex h-[63px] w-[230px] items-center justify-center gap-2 rounded-[2px] border border-dashed border-[#f2b9b6] bg-[#fbf0f0] text-[14px] font-medium text-[#ae3130]"
        >
          <Port edge="top" />
          <CircleAlert aria-hidden="true" className="h-4 w-4" />
          Nothing compares them
          <Port edge="bottom" />
        </div>
      )}

      <Wire s={s} phase={0.75} />
      {/* The bus: a horizontal rail from the first leaf's center to the last */}
      <div className="relative mx-auto w-[914px]">
        <div
          className="mx-[145px]"
          style={{ borderTop: `1.5px ${s.dashed ? 'dashed' : 'solid'} ${s.line}` }}
        />
        <div className="grid grid-cols-3 gap-[22px]">
          {s.leaves.map((leaf, i) => (
            <div key={leaf.title}>
              <Wire s={s} height={40} phase={1.05 + i * 0.12} />
              <div
                className="relative flex h-[69px] items-center gap-3 rounded-[4px] border bg-white px-4 shadow-[0_1px_2px_rgba(0,0,0,.05),0_10px_24px_rgba(0,0,0,.07)] transition-colors duration-150"
                style={{ borderColor: s.leafBorder }}
              >
                <Port edge="top" />
                <span className="relative">
                  <Avatar person={i === 2 ? 'daniel' : 'maya'} size={38} />
                  <span className="absolute -right-1 -bottom-1 flex h-[18px] w-[18px] items-center justify-center rounded-full border border-[#e2e2e2] bg-white text-[#555]">
                    {i === 1 ? (
                      <Bot aria-hidden="true" className="h-2.5 w-2.5" />
                    ) : (
                      <Globe aria-hidden="true" className="h-2.5 w-2.5" />
                    )}
                  </span>
                </span>
                <span className="flex flex-col">
                  <span className="text-[15px] font-medium text-black">{leaf.title}</span>
                  <span
                    key={`${s.key}-sub`}
                    className="text-[13px] text-ink-muted"
                    style={{ animation: 'fade-in 0.15s ease-out 0.45s both' }}
                  >
                    {leaf.sub}
                  </span>
                </span>
                <span
                  key={`${s.key}-badge`}
                  className="absolute -top-[9px] right-3.5 flex h-[18px] items-center gap-1 rounded-full border px-2 text-[11px] font-semibold"
                  style={{
                    backgroundColor: s.soft,
                    borderColor: s.badgeBorder,
                    color: s.color,
                    animation: `fade-in 0.15s ease-out ${0.25 + i * 0.1}s both`,
                  }}
                >
                  <BadgeIcon aria-hidden="true" className="h-2.5 w-2.5" />
                  {leaf.badge}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/**
 * "The problem": three tabs that auto-advance every 6.5 s once in view (a click stops autoplay),
 * over a node diagram whose state, colors and captions change with the tab.
 */
export function ProblemDiagram() {
  const [active, setActive] = useState(0)
  const [auto, setAuto] = useState(true)
  const [ref, inView] = useInView<HTMLDivElement>(0.3)
  const s = STATES[active]!

  return (
    <div ref={ref}>
      <div className="overflow-hidden border border-[#e1e1e1] bg-white">
        <div
          role="tablist"
          aria-label="How offers are checked"
          className="grid grid-cols-3 border-b border-[#e1e1e1]"
        >
          {STATES.map((t, i) => {
            const on = i === active
            const Icon = t.icon

            return (
              <button
                key={t.key}
                role="tab"
                aria-selected={on}
                aria-controls="problem-panel"
                onClick={() => {
                  setActive(i)
                  setAuto(false)
                }}
                className={`relative flex h-[63px] items-center gap-3 px-3 text-left text-[15px] font-medium sm:px-5 ${
                  i > 0 ? 'border-l border-[#e1e1e1]' : ''
                } ${on ? 'bg-white text-ink' : 'bg-[#f7f7f7] text-[#888]'}`}
              >
                <span
                  className="hidden h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[4px] sm:flex"
                  style={{
                    backgroundColor: on ? t.soft : '#ececec',
                    color: on ? t.color : '#a5a5a5',
                  }}
                >
                  <Icon aria-hidden="true" className="h-4 w-4" />
                </span>
                {t.tab}
                {on && (
                  <span
                    key={`${active}-${auto}`}
                    className="absolute bottom-[-1px] left-0 h-0.5"
                    style={{
                      backgroundColor: t.color,
                      width: auto ? undefined : '100%',
                      animation: auto ? `progress ${AUTO_MS}ms linear both` : undefined,
                      animationPlayState: inView ? 'running' : 'paused',
                    }}
                    onAnimationEnd={() => auto && setActive((active + 1) % STATES.length)}
                  />
                )}
              </button>
            )
          })}
        </div>
        <div
          id="problem-panel"
          role="tabpanel"
          className="overflow-x-auto bg-white"
          style={{
            backgroundImage:
              'radial-gradient(#ececec 1px, transparent 1px), linear-gradient(#f6f6f6 1px, transparent 1px), linear-gradient(90deg, #f6f6f6 1px, transparent 1px)',
            backgroundSize: '16px 16px, 48px 48px, 48px 48px',
          }}
        >
          <Diagram s={s} />
        </div>
      </div>
      <ol
        key={s.key}
        className="mt-[30px] grid gap-8 md:grid-cols-3"
        style={{ animation: 'fade-in 0.3s ease-out 0.1s both' }}
      >
        {s.captions.map((c, i) => (
          <li key={c.title} className="max-w-[445px]">
            <span className="flex items-center gap-2 font-mono text-[11px] font-medium tracking-[2px] text-[#9f9f9f]">
              <span className="h-[5px] w-[5px] rounded-full" style={{ backgroundColor: s.color }} />
              0{i + 1}
            </span>
            <h3 className="mt-4 text-[clamp(18px,1.4vw,22px)] leading-[1.3] font-medium tracking-[-0.015em] text-ink">
              {c.title}. <span className="text-[#8a8a8a]">{c.body}</span>
            </h3>
          </li>
        ))}
      </ol>
    </div>
  )
}
