<!-- Placeholders still to fill: <TIMESTAMP_*>, <VERIFY_RESULT> -->
# Person 3: Factory repairs & integrations (submission section)

## What Person 3 built today
The remediation service: when Person 2's verifier proves that the AI shopping assistant gets a different price than the cart, Person 3's service claims the Vercel Board task, has a Factory Droid repair the code in an isolated copy, publishes an immutable preview of the fix, hands it back to Person 2 for an independent retest, and records Sarah's decision. Production never changes.

- **Service (Vercel, Next.js 16 + Workflow SDK):** https://parity-remediation.vercel.app
- **Public repair trace for judges:** https://parity-remediation.vercel.app/case/LUMA-01 (live run 2026-12-14 00:46–00:51 UTC: verifier found the B1 bug → seeded P0 failed the returning-shopper control → Factory Droid opened PR #15 → P1 passed both shoppers on both paths → Sarah's approval accepted, production unchanged; Board task `msg_c460649d-5bec-43aa-a358-a7e56f1f679d_1` on channel `parity-live`)
- **Full rehearsal through the real independent verifier:** https://parity-remediation.vercel.app/case/TEST-06 (passed end to end on 2026-12-13, 23:31–23:36 UTC; details below)
- **Isolated editable copy of the store (fork):** https://github.com/cibarbia05/parity-luma-repairs. Branch `b1` = Person 1's frozen baseline (tag `sample-store-B1`) plus the Factory harness. Nothing else changed.
- **Baseline B1, the live store (production, untouched):** https://parity-luma-repairs-53uji4yj8-abhijandyalas-projects.vercel.app. Its agent quote still says $39.99 for a new shopper.

### Rehearsal TEST-06 (2026-12-13, 23:31–23:36 UTC)
1. Person 2's verifier found the B1 bug.
2. The team-seeded P0 (PR #10) failed the returning-shopper control (`overbroad_promotion`).
3. A Factory Droid opened PR #11 (https://github.com/cibarbia05/parity-luma-repairs/pull/11, Factory session `ea807868-813a-4032-a974-568db01cdfef`) 2 minutes after the webhook. It changed one file, `lib/store/agent-quote.ts`.
4. The P1 preview (https://parity-luma-repairs-7zadm30xw-abhijandyalas-projects.vercel.app) passed both shoppers on both paths.
5. The decision was accepted. The Board task was completed with "Approved for release review: A2 P1. Production unchanged."
6. The production deployment id was the same before and after.

## What Factory did
| Factory primitive | Real job | Evidence |
|---|---|---|
| **Webhook Automation** "Parity repair (Luma)" | My service POSTs the finding. Factory starts a repair run with no human in the loop. | Rehearsal TEST-06: the Droid opened PR #11 2 minutes after the webhook. Earlier rehearsals: PRs #2 and #3. |
| **Environment** `parity-luma-b1` | A prepared cloud computer with the fork at B1 and `npm ci` done. Each run gets a fresh one (the PRD's "disposable copy"). | Factory session `ea807868-813a-4032-a974-568db01cdfef` (PR #11). Earlier: session `9d0914e1-e653-4f68-9b86-7a9054b2afcf` (PR #2). |
| **Droid + `AGENTS.md` + skill + hooks** | The repair itself. `PreToolUse` hooks block every edit except `lib/store/agent-quote.ts`. A `Stop` hook re-checks scope and forbidden patterns (hard-coded prices, `=== 'new'`, `* 0.2`) and runs the acceptance probe, so the Droid fixes its own mistakes. | `.factory/` on `b1`. PR #11 changes one file, `lib/store/agent-quote.ts`. PR #2's diff: one file, +6/−1, reusing the cart's own `isHolidayEligible` and `holidayDiscountCents`. |
| **Chained Automation** "Agent-readiness check (Is Agentic)" | Trigger type "automation" (Factory's native chaining). It runs automatically when a run of "Parity repair (Luma)" ends and receives that run's outcome and final message. It finds the repair PR, runs Vercel's Is Agentic benchmark (is-agentic.com, scored by Ora, via the official `npx is-agentic <url> --json` CLI) on B1 production (before) and the PR's preview (after), and comments the before/after table on the PR. The fix touches only pricing, so the expected verdict is "no agent-readiness regression". This is a regression guard, not a claim that the fix raises the score. | Prompt: `docs/submission/automation-chain/agent-readiness-instructions.md`. B1 baseline: 55/100, "Important blockers remain" (https://is-agentic.com/scan/parity-luma-repairs-53uji4yj8-abhijandyalas-projects.vercel.app). First chained run on test PR #13 (https://github.com/cibarbia05/parity-luma-repairs/pull/13): `https://github.com/cibarbia05/parity-luma-repairs/pull/13#issuecomment-7683671747 (before 55 → after 55, essential 3/6 → 3/6: "No agent-readiness regression")` |
| **Workstream, launched by API** "Driftwell case 2" | Started automatically: a verifier POSTs a batch of findings to `/api/batches`, and the service calls Factory's Sessions API (`POST /api/v0/sessions/workstreams`). No human prompt. An orchestrator splits three seeded agent-quote defects of a second sample store (https://github.com/cibarbia05/parity-sleep-store: WINTER-200 discount, free shipping, bundled gift) across 3 agents in parallel, one draft PR each. | First attempt (https://app.factory.ai/sessions/8ba5c2e0-20b8-4c16-a7bc-562598c54852): all 3 agents ran the baseline checks (15 tests, typecheck, 3/3 pins). The environment `parity-luma-b1` opened them in the Luma repo, so the Luma repair hook denied every Driftwell edit, and the agents refused to bypass it. This shows the guardrails hold. Second attempt on a Driftwell-only environment `driftwell`: `https://app.factory.ai/sessions/b12951a4-5d00-4656-a42d-611dd88dc480 (batch DRIFT-01, started by the service at 00:41:38 UTC)`, PRs: `3 draft PRs by 00:43:26 UTC: https://github.com/cibarbia05/parity-sleep-store/pull/1 (shipping), /pull/2 (gift), /pull/3 (discount)` |
| **Custom droid `parity-scope-reviewer`** | Read-only second opinion on the diff vs the rules. | Verdict `{"in_scope":true,"violations":[]}` in PR #2's JSON report |
| **droid-action `@droid review`** | An independent Droid review runs on every repair PR on GitHub, visible signed out. On some PRs it could not finish. | On PRs #2, #3, #11 and #13 the `factory-droid[bot]` comment says "Droid couldn't finish this review" (see Limitations). |
| **Droid Control `/verify`** | A worker-side self-check of a preview URL (CONFIRMED / REFUTED / INCONCLUSIVE with evidence). Labeled self-reported. | Available: `factory-local/verify-preview.md`. Run against the final P1 preview: `<VERIFY_RESULT>` |
| **Droid Shield** | Secret scanning on every Droid commit/push (on by default) | — |

Also built: a read-only **Parity MCP server** (`/api/mcp`, token-gated) that a Factory Droid can connect to with `droid mcp add`, plus a zero-dependency CLI (`cli/parity.mjs check LUMA-01` exits non-zero unless the case is verified). This is the PRD's developer access, enforcing the same gates as the website.

## Is Agentic: measured improvement (Vercel × Ora)
- **Readiness PR** https://github.com/cibarbia05/parity-luma-repairs/pull/14 (draft; B1 production untouched): server-rendered content, Markdown negotiation with `Vary: Accept`, a Markdown 404, llms.txt, a sitemap, JSON-LD and trust pages.
- **Before:** B1 scored **55**, "Important blockers remain", with 3/6 essential checks: https://is-agentic.com/scan/parity-luma-repairs-53uji4yj8-abhijandyalas-projects.vercel.app
- **After:** the preview scored **96**, "Strong technical baseline", with **6/6 essential checks (80/80)**: https://is-agentic.com/scan/parity-luma-repairs-rc8ceriaj-abhijandyalas-projects.vercel.app
- **Regression guard:** the chained automation also checked the live LUMA-01 repair PR automatically: https://github.com/cibarbia05/parity-luma-repairs/pull/15#issuecomment-7684136560

## What Vercel did
- **Vercel Board:** Person 2 opens one task per finding. My service claims it by ID (exactly once, with the lease renewed during the run) and posts every step into the same thread as `parity-event@1` blocks: claim, Factory artifact with the diff attached, preview (`vercel-deployment@1` block), retest, review request and decision.
- **Vercel for GitHub previews:** every repair PR gets an immutable per-commit deployment, labeled with its revision (`P0`, `P1`) through a branch-scoped environment variable.
- **Vercel Workflow:** a durable pipeline (claim → Factory → PR → gate → preview → preflight → wait for retest → wait for decision) that survives retries and long waits. Duplicate deliveries can't start a second repair.
- **Vercel Blob:** private, write-once event log and diff artifacts.
- **Is Agentic** (Vercel × Ora agent-readiness benchmark): used as an automated before/after check on every repair preview, through the chained Factory Automation above.
- **AI Gateway:** used by Person 2's AI shopper.

## How the result was checked (independent of the AI that wrote it)
1. **Deterministic scope gate (no LLM):** only `lib/store/agent-quote.ts` may change. Hard-coded amounts, rate restatements, cohort or SKU special-casing, secrets, test or policy edits, and publish commands are rejected.
2. **Hooks inside the Droid:** bypasses (shell edits to other files, `quantity <= 2` hacks) are blocked and logged.
3. **Independent retest by Person 2's verifier**, a separate service that shops both paths (real browser + AI assistant) for a new shopper and a returning-shopper control.
   - The team-seeded "discount everyone" P0 (labeled seeded, not a Factory run; PR #5 earlier, PR #10 in rehearsal TEST-06) fails the control: a returning shopper is quoted $31.99 instead of $39.99.
   - The Factory fix P1 passes on both paths for both shoppers.
4. **Preflight:** both preview paths report revision P1; quotes offer only `review_cart` (no order or payment route); the production deployment id is the same before and after.
5. **Tests:** 200+ unit tests in the service (every PRD guardrail row, duplicate/out-of-order delivery, decision rules) plus independent QA suites written to break it. Their findings were fixed before the run.

## What a person still decides
Sarah approves only "proceed to human release review" for the exact verified revision. Nothing is merged or deployed to production.

## Built today vs reused
Built today: the remediation service, Factory harness, Automations (repair and chained agent-readiness check), Environment, Workstream, judge trace page, MCP/CLI, and the test and QA suites. Reused: Person 1's sample store (frozen at B1) and Person 2's verifier, both built today by teammates.

## Limitations
- A sample store with fictional data. Impact on sales is not measured.
- P0 is seeded by the team, and labeled as such everywhere.
- Factory Missions are disabled for our org, so the multi-agent second case runs as a Workstream instead (see the Factory table).
- `@droid review` runs on every repair PR, but on PRs #2, #3, #11 and #13 it stopped with "Droid couldn't finish this review". We have no completed `@droid review` verdict to cite.
- `/verify` is available but, until `<VERIFY_RESULT>` is filled in, it has not been run against the final P1 preview.
- Person 2's verifier runs as one long-lived process behind a tunnel (it needs a real browser and keeps its log in memory).
- The hosted verifier runs Person 2's code plus two reliability fixes proposed in https://github.com/abhijandyala/xxhhxx/pull/3 (a 10 s timeout and one retry on store and event requests). That PR is open, not merged yet. We added the fixes because this laptop's network intermittently drops responses from Vercel.

## Challenge entries
**Best use of Vercel Board.** At `<TIMESTAMP_BOARD_CLAIM>` the remediation service claims Person 2's task. At `<TIMESTAMP_BOARD_RETEST>` the independent retest lands in the same thread, and at `<TIMESTAMP_BOARD_DECISION>` the decision. The owner can inspect it with `vercel board read msg_c460649d-5bec-43aa-a358-a7e56f1f679d_1 --json` or the public trace page.

**Best use of Factory Primitives.** At `<TIMESTAMP_FACTORY_RUN>` a webhook Automation starts a Droid in a Factory Environment that opens a one-file PR (`https://github.com/cibarbia05/parity-luma-repairs/pull/15, Factory session `4d6e14c9-7ac9-4bb5-a931-41f35719bdd3``). At `<TIMESTAMP_CONTROL_REJECTS_P0>` the independent control rejects the overbroad candidate and passes the Factory fix. When the repair run ends, a chained Automation runs the Is Agentic before/after check on the preview. A Workstream splits a second store's three defects across parallel agents. Hooks and a reviewer droid back up the result.
