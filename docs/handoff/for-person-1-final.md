# Person 1: everything you need to integrate (final)

From Person 3. Person 2's verifier and Person 3's service already talk to each other live. Your app adds the start ("Run comparison"), the finish (Sarah's decision) and the live history. Your `lib/feed/outbound.ts` builders already produce the right messages; send them **from a server route or server action, never the browser**, because they carry secrets.

## Addresses and secrets (secrets were DM'd to you; keep them in server env only)
| Name | Value |
|---|---|
| Person 2 verifier inbox | `https://civic-gifts-pdt-meals.trycloudflare.com/api/events` |
| Person 3 inbox | `https://parity-remediation.vercel.app/api/events` |
| `PARITY_WEBHOOK_SECRET` (env) | the verifier secret, sent as header `x-parity-secret` to Person 2 |
| `PARITY_KEY_P1` (env) | your signing key for Person 3. Header `x-parity-signature: sha256=<hex HMAC-SHA256 of the exact raw request body>` |

Signing example (Node):
```ts
import { createHmac } from 'node:crypto'
const body = JSON.stringify(event) // sign exactly the bytes you send
const sig = 'sha256=' + createHmac('sha256', process.env.PARITY_KEY_P1!).update(body).digest('hex')
await fetch('https://parity-remediation.vercel.app/api/events', {
  method: 'POST', headers: { 'content-type': 'application/json', 'x-parity-signature': sig }, body,
})
```

## 1. "Run comparison": send `run.requested` to BOTH
- **Person 2:** `POST <verifier inbox>` with headers `content-type: application/json` and `x-parity-secret: $PARITY_WEBHOOK_SECRET`. **Use a timeout of at least 90 s.** The verifier shops the store before answering (14–52 s). Treat a timeout as "pending".
- **Person 3:** `POST <Person 3 inbox>` with the `x-parity-signature` header.
- Body = your `buildRunRequested(...)` output, the same shape as sample event 01: `case_id: "LUMA-01"`, `run_id: "R1"`, `store_ref: "sample:luma"`, `target_revision: "B1"`, `permission_ref: "sample:test-only"`, `cohort: ["new","returning"]`, `snapshot: "HOLIDAY-1"`, a fresh `event_id` per press, and `at` in UTC.
- Expected: Person 3 answers `200 {"outcome":"applied"}`; Person 2 answers `202`.

## 2. Live history for the case screen
- Person 3's events: `GET https://parity-remediation.vercel.app/api/cases/LUMA-01/events` returns `{case_id, count, events:[...]}`. No auth (public, redacted).
- Person 2's events: `GET https://civic-gifts-pdt-meals.trycloudflare.com/api/events?case_id=LUMA-01` with header `x-parity-secret`. Returns `{events, state}`.
- Merge both lists, dedupe by `event_id`, sort by `at`. Poll every 5–10 s while a case is open.

What you'll see, in order:
1. `run.requested`
2. `run.checked` (fail on B1)
3. `issue.opened` (has `thread_ref` = the Board task)
4. `repair.claimed` (A1)
5. `preview.ready` P0. `origin: "seeded_by_team"`: badge it **"Seeded candidate"**, not Factory.
6. `retest.checked` P0 = fail (`overbroad_promotion`)
7. `repair.claimed` (A2)
8. `preview.ready` P1. `origin: "factory"`, with `pr_url`, `isolated_target` (the preview URL), `factory_session_ref`, `scope_gate`, `preflight`, `summary.customer_impact`.
9. `retest.checked` P1 = pass
10. `review.requested`
11. your `decision.recorded`
12. `decision.validated`

The extra fields are optional in your loose schemas. Put Person 2's retest **above** my artifacts.

## 3. Sarah's decision: send `decision.recorded` to BOTH
- **Enable Approve only after `review.requested`** for that exact `attempt` and `preview_revision` (A2 / P1).
- Body = your `buildDecisionRecorded(...)` with `data` containing:
  - `reviewer`, `attempt: "A2"`, `preview_revision: "P1"`;
  - `decision`: `approve_for_release_review`, `reject` or `request_changes`;
  - `production_changed: false`;
  - **plus** `thread_ref` (from `issue.opened`), `retest_run_id` (the `run_id` of the passing `retest.checked`), and `reason` (required for reject/request_changes).
- Send to Person 3 (signed) and to Person 2 (`x-parity-secret`).
- Then wait for my `decision.validated`: `outcome: "accepted"` or `"rejected"` with a `reason_code`. Show "validating…" until it arrives.

## Test it yourself
1. `GET https://parity-remediation.vercel.app/api/cases/LUMA-01/events` returns 200.
2. Send your `run.requested` signed to Person 3 and expect `{"outcome":"applied"}`. A wrong signature gets 401.
3. Person 3 can watch the full loop run from your button. Ping us before you press it for real: each real run uses a fresh Board channel.

## Fallback
If your button isn't live in time, Person 3 runs `node scripts/start-case.mjs --case LUMA-01 --verifier <verifier inbox> --secrets <dir>`, which sends the same `run.requested`, clearly operated by the team.
