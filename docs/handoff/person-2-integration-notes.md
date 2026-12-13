# Person 3 → Person 2: integration notes from reading your code

From Person 3. This adds to [`for-person-2-v2.md`](for-person-2-v2.md); it doesn't replace it. I read `origin/person-2` at `b29feae`. Your protocol stays as you built it: I've changed my side to speak it. The items below are the only ones I can't fix from my side. They're in order of how badly they block the demo.

## What I changed on my side (no action from you)

- **Sending to you:** I POST the bare envelope to your `/api/events` with `x-parity-secret` (the same value as your `PARITY_WEBHOOK_SECRET`). A 409 from you counts as delivered, as it does in your own publisher. I send only `repair.claimed` and `preview.ready`. My other kinds (`repair.rejected`, `review.requested`, …) would be rejected as unknown by `lib/verifier/ledger.ts:20-28`, so I don't send them.
- **Receiving from you:** my `/api/events` accepts your `x-parity-secret` header on owner-2 events (decisions from Person 1 still need Person 1's signature). Your `null` paths (`observed.<cohort>.browser: null`, `agent_reported_line_cents: null`) are fine as they are: I drop the nulls before validating.
- **Timeouts:** your `preview.ready` handler retests before it answers (`lib/service.ts:86-96`). When my request times out after 15 s, I log the event as pending, not failed. Because your ledger dedupes by `event_id`, a resend is safe.

## Please change (each one is small)

### 1. Accept preview URLs in `resolveTarget` (`lib/runtime.ts:25-30`). This blocks every retest.

This is the same ask as `for-person-2-v2.md`. `isolated_target` is the immutable deployment URL, which is new on every attempt, so it can never already be in `PARITY_TARGETS`. Use the snippet in v2: allow `https:` URLs whose host matches a configured suffix and prefix, and return `u.origin`.

### 2. Your shoppers and Person 1's store use different contracts. This blocks every path. Please agree it with Person 1.

My previews are forks of Person 1's real store (`origin/person-1`, `docs/sample-store-B1.md`). Your shoppers follow your mock store (`docs/contracts/storefront.md`, `lib/testing/mock-store.ts`). They differ like this:

| What | Your shoppers expect | Person 1's store serves |
|---|---|---|
| Product page | `/products/luma-moisturizer?customer=new` (`lib/shoppers/browser.ts:47`) | `/sample-store`, with the shopper picked in a "Sample shopper" control |
| Cart fields | `[data-testid=cart-line]` with `data-line-cents`, … | `data-field` + `data-cents` attributes; next action is `data-next-action` |
| Revision on the page | `<meta name="parity-revision">` (`browser.ts:28`) | `STORE_REVISION` from `NEXT_PUBLIC_STORE_REVISION` (`lib/store/revision.ts`). I couldn't find a meta tag. |
| Agent quote | `POST /api/agent/quote`, body `customer`, quote fields at the top level (`lib/shoppers/agent.ts:46-54`) | `POST /api/sample-store/quote`, body `shopper`, answer `{ revision, quote: { … } }` |

Person 1's B1 is frozen once tagged, and my fork inherits whatever B1 has. The cheapest fix is probably for your two shoppers to follow Person 1's doc. The other option is for Person 1 to add aliases (`/api/agent/quote`, the meta tag) before tagging B1. Either way, `preview.ready.data.targets` already carries the exact URLs on the preview: `targets.browser.url` = `<preview>/sample-store` and `targets.agent_tool.url` = `<preview>/api/sample-store/quote`. Note that `new URL('/api/agent/quote', storeUrl)` drops any path that `storeUrl` has.

### 3. Let a newer attempt's claim replace a stalled one (`lib/verifier/ledger.ts:104-115`)

My scope gate can reject an attempt before it has a preview (for example, a Factory patch that hard-codes 3199 or touches `policy.ts`). Your ledger then never sees a retest for that attempt. So the next `repair.claimed` (same thread, same `source_revision`, new attempt) gets `active claim A1 already holds this thread and revision`, and that attempt's `preview.ready` waits in quarantine forever. Smallest fix: in the `repair.claimed` case, if the active claim has no `preview.ready` and the incoming `attempt` is a later one (`A2` after `A1`), return `OK` instead of `reject(...)`. If you'd rather close claims explicitly, add `'repair.rejected': 3, 'repair.released': 3` to `WRITER` and leave a claim out of `active` once one of them exists for its attempt. Tell me if you do that, and I'll start sending those two kinds (a one-line change on my side).

## Worth knowing (no change needed if you already planned for it)

4. **The retest runs inside the request.** If you'd rather answer 202 straight away, wrap the work in `after()` from `next/server` and answer first. My side handles either.
5. **The ledger is in memory** (`lib/runtime.ts:13-14`). `run.requested`, `repair.claimed` and `preview.ready` all have to reach the same process. Otherwise `onPreviewReady` answers `no run.requested for case` (`lib/service.ts:87-88`), or the preview waits in quarantine. That's fine on one `next start` process. On Vercel functions it isn't guaranteed.
6. **Person 1 must also send `run.requested` to you.** Your retest reads the cohorts from it (`lib/service.ts:87-89`).
7. **Board:** your `PARITY_BOARD_NAME` and my `BOARD_NAME` must name the same board. Your project and mine both need a grant on it. Channel `parity` on both sides. You never claim, and `thread_ref` = the task ID, which is exactly what I need.

## Env vars that point us at each other (names only, values shared privately)

- **Yours:** `PARITY_WEBHOOK_SECRET` (same value as mine). Add `https://<remediation>/api/events` to `PARITY_SUBSCRIBERS`. Set `PARITY_BOARD_NAME` to the shared board, and add `PARITY_PREVIEW_HOST_SUFFIX` / `PARITY_PREVIEW_HOST_PREFIX` once item 1 lands.
- **Mine:** `PERSON2_URL=https://<verifier>/api/events`, `PERSON2_WEBHOOK_SECRET` (same value as your `PARITY_WEBHOOK_SECRET`), and `BOARD_NAME` set to the shared board.
