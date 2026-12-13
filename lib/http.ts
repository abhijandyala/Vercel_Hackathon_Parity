import { timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import type { Envelope } from './contract/types';
import type { HandleOutcome } from './service';
import type { Ledger } from './verifier/ledger';
import { measure } from './verifier/measure';

// HTTP webhook surface (team transport). Teammates POST envelopes to /api/events with x-parity-secret.

const STATUS: Record<HandleOutcome['result'], number> = { accepted: 202, quarantined: 202, duplicate: 200, rejected: 422 };

function authorized(req: Request, secret: string): boolean {
  const got = Buffer.from(req.headers.get('x-parity-secret') ?? '');
  const want = Buffer.from(secret);
  return secret.length > 0 && got.length === want.length && timingSafeEqual(got, want);
}

export async function handleEventsPost(req: Request, svc: { handle: (e: Envelope) => Promise<HandleOutcome> }, secret: string): Promise<Response> {
  if (!authorized(req, secret)) return Response.json({ error: 'unauthorized' }, { status: 401 });
  let env: Envelope;
  try {
    env = await req.json();
  } catch {
    return Response.json({ error: 'invalid JSON' }, { status: 400 });
  }
  const out = await svc.handle(env);
  return Response.json(
    { result: out.result, reason: out.reason, emitted: out.emitted.map((e) => ({ kind: e.kind, event_id: e.event_id })), errors: out.errors },
    { status: STATUS[out.result] },
  );
}

export async function handleEventsGet(req: Request, ledger: Ledger, secret: string): Promise<Response> {
  if (!authorized(req, secret)) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const caseId = new URL(req.url).searchParams.get('case_id');
  if (!caseId) return Response.json({ error: 'case_id required' }, { status: 400 });
  const events = ledger.events(caseId);
  return Response.json({ events, state: ledger.state(caseId), measurement: measure(events) });
}

/** Serves a saved screenshot by its evidence ref ("evidence:<file>.png"). Files only, no paths. */
export async function handleEvidenceGet(req: Request, dir: string, secret: string): Promise<Response> {
  if (!authorized(req, secret)) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const ref = new URL(req.url).searchParams.get('ref') ?? '';
  const file = ref.replace(/^evidence:/, '');
  if (!file || basename(file) !== file || !file.endsWith('.png')) return Response.json({ error: 'invalid ref' }, { status: 400 });
  try {
    const png = await readFile(join(dir, file));
    return new Response(new Uint8Array(png), { headers: { 'content-type': 'image/png', 'cache-control': 'private, max-age=31536000, immutable' } });
  } catch {
    return Response.json({ error: 'not found' }, { status: 404 });
  }
}
