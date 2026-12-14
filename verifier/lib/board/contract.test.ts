import { describe, expect, it } from 'vitest';
import { board } from '@vercel/board';
import { local } from '@vercel/board/backend-local';
import { MemoryBoard } from './memory';
import type { TaskBoard } from './types';
import { VercelTaskBoard } from './vercel';

// The same behaviour from the test double and from @vercel/board itself (in-memory local backend).
const impls: Array<[string, () => TaskBoard]> = [
  ['MemoryBoard', () => new MemoryBoard()],
  ['VercelTaskBoard(local)', () => new VercelTaskBoard(board({ backend: local({ memory: true }) }))],
];

const FP = 'luma|offer|LUMA-100|holiday|US|new|agent_quote';

describe.each(impls)('%s', (_, make) => {
  it('creates a task findable by its fingerprint label', async () => {
    const b = make();
    expect(await b.findTask('parity', { fingerprint: FP })).toBeNull();
    const t = await b.createTask('parity', 'Eligible 100 ml holiday quote misses $8 discount on agent path', { fingerprint: FP }, `${FP}|B1`);
    const found = await b.findTask('parity', { fingerprint: FP });
    expect(found?.id).toBe(t.id);
    expect(found?.labels.fingerprint).toBe(FP);
    expect(await b.findTask('parity', { fingerprint: 'other' })).toBeNull();
  });

  it('a retried create with the same key lands once', async () => {
    const b = make();
    const a = await b.createTask('parity', 'x', { fingerprint: FP }, 'k1');
    const again = await b.createTask('parity', 'x', { fingerprint: FP }, 'k1');
    expect(again.id).toBe(a.id);
  });

  it('a retried reply with the same key lands once', async () => {
    const b = make();
    const t = await b.createTask('parity', 'x', { fingerprint: FP }, 'k2');
    const r1 = await b.reply(t.id, 'verdict', 'r1');
    const r2 = await b.reply(t.id, 'verdict', 'r1');
    expect(r2.id).toBe(r1.id);
  });
});
