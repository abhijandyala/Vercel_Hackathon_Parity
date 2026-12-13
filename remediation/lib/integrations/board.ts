/**
 * The team's Vercel board, through @vercel/board 0.80.0 (API read from
 * node_modules/@vercel/board/dist/client-uw6uE979.d.mts and docs/01-board/11-tasks.md,
 * docs/04-reference/02-board.md):
 *
 * - `board({ name })` is the team's board by name; without one, the team's default board.
 *   `board()` does not read BOARD_NAME itself (only the CLI does), so we pass it.
 * - `.as('parity-repair')` writes as that profile. A flat name: one path part.
 * - `tasks.claim(id, { token, lease })` claims by ID with our own token (32 bytes base64url, 43 chars).
 *   Claiming again with the same token while we hold it answers the claim as it is. 409 codes:
 *   task_claimed, task_waiting, task_blocked, task_finished, task_assigned.
 * - `tasks.held(id, { epoch, token })` gives renew/release/complete/fail/block from another
 *   process; a claim that's over throws 409 `claim_lost`. Vercel's board leases 300 s at most.
 * - `reply(id, { text, id: idempotencyKey, attachments })`; `posted(id)` reads our own post by key.
 * - `block('name@1', data)` writes a ```json#name@1 fence; reads return `blocks: {schema, version, data}[]`.
 */
import { createHmac } from 'node:crypto'
import { block, board, BoardError, type Attachment, type Board, type MessageView } from '@vercel/board'
import { optionalEnv, requireEnv } from './env'

export const PROFILE = 'parity-repair'
export const PARITY_EVENT_SCHEMA = 'parity-event@1'
/** Vercel's board gives 300 s at most; asking for more is capped. */
export const LEASE_SECONDS = 300
const TEXT_MAX = 10_000
const RESULT_MAX = 1_000

/** The fields of a Parity event envelope this module reads. A full ParityEvent fits it. */
export type EnvelopeLike = {
  version: string
  event_id: string
  case_id: string
  run_id: string
  kind: string
  owner: number
  at: string
  data: Record<string, unknown>
}

let cached: Board | undefined

/** The board handle, acting as `parity-repair`. */
export function team(): Board {
  if (!cached) {
    const name = optionalEnv('BOARD_NAME')?.trim()
    cached = board(name ? { name } : {}).as(PROFILE)
  }
  return cached
}

/** Test hook: forget the cached handle. */
export function resetBoardHandle(): void {
  cached = undefined
}

/** HMAC-SHA256(CLAIM_SECRET, runKey) as base64url: 43 characters, the same in every process of a run. */
export function claimToken(runKey: string): string {
  return createHmac('sha256', requireEnv('CLAIM_SECRET')).update(runKey).digest('base64url')
}

const isBoardError = (e: unknown, code?: string): e is BoardError =>
  e instanceof BoardError && (code === undefined || e.code === code)

export type ClaimOutcome =
  | { held: true; epoch: number; until: string; task: MessageView }
  | { held: false; reason: string; holder?: string | null }

async function root(taskId: string): Promise<MessageView> {
  return (await team().thread(taskId, { limit: 1 })).message
}

/**
 * Claims the task for this run. Idempotent for the same `runKey`: the board answers our own live
 * claim as it is. A task someone else holds answers `{ held: false, reason: 'task_claimed', holder }`.
 */
export async function claimTask(taskId: string, runKey: string): Promise<ClaimOutcome> {
  try {
    const claim = await team().tasks.claim(taskId, { token: claimToken(runKey), lease: LEASE_SECONDS })
    return { held: true, epoch: claim.epoch, until: claim.until, task: claim.task }
  } catch (error) {
    if (!isBoardError(error) || error.status !== 409) throw error
    if (error.code === 'task_claimed') {
      const holder = await root(taskId)
        .then((m) => m.task?.claim?.actor ?? null)
        .catch(() => null)
      return { held: false, reason: error.code, holder }
    }
    return { held: false, reason: error.code }
  }
}

async function heldTask(taskId: string, runKey: string) {
  const task = (await root(taskId)).task
  if (!task) throw new Error(`#${taskId} is not a task`)
  return team().tasks.held(taskId, { epoch: task.epoch, token: claimToken(runKey) })
}

export type RenewOutcome = { held: true; until: string } | { held: false; reason: string }

/** Extends our lease from now. `{ held: false }` when the claim is over (lease ran out, released, taken). */
export async function renewClaim(taskId: string, runKey: string): Promise<RenewOutcome> {
  try {
    const renewed = await (await heldTask(taskId, runKey)).renew(LEASE_SECONDS)
    return { held: true, until: renewed.until }
  } catch (error) {
    if (isBoardError(error, 'claim_lost')) return { held: false, reason: 'claim_lost' }
    throw error
  }
}

export type SettleOutcome = { ok: true; task: MessageView } | { ok: false; reason: string }

async function settle(taskId: string, runKey: string, act: (h: Awaited<ReturnType<typeof heldTask>>) => Promise<MessageView>): Promise<SettleOutcome> {
  try {
    return { ok: true, task: await act(await heldTask(taskId, runKey)) }
  } catch (error) {
    if (isBoardError(error, 'claim_lost')) return { ok: false, reason: 'claim_lost' }
    throw error
  }
}

const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1)}…` : s)

export function completeTask(taskId: string, runKey: string, result: string): Promise<SettleOutcome> {
  return settle(taskId, runKey, (h) => h.complete(clip(result, RESULT_MAX)))
}

/** Holds the task for a person (ends our claim). `kind`: e.g. `awaiting_approval`, `needs_input`. */
export function blockTask(taskId: string, runKey: string, reason: string, kind?: string): Promise<SettleOutcome> {
  return settle(taskId, runKey, (h) => h.block(clip(reason, RESULT_MAX), kind ? { kind } : undefined))
}

export function failTask(taskId: string, runKey: string, reason: string): Promise<SettleOutcome> {
  return settle(taskId, runKey, (h) => h.fail(clip(reason, RESULT_MAX)))
}

export function releaseTask(taskId: string, runKey: string): Promise<SettleOutcome> {
  return settle(taskId, runKey, (h) => h.release())
}

// ---------------------------------------------------------------------------------------------
// Replies with data blocks
// ---------------------------------------------------------------------------------------------

export type ReplyExtras = {
  /** One line for people; defaults to `<kind> · <case_id>`. */
  summary?: string
  /** Built-in `git-commit@1`: full 40-hex lowercase SHA and the commit's first line. */
  commit?: { sha: string; title: string }
  /** Built-in `vercel-deployment@1`: https URL, optional full SHA. */
  deployment?: { url: string; gitSha?: string }
}

/** A text attachment, e.g. the repair diff, uploaded as `text/plain`. */
export type TextAttachment = { name: string; text: string; type?: string }

const FULL_SHA = /^[0-9a-f]{40}$|^[0-9a-f]{64}$/

/**
 * The reply's text: a human summary, then a `parity-event@1` block, then the optional built-in
 * blocks. Built-in blocks are left out when their data wouldn't match the board's schema
 * (`git-commit@1` needs a full lowercase SHA; `vercel-deployment@1` an https URL), so a malformed
 * optional block never stops the event itself from posting.
 */
export function buildReplyText(event: EnvelopeLike, extras: ReplyExtras = {}): string {
  const parts = [extras.summary?.trim() || `${event.kind} · ${event.case_id}`]
  parts.push(block(PARITY_EVENT_SCHEMA, event as unknown as Record<string, unknown>))
  const c = extras.commit
  if (c && FULL_SHA.test(c.sha) && c.title.trim() !== '') {
    const title = c.title.split('\n')[0].slice(0, 1024)
    parts.push(block('git-commit@1', { sha: c.sha, title }))
  }
  const d = extras.deployment
  if (d && d.url.startsWith('https://') && d.url.length <= 2048) {
    parts.push(block('vercel-deployment@1', d.gitSha && FULL_SHA.test(d.gitSha) ? { url: d.url, gitSha: d.gitSha } : { url: d.url }))
  }
  return parts.join('\n\n')
}

export type ReplyOutcome = { message: MessageView; alreadyPosted: boolean }

async function ownPost(id: string): Promise<MessageView | null> {
  try {
    return await team().posted(id)
  } catch (error) {
    if (isBoardError(error) && error.status === 404) return null
    throw error
  }
}

/**
 * Posts `event` in the task's thread, idempotently by `event.event_id`: a retry returns the reply
 * that already landed (and uploads nothing again). Throws when the text would pass the board's
 * 10,000-character limit: keep large evidence in Blob and reference it.
 */
export async function replyEvent(
  taskId: string,
  event: EnvelopeLike,
  extras: ReplyExtras = {},
  attachments: TextAttachment[] = [],
): Promise<ReplyOutcome> {
  const text = buildReplyText(event, extras)
  if (text.length > TEXT_MAX) {
    throw new Error(`board reply for ${event.event_id} is ${text.length} characters, over ${TEXT_MAX}`)
  }
  const existing = await ownPost(event.event_id)
  if (existing) return { message: existing, alreadyPosted: true }

  const files: Attachment[] = []
  for (const a of attachments) {
    files.push(await team().upload({ data: new Blob([a.text], { type: a.type ?? 'text/plain' }), name: a.name, type: a.type ?? 'text/plain' }))
  }
  try {
    const message = await team().reply(taskId, {
      text,
      id: event.event_id,
      ...(files.length > 0 ? { attachments: files } : {}),
    })
    return { message, alreadyPosted: false }
  } catch (error) {
    if (isBoardError(error, 'duplicate_id')) {
      const landed = await ownPost(event.event_id)
      if (landed) return { message: landed, alreadyPosted: true }
    }
    throw error
  }
}

// ---------------------------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------------------------

export type ThreadMessage = {
  id: string
  text: string
  createdAt: string
  /** `<principal>+<profile>` or the principal, from the board's verified author. */
  actor: string
  authorKind: string | null
  /** True when a sync brought it in from a platform: such messages never carry blocks. */
  external: boolean
  blocks: { schema: string; version: number; data: Record<string, unknown> }[]
  /** The data of each `parity-event@1` block, in order. */
  parityEvents: Record<string, unknown>[]
  attachments: { id: string; name: string; type: string; size: number }[]
}

export type Thread = { root: ThreadMessage; replies: ThreadMessage[]; task: MessageView['task'] }

function toThreadMessage(m: MessageView): ThreadMessage {
  return {
    id: m.id,
    text: m.text,
    createdAt: m.createdAt,
    actor: m.by.actor,
    authorKind: m.author?.kind ?? null,
    external: m.from !== null,
    blocks: m.blocks,
    parityEvents: m.blocks.filter((b) => b.schema === 'parity-event' && b.version === 1).map((b) => b.data),
    attachments: m.attachments.map(({ id, name, type, size }) => ({ id, name, type, size })),
  }
}

/** The whole thread, root and every reply in order, with parsed blocks. */
export async function readThread(taskId: string): Promise<Thread> {
  const first = await team().thread(taskId)
  const replies = [...first.replies]
  let after = replies.at(-1)?.id
  for (let page = 0; after && page < 50; page++) {
    const next = await team().thread(taskId, { after })
    if (next.replies.length === 0) break
    replies.push(...next.replies)
    after = next.replies.at(-1)!.id
  }
  return { root: toThreadMessage(first.message), replies: replies.map(toThreadMessage), task: first.message.task }
}
