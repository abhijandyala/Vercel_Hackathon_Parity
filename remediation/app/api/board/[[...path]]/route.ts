/**
 * The Board mount (@vercel/board 0.80, docs/01-board/01-mounting.md and 06-watchers.md):
 * `team.fetch` answers Vercel's wake-ups for this deployment's watchers.
 *
 * Watcher `repair` tails channel `parity` and feeds `parity-event@1` blocks in new
 * messages into the same inbox as POST /api/events. Board identity stands in for the
 * HMAC signature only for authors listed for the owner the event claims
 * (PARITY_BOARD_ACTORS_P1 / _P2, see lib/store/board-inbound.ts); with neither list set,
 * nothing comes in this way. The contract parse and kind→owner check still apply, and our
 * own owner-3 events are ignored. Registered only on the production deployment, so a
 * preview or `next dev` never runs a second copy of the watcher.
 */
import { board, type WatcherContext } from '@vercel/board'
import { checkBoardWriter } from '@/lib/store/board-inbound'
import { ingest } from '@/lib/store/inbox'
import { liveInboxDeps } from '@/lib/store/inbox-live'

const PARITY_EVENT = 'parity-event'

async function onParityMessage({ event }: WatcherContext) {
  if (event.type !== 'message.posted' || !event.message) return
  // Platform messages (Slack, GitHub) carry no verified blocks; only board writes do.
  const blocks = event.message.blocks.filter((b) => b.schema === PARITY_EVENT && b.version === 1)
  if (blocks.length === 0) return
  const actor = event.message.by?.actor
  const deps = liveInboxDeps()
  for (const b of blocks) {
    if (b.data.owner === 3) continue // our own replies
    const writer = checkBoardWriter(actor, b.data.owner)
    if (writer !== 'allowed') {
      if (writer === 'actor_not_allowed') {
        console.warn(`[parity] board ${event.message.id}: ignored event claiming owner ${String(b.data.owner)} from ${actor ?? 'unknown'}`)
      }
      continue
    }
    const result = await ingest(deps, b.data)
    if (result.status >= 500) throw new Error(`inbox ${result.body.reason ?? result.status}`) // retried by the board
    if (result.body.outcome !== 'ignored' && result.body.outcome !== 'duplicate') {
      console.info(`[parity] board ${event.message.id}: ${result.body.event_id ?? '?'} ${result.body.outcome}${result.body.reason ? ` (${result.body.reason})` : ''}`)
    }
  }
}

const name = process.env.BOARD_NAME?.trim()
const production = process.env.VERCEL_ENV === 'production'

const team = board({
  ...(name ? { name } : {}),
  ...(production ? { watch: { repair: { tail: 'parity', run: onParityMessage } } } : {}),
})

export const GET = team.fetch
export const POST = team.fetch
