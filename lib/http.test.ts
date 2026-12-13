import { describe, expect, it } from 'vitest';
import fixture from '../fixtures/luma-01.events.json';
import type { Envelope } from './contract/types';
import { handleEventsGet, handleEventsPost } from './http';
import { Ledger } from './verifier/ledger';

const ev = (n: number) => structuredClone((fixture as unknown as Envelope[])[n - 1]);
const SECRET = 's3cret';
const post = (body: unknown, secret: string | null = SECRET) =>
  new Request('http://x/api/events', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(secret ? { 'x-parity-secret': secret } : {}) },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

const fakeService = (ledger: Ledger) => ({
  handle: async (e: Envelope) => {
    const r = ledger.accept(e);
    return { result: r.result, reason: r.reason, emitted: [], errors: [] };
  },
});

describe('POST /api/events', () => {
  it('rejects a missing or wrong shared secret with 401', async () => {
    const svc = fakeService(new Ledger());
    expect((await handleEventsPost(post(ev(1), null), svc, SECRET)).status).toBe(401);
    expect((await handleEventsPost(post(ev(1), 'nope'), svc, SECRET)).status).toBe(401);
  });

  it('answers 400 for malformed JSON', async () => {
    expect((await handleEventsPost(post('{not json'), fakeService(new Ledger()), SECRET)).status).toBe(400);
  });

  it('answers 202 accepted, 200 duplicate, 202 quarantined and 422 rejected', async () => {
    const svc = fakeService(new Ledger());
    const accepted = await handleEventsPost(post(ev(1)), svc, SECRET);
    expect(accepted.status).toBe(202);
    expect(await accepted.json()).toMatchObject({ result: 'accepted' });
    expect((await handleEventsPost(post(ev(1)), svc, SECRET)).status).toBe(200);
    expect((await handleEventsPost(post(ev(3)), svc, SECRET)).status).toBe(202); // quarantined: parent run.checked missing
    expect((await handleEventsPost(post({ ...ev(2), version: '9.0' }), svc, SECRET)).status).toBe(422);
  });
});

describe('GET /api/events', () => {
  it('returns the case history and state for the frontend', async () => {
    const ledger = new Ledger();
    for (const n of [1, 2, 3]) ledger.accept(ev(n));
    const res = await handleEventsGet(new Request('http://x/api/events?case_id=LUMA-01', { headers: { 'x-parity-secret': SECRET } }), ledger, SECRET);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.events.map((e: Envelope) => e.kind)).toEqual(['run.requested', 'run.checked', 'issue.opened']);
    expect(body.state.thread_ref).toBe('sample:board:01');
    expect(body.measurement.pass_rate).toBe('1/2 paired tasks passed');
  });

  it('requires case_id', async () => {
    const res = await handleEventsGet(new Request('http://x/api/events', { headers: { 'x-parity-secret': SECRET } }), new Ledger(), SECRET);
    expect(res.status).toBe(400);
  });
});
