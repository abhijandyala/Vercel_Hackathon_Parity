import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { BoardError } from '@vercel/board'
import { checkDefinition, checkValue, findBlocks } from '@vercel/board/schemas'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const fake = vi.hoisted(() => {
  const held = { renew: vi.fn(), complete: vi.fn(), block: vi.fn(), fail: vi.fn(), release: vi.fn() }
  const handle = {
    tasks: { claim: vi.fn(), held: vi.fn(() => held) },
    thread: vi.fn(),
    reply: vi.fn(),
    posted: vi.fn(),
    upload: vi.fn(),
  }
  const as = vi.fn(() => handle)
  const boardFn = vi.fn(() => ({ as }))
  return { held, handle, as, boardFn }
})

vi.mock('@vercel/board', async (importOriginal) => {
  const real = await importOriginal<typeof import('@vercel/board')>()
  return { ...real, board: fake.boardFn }
})

const mod = await import('./board')

const event = {
  version: '1.1',
  event_id: 'p3:LUMA-01:1:preview.ready',
  case_id: 'LUMA-01',
  run_id: 'run_1',
  kind: 'preview.ready',
  owner: 3,
  at: '2026-12-13T21:00:00Z',
  data: { preview_url: 'https://x.vercel.app', attempt: 1 },
}
const SHA = 'a'.repeat(40)

beforeEach(() => {
  vi.stubEnv('CLAIM_SECRET', 'secret')
  vi.stubEnv('BOARD_NAME', '')
  mod.resetBoardHandle()
  vi.clearAllMocks()
  fake.handle.thread.mockResolvedValue({ message: { task: { epoch: 4, claim: { actor: 'vercel:project:prj_o+other' } } }, replies: [] })
})
afterEach(() => vi.unstubAllEnvs())

describe('claim token', () => {
  it('is HMAC-SHA256(CLAIM_SECRET, runKey) base64url, 43 chars, deterministic', () => {
    const t = mod.claimToken('run_1')
    expect(t).toBe(createHmac('sha256', 'secret').update('run_1').digest('base64url'))
    expect(t).toHaveLength(43)
    expect(t).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(mod.claimToken('run_1')).toBe(t)
    expect(mod.claimToken('run_2')).not.toBe(t)
  })
})

describe('handle', () => {
  it('uses the default board as parity-repair, or BOARD_NAME when set', () => {
    mod.team()
    expect(fake.boardFn).toHaveBeenLastCalledWith({})
    expect(fake.as).toHaveBeenLastCalledWith('parity-repair')
    mod.resetBoardHandle()
    vi.stubEnv('BOARD_NAME', 'parity-demo')
    mod.team()
    expect(fake.boardFn).toHaveBeenLastCalledWith({ name: 'parity-demo' })
  })
})

describe('claimTask', () => {
  it('claims by ID with our token and a 300 s lease', async () => {
    fake.handle.tasks.claim.mockResolvedValue({ epoch: 5, until: 'u', token: 'x', task: { id: 't1' } })
    const r = await mod.claimTask('t1', 'run_1')
    expect(r).toMatchObject({ held: true, epoch: 5, until: 'u' })
    expect(fake.handle.tasks.claim).toHaveBeenCalledWith('t1', { token: mod.claimToken('run_1'), lease: 300 })
  })

  it('reports the holder on 409 task_claimed', async () => {
    fake.handle.tasks.claim.mockRejectedValue(new BoardError('task_claimed', 'held', 409))
    expect(await mod.claimTask('t1', 'run_1')).toEqual({ held: false, reason: 'task_claimed', holder: 'vercel:project:prj_o+other' })
  })

  it('reports other 409s by code and rethrows the rest', async () => {
    fake.handle.tasks.claim.mockRejectedValueOnce(new BoardError('task_finished', 'done', 409))
    expect(await mod.claimTask('t1', 'run_1')).toEqual({ held: false, reason: 'task_finished' })
    fake.handle.tasks.claim.mockRejectedValueOnce(new BoardError('forbidden', 'no', 403))
    await expect(mod.claimTask('t1', 'run_1')).rejects.toThrow('no')
  })
})

describe('held writes', () => {
  it('renews with the root epoch and our token', async () => {
    fake.held.renew.mockResolvedValue({ until: 'later' })
    expect(await mod.renewClaim('t1', 'run_1')).toEqual({ held: true, until: 'later' })
    expect(fake.handle.tasks.held).toHaveBeenCalledWith('t1', { epoch: 4, token: mod.claimToken('run_1') })
    expect(fake.held.renew).toHaveBeenCalledWith(300)
  })

  it('turns claim_lost into held:false / ok:false', async () => {
    fake.held.renew.mockRejectedValue(new BoardError('claim_lost', 'over', 409))
    expect(await mod.renewClaim('t1', 'run_1')).toEqual({ held: false, reason: 'claim_lost' })
    fake.held.complete.mockRejectedValue(new BoardError('claim_lost', 'over', 409))
    expect(await mod.completeTask('t1', 'run_1', 'done')).toEqual({ ok: false, reason: 'claim_lost' })
  })

  it('completes and blocks', async () => {
    fake.held.complete.mockResolvedValue({ id: 't1' })
    fake.held.block.mockResolvedValue({ id: 't1' })
    expect(await mod.completeTask('t1', 'run_1', 'released')).toMatchObject({ ok: true })
    expect(fake.held.complete).toHaveBeenCalledWith('released')
    await mod.blockTask('t1', 'run_1', 'approve?', 'awaiting_approval')
    expect(fake.held.block).toHaveBeenCalledWith('approve?', { kind: 'awaiting_approval' })
  })
})

describe('reply text and blocks', () => {
  const schema = JSON.parse(readFileSync(join(process.cwd(), 'board/schemas/parity-event.json'), 'utf8'))

  it('the schema is one the board accepts, and the event matches it', () => {
    expect(checkDefinition(schema)).toBeNull()
    expect(checkValue(schema, event)).toBeNull()
    expect(checkValue(schema, { ...event, data: undefined })).not.toBeNull()
  })

  it('writes a summary, the parity-event block, and valid built-in blocks', () => {
    const text = mod.buildReplyText(event, {
      summary: 'Preview ready',
      commit: { sha: SHA, title: 'fix: honor loyalty discount\n\nbody' },
      deployment: { url: 'https://x.vercel.app', gitSha: SHA },
    })
    expect(text.startsWith('Preview ready\n\n')).toBe(true)
    const blocks = findBlocks(text)
    expect(blocks.map((b) => b.id)).toEqual(['parity-event@1', 'git-commit@1', 'vercel-deployment@1'])
    expect(blocks[0].data).toEqual(event)
    expect(blocks[1].data).toEqual({ sha: SHA, title: 'fix: honor loyalty discount' })
    expect(blocks[2].data).toEqual({ url: 'https://x.vercel.app', gitSha: SHA })
  })

  it('leaves out built-in blocks whose data the board would refuse', () => {
    const text = mod.buildReplyText(event, { commit: { sha: 'abc123', title: 't' }, deployment: { url: 'http://x' } })
    expect(findBlocks(text).map((b) => b.id)).toEqual(['parity-event@1'])
    expect(text.startsWith('preview.ready · LUMA-01')).toBe(true)
  })
})

describe('replyEvent', () => {
  it('posts with id = event_id and uploads a diff as text/plain', async () => {
    fake.handle.posted.mockRejectedValue(new BoardError('post_not_found', 'none', 404))
    fake.handle.upload.mockResolvedValue({ id: 'att1', name: 'repair.diff', type: 'text/plain', size: 3 })
    fake.handle.reply.mockResolvedValue({ id: 'msg_1' })
    const r = await mod.replyEvent('t1', event, {}, [{ name: 'repair.diff', text: '+x\n' }])
    expect(r).toEqual({ message: { id: 'msg_1' }, alreadyPosted: false })
    const [upload] = fake.handle.upload.mock.calls[0] as unknown as [{ data: Blob; name: string; type: string }]
    expect(upload.name).toBe('repair.diff')
    expect(upload.type).toBe('text/plain')
    expect(await upload.data.text()).toBe('+x\n')
    expect(fake.handle.reply).toHaveBeenCalledWith('t1', expect.objectContaining({ id: event.event_id, attachments: [expect.objectContaining({ id: 'att1' })] }))
  })

  it('returns the reply that already landed without uploading again', async () => {
    fake.handle.posted.mockResolvedValue({ id: 'msg_0' })
    const r = await mod.replyEvent('t1', event, {}, [{ name: 'a.diff', text: 'x' }])
    expect(r).toEqual({ message: { id: 'msg_0' }, alreadyPosted: true })
    expect(fake.handle.upload).not.toHaveBeenCalled()
    expect(fake.handle.reply).not.toHaveBeenCalled()
  })

  it('treats duplicate_id as already posted', async () => {
    fake.handle.posted.mockRejectedValueOnce(new BoardError('post_not_found', 'none', 404)).mockResolvedValueOnce({ id: 'msg_9' })
    fake.handle.reply.mockRejectedValue(new BoardError('duplicate_id', 'dup', 409))
    expect(await mod.replyEvent('t1', event)).toEqual({ message: { id: 'msg_9' }, alreadyPosted: true })
  })

  it('refuses text over 10,000 characters', async () => {
    await expect(mod.replyEvent('t1', { ...event, data: { big: 'x'.repeat(10_000) } })).rejects.toThrow('over 10000')
  })
})

describe('readThread', () => {
  it('pages replies and parses parity-event blocks', async () => {
    const msg = (id: string, blocks: unknown[] = [], from: string | null = null) => ({
      id, text: id, createdAt: 't', by: { actor: `a:${id}` }, author: { kind: 'profile' }, from, blocks, attachments: [],
    })
    fake.handle.thread
      .mockResolvedValueOnce({ message: { ...msg('root'), task: { state: 'claimed' } }, replies: [msg('r1', [{ schema: 'parity-event', version: 1, data: { kind: 'issue.opened' } }])] })
      .mockResolvedValueOnce({ message: msg('root'), replies: [msg('r2', [], 'slack')] })
      .mockResolvedValueOnce({ message: msg('root'), replies: [] })
    const t = await mod.readThread('root')
    expect(t.replies.map((r) => r.id)).toEqual(['r1', 'r2'])
    expect(t.replies[0].parityEvents).toEqual([{ kind: 'issue.opened' }])
    expect(t.replies[1].external).toBe(true)
    expect(t.task).toEqual({ state: 'claimed' })
    expect(fake.handle.thread).toHaveBeenNthCalledWith(2, 'root', { after: 'r1' })
  })
})
