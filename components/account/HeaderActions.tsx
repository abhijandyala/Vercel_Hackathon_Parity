'use client'

import { ChevronDown, LayoutDashboard, LogOut, Plug } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'

import { signOut, useWorkspace, type Account } from '@/lib/onboarding/workspace'

import { DemoChip, initialsOf } from './ui'

const ITEM =
  'flex w-full items-center gap-2.5 rounded-[14px] px-3 py-2 text-left text-[14px] font-medium text-ink hover:bg-[#f4f4f4]'

/** Avatar button and a small menu: store, Dashboard, Connections, Sign out. */
function AccountMenu({ account }: { account: Account }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) {
      return
    }
    const onPointer = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)

    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const close = () => setOpen(false)

  return (
    <div
      ref={wrap}
      className="relative"
      onBlur={(e) => {
        if (!wrap.current?.contains(e.relatedTarget as Node | null)) {
          close()
        }
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Account: ${account.name}`}
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 items-center gap-2 rounded-full border border-line bg-white py-0 pr-3 pl-1 text-[14px] font-medium text-ink shadow-[inset_0_0_13px_rgba(220,220,220,.8),0_4px_6px_rgba(0,0,0,.1)] transition-colors hover:bg-[#f4f4f4]"
      >
        <span
          aria-hidden="true"
          className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-[12px] font-medium text-white"
        >
          {initialsOf(account)}
        </span>
        <span className="hidden max-w-[140px] truncate sm:inline">{account.name}</span>
        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 text-ink-muted transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <div
          id={menuId}
          className="absolute top-[calc(100%+10px)] right-0 w-[260px] rounded-[24px] border border-black/[0.06] bg-white p-2 shadow-[0_1px_2px_rgba(0,0,0,.04),0_12px_30px_rgba(0,0,0,.1)]"
        >
          <div className="flex flex-col gap-1 border-b border-[#ececec] px-3 pt-2 pb-3">
            <span className="font-mono text-[11px] tracking-[0.08em] text-ink-muted uppercase">
              Workspace
            </span>
            <span className="truncate text-[15px] font-medium text-ink">{account.storeName}</span>
            {account.email && (
              <span className="truncate text-[13px] text-ink-muted">{account.email}</span>
            )}
            <span className="mt-1">
              <DemoChip>{account.kind === 'guest' ? 'Guest' : 'Demo account'}</DemoChip>
            </span>
          </div>
          <ul className="flex flex-col gap-0.5 pt-2">
            <li>
              <Link href="/dashboard" className={ITEM} onClick={close}>
                <LayoutDashboard aria-hidden="true" className="h-4 w-4 text-ink-muted" />
                Dashboard
              </Link>
            </li>
            <li>
              <Link href="/connect" className={ITEM} onClick={close}>
                <Plug aria-hidden="true" className="h-4 w-4 text-ink-muted" />
                Connections
              </Link>
            </li>
            <li>
              <button
                type="button"
                className={ITEM}
                onClick={() => {
                  close()
                  signOut()
                  router.push('/')
                }}
              >
                <LogOut aria-hidden="true" className="h-4 w-4 text-ink-muted" />
                Sign out
              </button>
            </li>
          </ul>
        </div>
      )}
    </div>
  )
}

/**
 * The right side of the header. Signed out (and on the server): the sample links and
 * "Check my store". Signed in: the account menu in place of "Check my store".
 */
export function HeaderActions() {
  const { account } = useWorkspace()

  return (
    <div className="ml-auto flex items-center gap-2">
      <Link
        href="/sample-store"
        className="mr-3 hidden font-medium text-black hover:text-ink-muted md:inline"
      >
        Sample store
      </Link>
      {!account && (
        <Link href="/signup" className="pill pill-sm pill-secondary hidden sm:inline-flex">
          Check my store
        </Link>
      )}
      <Link href="/run" className="pill pill-sm pill-primary">
        Run the sample
      </Link>
      {account && <AccountMenu account={account} />}
    </div>
  )
}
