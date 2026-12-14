/**
 * Turns a finished Setup into the data of one `run.requested` (PRD page 5).
 *
 * Pure: the same workspace always gives the same object. Nothing is sent from here; the live
 * feed is not connected yet. Phase 9 can pass the result to `buildRunRequested` in
 * `lib/feed/outbound.ts` once it is.
 */
import type { RunRequested } from '@/lib/contract/schemas'

import { platformById } from './platforms'
import type { Connection, OfferRule, Workspace } from './workspace'

export type RunRequestData = RunRequested['data']

/** The first connected store; a connected source or public URL only if no store is. */
export function checkTarget(connections: Connection[]): Connection | undefined {
  const connected = connections.filter((c) => c.status === 'connected')

  return connected.find((c) => platformById(c.platform)?.kind === 'store') ?? connected[0]
}

/** FNV-1a, 32 bit: short, stable, and good enough to tell offer sets apart. */
function hash(text: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }

  return (h >>> 0).toString(36).toUpperCase().padStart(7, '0')
}

/**
 * A stable id for a set of offer rules. Rule ids and order are ignored, so the same offers
 * written again give the same snapshot, and any change to what a shopper should get gives a
 * new one.
 */
export function offerSnapshot(offers: OfferRule[]): string {
  const lines = offers
    .map((o) =>
      [
        o.label.trim().toLowerCase(),
        o.appliesTo,
        o.percentOff ?? 0,
        o.freeShipping ? 'free-shipping' : 'paid-shipping',
      ].join('|'),
    )
    .sort()

  return `OFFERS-${hash(lines.join('\n'))}`
}

/** The `run.requested` data for this workspace, or `null` if setup or a connection is missing. */
export function buildRunRequest(workspace: Workspace): RunRequestData | null {
  const setup = workspace.setup
  const target = checkTarget(workspace.connections)
  const variant = setup?.products[0]?.id
  if (!setup || !target || !variant || setup.cohorts.length === 0) {
    return null
  }

  return {
    store_ref: `${target.platform}:${target.displayName}`,
    scenario: 'holiday_offer',
    variant,
    market: setup.market,
    currency: setup.currency,
    quantity: 1,
    cohort: [...setup.cohorts],
    target_revision: 'live',
    permission_ref: `${target.platform}:read-only`,
    snapshot: offerSnapshot(setup.offers),
  }
}
