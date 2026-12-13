# Filling `remediation/app/case/mission/mission.json` from the Workstream result

Source of truth: `case2-result.json` from the workstream's **Files** tab, or the orchestrator's final report, plus the four PR URLs. Check every value against GitHub before writing it (commands at the end). The page (`remediation/app/case/mission/page.tsx`) and `ready.ts` work as follows:

- While `status` is `"pending"`, the site hides every link to the case 2 page (`missionReady`). Setting any other status publishes it, so set `status` last, after everything else is checked.
- Status words the page understands: `pending | pass | fail | blocked | review | unavailable`. Anything else renders as pending.
- `provenance: "recorded"` with `recorded_at` set shows the RECORDED badge with `revision`.
- The page has ONE `pr` slot and one `preview` slot. Each feature has a single free-text `detail`, which isn't a link. Each assertion has an `evidence_ref`, shown as an opaque reference, not a link.

## Mapping

| mission.json field | Value | From |
| --- | --- | --- |
| `status` | `"pass"` if all four PRs are open and every assertion on `ws/S1-parity` passes. `"fail"` if any assertion failed. `"blocked"` if the run stopped (for example, S2 missing or not equal to origin/main). | final report, item 2 |
| `summary` | One sentence, e.g. `"A Factory Workstream split the three Driftwell defects across three agents; each opened a draft PR, and a fourth agent combined them and passed all 8 validation checks."` Adjust the counts to what really happened. | final report |
| `provenance` | `"recorded"` | — |
| `recorded_at` | ISO UTC of the orchestrator's final report (e.g. `"2026-12-13T23:40:00Z"`) | final report timestamp |
| `revision` | `"S1"` (the store revision every response reports; the git baseline is tag `S2` = `af0201e`, which can go in `summary` if wanted). | `observed_parity_q1.revision` |
| `workstream_ref` | The orchestrator session id (opaque, e.g. `"ws:<orchestrator_session_id>"`). Don't use the full app URL, which is a private, signed-in page. | `orchestrator_session_id` |
| `pr.url` | URL of the parity PR (`ws/S1-parity`, public repo) | `prs[3].url` |
| `pr.title` | `"fix(agent-quote): match WINTER-200 on the agent quote path"` | GitHub |
| `pr.status` | `"review"` (open draft, not merged) | GitHub |
| `preview.url` / `preview.revision` | Leave `null`. `parity-sleep-store` has no Vercel deployments (`gh api repos/cibarbia05/parity-sleep-store/deployments` returned 0 at 14:40 PT), so there is no preview unless someone connects it to Vercel. | — |
| `features[0]` | `{"name": "Bug 1: promotion discount (S1-PROMO)", "status": "pass", "detail": "lib/store/agent/discount.ts · draft PR #<n> (ws/S1-promo) · discount 20000, line 130000"}` | `prs[0]` |
| `features[1]` | `{"name": "Bug 2: free standard shipping (S1-SHIP)", "status": "pass", "detail": "lib/store/agent/shipping.ts · draft PR #<n> (ws/S1-ship) · shipping 0"}` | `prs[1]` |
| `features[2]` | `{"name": "Bug 3: bundled gift (S1-GIFT)", "status": "pass", "detail": "lib/store/agent/gifts.ts · draft PR #<n> (ws/S1-gift) · gifts [DRIFT-SHEETS]"}` | `prs[2]` |

A feature is `"pass"` only if its own branch passed its assertion(s), `npm test` and typecheck, and pins showed exactly 1 failed test. Otherwise it's `"fail"` (or `"blocked"` if the agent stopped).

The PR links for bugs 1 to 3 appear only as text in `detail`. If the UI owner wants them clickable, `page.tsx` needs a `prs[]` list or a `url` per feature. That code change is for the `ui` agent, not this file.

## Assertions (replace the single placeholder `VC-1` with these 8, in this order)

Use the results on `ws/S1-parity` (the `prs[3].assertions` map). Set `evidence_ref` to an opaque reference to where the raw output lives, e.g. `"PR #<parity n> body"` or `"case2-result.md#VAL-PROMO-001"`.

| id | text |
| --- | --- |
| `VAL-PROMO-001` | Agent quote applies the WINTER-200 discount (1 system: 150000 base, 20000 off, 130000 line) |
| `VAL-PROMO-002` | Discount scales per unit (2 systems: 40000 off, 260000 line) |
| `VAL-SHIP-001` | Free standard shipping while the promotion applies (shipping 0) |
| `VAL-GIFT-001` | The Cotton Sheet Set is included as a gift (`["DRIFT-SHEETS"]`) |
| `VAL-PARITY-001` | Agent quote equals the browser cart field by field (quantity 1 and 2, revision S1) |
| `VAL-CTRL-001` | Non-US market is rejected with 422 `unsupported_market`, never priced |
| `VAL-CTRL-002` | Invalid input is rejected with 400/422, never priced |
| `VAL-CTRL-003` | Only the three agent files changed, no hardcoded amounts or SKUs, tests pass, 3 baseline pins now fail |

`status` for each is `"pass"` or `"fail"`, taken from the report. Never write `"pass"` for an assertion the report didn't run: use `"unavailable"`.

## Verify before writing (read-only)

```bash
gh pr list -R cibarbia05/parity-sleep-store --state open --json number,title,headRefName,isDraft,url
gh pr view <n> -R cibarbia05/parity-sleep-store --json files,headRefOid,body --jq '{files: [.files[].path], sha: .headRefOid}'
```

Expect four open drafts on `ws/S1-promo`, `ws/S1-ship`, `ws/S1-gift` and `ws/S1-parity`. Each fix PR should touch exactly its one file, and the parity PR exactly the three files. The `headRefOid` values must match the `head_sha` values in the report.

Optional independent spot check, in a scratch clone, never in the sleepstore agent's checkout: `git switch --detach origin/ws/S1-parity && npm ci && npm test && npm run test:baseline-pins`. Expect pins to report 3 failed.

## Rules for the edit

- Only opaque refs and public GitHub URLs. No tokens, no app.factory.ai session URLs, no private links (per `_instructions`).
- Keep `_instructions`, `case_id` and `title` as they are.
- Run the remediation app's typecheck and build after the edit, since `page.tsx` imports the JSON with inferred types. Extra fields per assertion or feature are fine. Removing `pr` or `preview` isn't.
