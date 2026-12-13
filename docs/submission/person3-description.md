# Person 3: Factory repairs & integrations (submission section)

Slots still to fill after the live run: `<LUMA_TASK_ID>`, `<P1_PREVIEW_URL>`, `<LUMA_PR_URL>`, `<TIMESTAMP_*>`.

## What Person 3 built today
The remediation service: when Person 2's verifier proves that the AI shopping assistant gets a different price than the cart, Person 3's service claims the Vercel Board task, has a Factory Droid repair the code in an isolated copy, publishes an immutable preview of the fix, hands it back to Person 2 for an independent retest, and records Sarah's decision. Production never changes.

- **Service (Vercel, Next.js 16 + Workflow SDK):** https://parity-remediation.vercel.app
- **Public repair trace for judges:** https://parity-remediation.vercel.app/case/LUMA-01
- **Isolated editable copy of the store (fork):** https://github.com/cibarbia05/parity-luma-repairs. Branch `b1` = Person 1's frozen baseline (tag `sample-store-B1`) plus the Factory harness. Nothing else changed.
- **Baseline B1, the live store (production, untouched):** https://parity-luma-repairs-53uji4yj8-abhijandyalas-projects.vercel.app. Its agent quote still says $39.99 for a new shopper.

## What Factory did
| Factory primitive | Real job | Evidence |
|---|---|---|
| **Webhook Automation** "Parity repair (Luma)" | My service POSTs the finding. Factory starts a repair run with no human in the loop. | Cloud-run PRs #2 and #3: the Droid opened each PR about 2 minutes after the webhook. |
| **Environment** `parity-luma-b1` | A prepared cloud computer with the fork at B1 and `npm ci` done. Each run gets a fresh one (the PRD's "disposable copy"). | Factory session `9d0914e1-e653-4f68-9b86-7a9054b2afcf` (PR #2) |
| **Droid + `AGENTS.md` + skill + hooks** | The repair itself. `PreToolUse` hooks block every edit except `lib/store/agent-quote.ts`. A `Stop` hook re-checks scope and forbidden patterns (hard-coded prices, `=== 'new'`, `* 0.2`) and runs the acceptance probe, so the Droid fixes its own mistakes. | `.factory/` on `b1`. PR #2's diff: one file, +6/−1, reusing the cart's own `isHolidayEligible` and `holidayDiscountCents`. |
| **Custom droid `parity-scope-reviewer`** | Read-only second opinion on the diff vs the rules. | Verdict `{"in_scope":true,"violations":[]}` in PR #2's JSON report |
| **droid-action `@droid review`** | An independent Droid reviews every repair PR on GitHub, visible signed out. | `factory-droid[bot]` comments on https://github.com/cibarbia05/parity-luma-repairs/pull/2 |
| **Droid Control `/verify`** | A worker-side self-check of a preview URL (CONFIRMED / REFUTED / INCONCLUSIVE with evidence). Labeled self-reported. | `factory-local/verify-preview.md`; a run against the P1 preview is linked after the live run |
| **Droid Shield** | Secret scanning on every Droid commit/push (on by default) | — |

Also built: a read-only **Parity MCP server** (`/api/mcp`, token-gated) that a Factory Droid can connect to with `droid mcp add`, plus a zero-dependency CLI (`cli/parity.mjs check LUMA-01` exits non-zero unless the case is verified). This is the PRD's developer access, enforcing the same gates as the website.

## What Vercel did
- **Vercel Board:** Person 2 opens one task per finding. My service claims it by ID (exactly once, with the lease renewed during the run) and posts every step into the same thread as `parity-event@1` blocks: claim, Factory artifact with the diff attached, preview (`vercel-deployment@1` block), retest, review request and decision.
- **Vercel for GitHub previews:** every repair PR gets an immutable per-commit deployment, labeled with its revision (`P0`, `P1`) through a branch-scoped environment variable.
- **Vercel Workflow:** a durable pipeline (claim → Factory → PR → gate → preview → preflight → wait for retest → wait for decision) that survives retries and long waits. Duplicate deliveries can't start a second repair.
- **Vercel Blob:** private, write-once event log and diff artifacts.
- **AI Gateway:** used by Person 2's AI shopper.

## How the result was checked (independent of the AI that wrote it)
1. **Deterministic scope gate (no LLM):** only `lib/store/agent-quote.ts` may change. Hard-coded amounts, rate restatements, cohort or SKU special-casing, secrets, test or policy edits, and publish commands are rejected.
2. **Hooks inside the Droid:** bypasses (shell edits to other files, `quantity <= 2` hacks) are blocked and logged.
3. **Independent retest by Person 2's verifier**, a separate service that shops both paths (real browser + AI assistant) for a new shopper and a returning-shopper control.
   - The team-seeded "discount everyone" P0 (PR #5, labeled seeded, not a Factory run) fails the control: a returning shopper is quoted $31.99 instead of $39.99.
   - The Factory fix P1 passes on both paths for both shoppers.
4. **Preflight:** both preview paths report revision P1; quotes offer only `review_cart` (no order or payment route); the production deployment id is the same before and after.
5. **Tests:** 200+ unit tests in the service (every PRD guardrail row, duplicate/out-of-order delivery, decision rules) plus independent QA suites written to break it. Their findings were fixed before the run.

## What a person still decides
Sarah approves only "proceed to human release review" for the exact verified revision. Nothing is merged or deployed to production.

## Built today vs reused
Built today: the remediation service, Factory harness, Automation, Environment, judge trace page, MCP/CLI, and the test and QA suites. Reused: Person 1's sample store (frozen at B1) and Person 2's verifier, both built today by teammates.

## Limitations
- A sample store with fictional data. Impact on sales is not measured.
- P0 is seeded by the team, and labeled as such everywhere.
- Factory Missions are disabled for our org, so the planned multi-agent second case runs as a Workstream only if time allowed: `<WORKSTREAM_STATUS>`.
- Person 2's verifier runs as one long-lived process behind a tunnel (it needs a real browser and keeps its log in memory).

## Challenge entries
**Best use of Vercel Board.** At `<TIMESTAMP_BOARD_CLAIM>` the remediation service claims Person 2's task. At `<TIMESTAMP_BOARD_RETEST>` the independent retest lands in the same thread, and at `<TIMESTAMP_BOARD_DECISION>` the decision. The owner can inspect it with `vercel board read <LUMA_TASK_ID> --json` or the public trace page.

**Best use of Factory Primitives.** At `<TIMESTAMP_FACTORY_RUN>` a webhook Automation starts a Droid in a Factory Environment that opens a one-file PR (`<LUMA_PR_URL>`). At `<TIMESTAMP_CONTROL_REJECTS_P0>` the independent control rejects the overbroad candidate and passes the Factory fix. Hooks, a reviewer droid and `@droid review` back up the result.
