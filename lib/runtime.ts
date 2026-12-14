import { board } from '@vercel/board';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, type Browser } from 'playwright';
import type { Envelope } from './contract/types';
import { MemoryBoard } from './board/memory';
import type { TaskBoard } from './board/types';
import { VercelTaskBoard } from './board/vercel';
import { createVerifierService } from './service';
import { createShopperRunner } from './shoppers/runner';
import { runDiscoveryShopper } from './shoppers/discovery';
import { Ledger } from './verifier/ledger';
import { createTargetResolver } from './targets';

// Process-wide wiring from environment variables. See README "Person 2 verifier" for each variable.
//
// NOTE: the ledger is in memory. Run this service as one long-lived Node process (it also needs a real
// Chromium for Path A), not as stateless serverless functions.

const env = (k: string, d = '') => process.env[k] ?? d;

function makeBoard(): TaskBoard {
  if (env('PARITY_BOARD', 'vercel') === 'memory') return new MemoryBoard();
  const name = env('PARITY_BOARD_NAME');
  return new VercelTaskBoard(board(name ? { name } : {}));
}

/**
 * Target refs → base URLs. PARITY_TARGETS maps fixed refs ({"sample:luma:B1":"https://…"}); Person 3's
 * previews are accepted at runtime only on the approved immutable host pattern (see lib/targets.ts).
 */
function resolveTarget(target: string): string {
  return createTargetResolver({
    map: JSON.parse(env('PARITY_TARGETS', '{}')),
    previewHostPrefix: env('PARITY_PREVIEW_HOST_PREFIX', 'parity-luma-repairs-'),
    previewHostSuffix: env('PARITY_PREVIEW_HOST_SUFFIX') || undefined,
  })(target);
}

// This host sometimes loses a response from Vercel's edge: each request has a 10 s timeout and gets
// one more try. All three callers are safe to repeat (GETs, and events the subscriber dedupes by event_id).
async function retryOnce<T>(op: () => Promise<T>): Promise<T> {
  try {
    return await op();
  } catch {
    return op();
  }
}

async function publish(e: Envelope) {
  const subscribers = env('PARITY_SUBSCRIBERS').split(',').map((s) => s.trim()).filter(Boolean);
  const results = await Promise.allSettled(
    subscribers.map((url) =>
      retryOnce(() =>
        fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-parity-secret': env('PARITY_WEBHOOK_SECRET') },
          body: JSON.stringify(e),
          signal: AbortSignal.timeout(10_000),
        }).then((r) => {
          if (!r.ok && r.status !== 409) throw new Error(`${url} answered ${r.status}`);
        }),
      ),
    ),
  );
  const failed = results.filter((r) => r.status === 'rejected') as PromiseRejectedResult[];
  if (failed.length) throw new Error(failed.map((f) => String(f.reason?.message ?? f.reason)).join('; '));
}

export const evidenceDir = () => env('PARITY_EVIDENCE_DIR', join(process.cwd(), 'evidence'));

/** Writes a screenshot and returns its ref, e.g. evidence:sample-luma-B1-new-read_cart-mxm….png */
async function saveEvidence(label: string, png: Buffer): Promise<string> {
  const file = `${label.replace(/[^A-Za-z0-9_-]+/g, '-')}-${Date.now().toString(36)}.png`;
  await mkdir(evidenceDir(), { recursive: true });
  await writeFile(join(evidenceDir(), file), png);
  return `evidence:${file}`;
}

let browserPromise: Promise<Browser> | null = null;
const getBrowser = () => (browserPromise ??= chromium.launch());

type Runtime = { ledger: Ledger; service: ReturnType<typeof createVerifierService> };
const g = globalThis as unknown as { __parity?: Runtime };

export function runtime(): Runtime {
  if (g.__parity) return g.__parity;
  const ledger = new Ledger();
  let seq = 0;
  const service = createVerifierService({
    ledger,
    board: makeBoard(),
    runShoppers: createShopperRunner({
      browser: getBrowser,
      model: () => env('PARITY_AGENT_MODEL', 'anthropic/claude-sonnet-5.5'),
      resolveTarget,
      saveEvidence,
    }),
    publish,
    newRunId: () => `V${Date.now().toString(36)}${(++seq).toString(36)}`,
    now: () => new Date().toISOString(),
    channel: env('PARITY_BOARD_CHANNEL', 'parity'),
    allowedPermissions: env('PARITY_PERMISSIONS', 'sample:test-only').split(','),
    discover: (target, spec) =>
      runDiscoveryShopper({ model: env('PARITY_AGENT_MODEL', 'anthropic/claude-sonnet-5.5'), storeUrl: resolveTarget(target), spec }),
    fetchApproved: (target) => retryOnce(async () => {
      const res = await fetch(new URL('/sample-store/approved', resolveTarget(target)), { signal: AbortSignal.timeout(10_000), cache: 'no-store' });
      if (!res.ok) throw new Error(`approved facts answered ${res.status}`);
      return res.text();
    }),
    fetchCatalog: (target) => retryOnce(async () => {
      const res = await fetch(new URL('/api/sample-store/catalog', resolveTarget(target)), { signal: AbortSignal.timeout(10_000), cache: 'no-store' });
      if (!res.ok) throw new Error(`catalog answered ${res.status}`);
      return res.json();
    }),
  });
  g.__parity = { ledger, service };
  return g.__parity;
}

export const webhookSecret = () => env('PARITY_WEBHOOK_SECRET');
