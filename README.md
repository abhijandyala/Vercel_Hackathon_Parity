<p align="center">
  <img src="docs/readme/hero.png" alt="Your customer pays $31.99. The AI agent is quoted $39.99. Parity catches it, Factory fixes it, and an independent check proves it." width="100%">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Vercel-Board%20·%20Workflow%20·%20Blob%20·%20Previews%20·%20AI%20Gateway-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel: Board, Workflow, Blob, Previews, AI Gateway">
  <img src="https://img.shields.io/badge/Factory-Automations%20·%20Droids%20·%20Workstreams-0879cf?style=for-the-badge" alt="Factory: Automations, Droids, Workstreams">
  <br>
  <img src="https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16">
  <img src="https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Claude-via%20AI%20Gateway-D97757?style=flat-square&logo=anthropic&logoColor=white" alt="Claude via AI Gateway">
  <img src="https://img.shields.io/badge/Playwright-real%20browser-2EAD33?style=flat-square" alt="Playwright">
  <img src="https://img.shields.io/badge/remediation%20tests-232%20passing-13983e?style=flat-square" alt="232 remediation tests passing">
</p>

<p align="center">
  <a href="https://parity-remediation.vercel.app/case/LUMA-01"><b>Repair trace</b></a> ·
  <a href="https://github.com/cibarbia05/parity-luma-repairs/pull/15"><b>Factory's fix (PR #15)</b></a> ·
  <a href="https://parity-luma-repairs-lh8kf1ofg-abhijandyalas-projects.vercel.app/sample-store"><b>Fixed preview (P1)</b></a> ·
  <a href="https://parity-luma-repairs.vercel.app/sample-store"><b>Production (unchanged)</b></a> ·
  <a href="#try-it"><b>Try it</b></a>
</p>

## The problem

AI shopping assistants don't click through a storefront. They read the store's catalog and call its quote and cart APIs. Those machine-facing paths can be built and cached separately from the pages people see, so the two can disagree.

> *"Your product page, your feed, and your checkout API will eventually disagree about price, availability, or the return window."* (Vercel, *Agentic Commerce*)

Vercel's own `vercel/shop` storefront has had this class of bug. In #552, the Markdown response that agents read for search could use cached data while the HTML page read current data. In #621, agents were offered an *Add to Cart* that Shopify then rejected.

Our customer is Sarah, a fictional merchant who runs an independent skincare brand: 8 people, about $250k a month in sales, an outsourced developer. She launched a holiday sale this morning:

> *"I see $31.99 in my cart. Why is the shopping assistant still quoting $39.99? Can you show me what a customer would actually get?"*

She can check her own cart in a minute. She has no way to repeat that check for the AI agents that shop her catalog. Today she waits for a customer screenshot, forwards it to her developer, waits for a fix, and repeats the manual check at the next promotion.

## What Parity does

Parity tests whether a person and an AI agent get the same offer. When they don't, it gets the code fixed, has the fix retested by a separate service, and leaves the release decision to the merchant.

| | Sarah today | Sarah with Parity |
|---|---|---|
| **Find it** | Notices a customer screenshot | A real browser and a Claude agent buy the same item for the same shopper, and both quotes are saved as evidence |
| **Fix it** | Asks her developer, then waits | A Factory Droid changes one file in a copy of the store, never in production |
| **Check it** | Trusts the fix | A separate verifier retests the exact preview, including a returning shopper who must **not** get the discount |
| **Release it** | Finds out after the fact | She approves release review for that exact revision. Nothing is merged or deployed for her |

## Measured results

<p align="center"><img src="docs/readme/stats.png" alt="4 min 14 s from request to verified fix, 8 s to find the gap, a 1-file Factory fix, 0 production changes" width="100%"></p>

Unless a row says otherwise, the numbers come from the event log of case **LUMA-01** on December 14, 2026, 00:46:52 to 00:51:28 UTC ([`GET /api/cases/LUMA-01/events`](https://parity-remediation.vercel.app/api/cases/LUMA-01/events)).

| What | Result | Source |
|---|---|---|
| Request to an independently verified fix | **4 min 14 s** | `run.requested` → passing `retest.checked` |
| Request to the $8 gap found on both paths | **8 s** | `run.checked`, reason `missing_promotion` |
| Board task opened to claimed by the repair service | **4 s** | `issue.opened` → `repair.claimed` |
| "Discount everyone" candidate rejected by the control | **5 s** after its preview was ready | `retest.checked`, reason `overbroad_promotion` |
| Factory attempt claimed to draft PR | **1 min 59 s** | `repair.claimed` A2 → [PR #15](https://github.com/cibarbia05/parity-luma-repairs/pull/15) |
| Size of the Factory fix | **1 file, +6 / −1** | [PR #15](https://github.com/cibarbia05/parity-luma-repairs/pull/15) |
| The Droid's own probe | **60 / 60** cases pass (3 sizes × quantities 1–10 × 2 shoppers) | rehearsal TEST-06, [PR #11](https://github.com/cibarbia05/parity-luma-repairs/pull/11) |
| Workstream: 3 defects, 3 parallel agents | **3 draft PRs in 87 s** | [parity-sleep-store PRs #1–#3](https://github.com/cibarbia05/parity-sleep-store/pulls), 00:41:38 → 00:43:05 UTC |
| Is Agentic score, production vs the LUMA-01 fix preview | **55 → 55**, no regression (checked automatically) | [PR #15 comment](https://github.com/cibarbia05/parity-luma-repairs/pull/15#issuecomment-7684136560) |
| Is Agentic score after a separate agent-readiness PR | **55 → 96**, essential checks 3/6 → 6/6 | [PR #14](https://github.com/cibarbia05/parity-luma-repairs/pull/14), [before](https://is-agentic.com/scan/parity-luma-repairs-53uji4yj8-abhijandyalas-projects.vercel.app), [after](https://is-agentic.com/scan/parity-luma-repairs-rc8ceriaj-abhijandyalas-projects.vercel.app) |
| Cases that finished the full loop | **3**: TEST-04, TEST-06, LUMA-01 | TEST-02, TEST-03 and TEST-07 stopped and were recorded as escalations with a reason |
| Production changes | **0** | production still quotes a new shopper $39.99 (see [Try it](#try-it)) |

These are price gaps as observed in a sample store. **Sales impact is not measured.**

## How it works

<p align="center"><img src="docs/readme/loop.png" alt="Nine steps across Sarah, the verifier, Vercel and Factory, with timings from LUMA-01" width="100%"></p>

The three teammates' services share one contract of versioned messages. Each message type has exactly one writer: the merchant app (Person 1) writes the request and the decision, the verifier (Person 2) writes findings and retests, and the repair service (Person 3) writes claims and previews. No service grades its own work.

<p align="center"><img src="docs/readme/timeline.png" alt="Timeline of the LUMA-01 run: 4 min 14 s to a verified fix" width="100%"></p>

<details><summary>The same loop as a text diagram</summary>

```mermaid
flowchart LR
  A["Sarah: run check"] --> B["Verifier: browser + Claude agent<br/>$31.99 vs $39.99"]
  B -->|issue.opened| C["Vercel Board task"]
  C -->|claimed once| D["Vercel Workflow repair run"]
  D -->|webhook| E["Factory Automation<br/>Droid edits 1 file"]
  E -->|draft PR| F["Scope gate + Vercel preview"]
  E -.->|run ends| G["Chained Automation: Is Agentic"]
  F -->|preview.ready| H["Verifier retest<br/>new + returning shopper"]
  H -->|control fails| E
  H -->|pass| I["Sarah approves release review"]
  I --> J["Board task completed<br/>production unchanged"]
```

</details>

<p align="center"><img src="docs/readme/trace-luma-01.png" alt="Repair trace for LUMA-01: scope gate passed, independent retest passed, production deployment unchanged" width="88%"></p>
<p align="center"><sub>The public repair trace for LUMA-01, with the evidence for each step: the PR, the Factory session and the preview.</sub></p>

### Why the result can be trusted

<p align="center"><img src="docs/readme/gates.png" alt="Six gates: the seeded P0 passes the scope gate and preflight and is rejected by the independent retest; Factory's P1 passes all six" width="100%"></p>

The easiest way to make the failing test pass is to give **everyone** $8 off. Parity is built to catch that.

| # | Gate | Run by | What it stops |
|---|---|---|---|
| 1 | `PreToolUse` hooks | the Droid | any edit outside `lib/store/agent-quote.ts`, and shell workarounds |
| 2 | `Stop` hook | the Droid | hard-coded prices, `=== 'new'` special cases, `* 0.2` rate restatements. It also runs the probe, so the Droid has to fix its own mistakes before it can finish |
| 3 | Scope gate (deterministic, no LLM) | repair service | out-of-scope files, edits to tests, policy or catalog, secrets, publish commands, diffs over 3 files or 80 lines |
| 4 | Preflight | repair service | a preview on the wrong revision, any order or payment route, any change to the production deployment |
| 5 | Retest with a control | the separate verifier | a fix that is wrong for anyone. The returning shopper must still pay $39.99 plus $5 shipping |
| 6 | Human decision | Sarah | approval applies to one exact revision. A newer preview voids it |

The overbroad candidate **P0** was written by the team, not by the Droid, to prove that gate 5 works. It touches only the allowed file and hard-codes nothing, so it passes gates 3 and 4 by design. The verifier rejected it because the returning shopper was quoted $31.99. Factory's **P1** passed all six gates.

<p align="center"><img src="docs/readme/factory-pr-diff.png" alt="PR #15: one file changed; the agent quote now uses the cart's isHolidayEligible and holidayDiscountCents functions" width="88%"></p>
<p align="center"><sub>The whole Factory fix. The agent quote passed a hard-coded <code>0</code> discount. It now uses the same eligibility and discount functions as the cart.</sub></p>

## How we used Factory

<p align="center"><img src="docs/readme/factory.png" alt="Factory automation chain for one finding, and an API-started Workstream that runs three agents in parallel" width="100%"></p>

| Factory feature | What it does in Parity | Evidence |
|---|---|---|
| **Webhook Automation** "Parity repair (Luma)" | The repair service posts the finding to the webhook, and the repair starts with no human prompt | PR #15, 1 min 59 s after the attempt was claimed |
| **Environment** `parity-luma-b1` | A fresh cloud computer for each run, with the store's fork at baseline B1 and dependencies installed | Factory session `4d6e14c9…` (LUMA-01) |
| **Droid with `AGENTS.md`, a skill and hooks** | Makes the repair. Hooks limit it to one file, and a probe checks its work | Every Factory PR in the fork changes one file |
| **Chained Automation** "Agent-readiness check" | Starts when a repair run ends. Runs Vercel's Is Agentic scanner on production and on the PR's preview, then comments the comparison on the PR | [PR #15: 55 → 55, no regression](https://github.com/cibarbia05/parity-luma-repairs/pull/15#issuecomment-7684136560) |
| **Workstream, started by API** | A batch of findings is posted to `/api/batches`, and the service calls Factory's Sessions API (`POST /api/v0/sessions/workstreams`). An orchestrator splits three defects in a second sample store (discount, shipping, gift) across three agents in parallel | [3 draft PRs](https://github.com/cibarbia05/parity-sleep-store/pulls), each reporting 15/15 tests, a clean typecheck and a one-file diff |
| **Custom droid** `parity-scope-reviewer` | A read-only second review of the diff against the rules | `{"in_scope":true,"violations":[]}` on [PR #2](https://github.com/cibarbia05/parity-luma-repairs/pull/2) |
| **Droid Shield** | Scans every Droid commit and push for secrets | on by default |

<p align="center"><img src="docs/readme/is-agentic-comment.png" alt="Comment from the chained automation on a repair PR: Is Agentic score 55 before and 55 after, no agent-readiness regression" width="70%"></p>

The pricing fix doesn't change agent-readiness, and the check proves it. A separate draft PR ([#14](https://github.com/cibarbia05/parity-luma-repairs/pull/14)) adds server-rendered text, Markdown responses for agents, `llms.txt`, a sitemap and JSON-LD, and raises the Is Agentic score of its preview from **55 to 96**. Production is unchanged.

The first Workstream attempt ran in the Luma environment by mistake. The Luma repair hooks blocked every edit to the other store, and the agents stopped instead of working around them.

## How we used Vercel

| Vercel product | What it does in Parity |
|---|---|
| **Vercel Board** | The verifier opens one task per finding. The repair service claims it by ID, once, and renews the lease while it works. Every later step is posted to the same thread: the claim, the Factory diff, the preview, the retest, the review request and the decision |
| **Vercel Workflow** | Runs the repair as a durable workflow: claim, Factory, PR, scope gate, preview, preflight, wait for the retest, wait for the decision. It survives retries and waits of several hours, and a duplicate message cannot start a second repair |
| **Preview deployments** | Every attempt gets its own deployment at a fixed per-commit URL, labeled with its revision (`P0`, `P1`). The verifier refuses branch URLs, which can change |
| **AI Gateway** | Runs the verifier's AI shopper: Claude with one allowed quote tool |
| **Vercel Blob** | Stores the private, write-once event log and diff files |
| **Is Agentic** | Checks each repair preview for agent-readiness regressions, through the chained Factory automation |

Developers can also reach Parity through a read-only MCP server (`/api/mcp`, token required, added with `droid mcp add`) and a CLI with no dependencies: `node cli/parity.mjs check LUMA-01` exits non-zero unless the case is verified. Both apply the same checks as the website.

## Try it

No login is needed. The store is a fictional sample with no real orders or payments.

```bash
P1=https://parity-luma-repairs-lh8kf1ofg-abhijandyalas-projects.vercel.app   # Factory's fix
B1=https://parity-luma-repairs.vercel.app                                     # production
for URL in $P1 $B1; do for S in new returning; do
  curl -s -X POST "$URL/api/sample-store/quote" -H 'content-type: application/json' \
    -d "{\"variant\":\"LUMA-100\",\"quantity\":1,\"shopper\":\"$S\",\"market\":\"US\",\"currency\":\"USD\"}"; echo
done; done
```

Expected result (amounts in cents):

| | New shopper (gets the deal) | Returning shopper (control) |
|---|---|---|
| **P1**, Factory's fix | `line_cents` **3199**, shipping 0 | `line_cents` **3999**, shipping 500 |
| **B1**, production | `line_cents` **3999**, the original bug. Nothing was released | `line_cents` 3999, shipping 500 |

Then open the [repair trace](https://parity-remediation.vercel.app/case/LUMA-01) to follow the finding, the claim, the rejected candidate, Factory's fix, the retest and Sarah's decision.

<p align="center"><img src="docs/readme/store-luma.png" alt="Luma Botanics sample store at revision P1" width="80%"></p>

## Repository

| Where | Owner | What it is |
|---|---|---|
| [`remediation/`](remediation/) | Person 3 | The repair service (Next.js 16 and Vercel Workflow): signed inbox, case state, scope gate, Board, Factory, Vercel and GitHub clients, trace pages, MCP server |
| [`cli/`](cli/) | Person 3 | `parity check <case>` for CI |
| [`docs/prd/`](docs/prd/) | Team | The three product specs and the shared message contract |
| `person-1` branch | Person 1 | Landing page, onboarding, merchant dashboard, decision screen, and the sample store at baseline B1 |
| `person-2` branch | Person 2 | The verifier: Playwright browser shopper, Claude agent shopper, rule-based verdicts, Board tasks and retests |

```bash
cd remediation && npm ci && npm test   # 232 tests, including the PRD guardrail cases, duplicate and out-of-order messages, and decision rules
```

## Limits

- The store, its prices and Sarah are fictional. Sales impact is not measured.
- The overbroad P0 candidate was written by the team to test the control, and it is labeled as seeded everywhere it appears.
- Factory Missions are turned off for our organization, so the multi-agent case uses a Workstream.
- `@droid review` runs on every repair PR, but it has not completed a review yet, so we don't cite it.
- The verifier needs a real browser, so it runs as one long-lived process instead of serverless functions.

<p align="center"><sub>Built at <b>Sleigh the Backlog</b> (Vercel × Factory × Orion), San Francisco, December 13, 2026.</sub></p>

## Running the frontend locally (person-1)

Needs Node.js 24 or newer.

```bash
npm install
npm run dev          # http://localhost:3000
```

| Script                                    | What it does                                     |
| ----------------------------------------- | ------------------------------------------------ |
| `npm run dev`                             | Start the dev server                             |
| `npm run build`                           | Production build                                 |
| `npm run lint`                            | ESLint (Next.js rules)                           |
| `npm run format` / `npm run format:check` | Prettier write / check                           |
| `npm run typecheck`                       | TypeScript, no emit                              |
| `npm test`                                | Vitest, run once (`npm run test:watch` to watch) |

Environment variables: copy `.env.example` to `.env.local`. Nothing is required yet, because Phase 0 runs on fixtures.

### Folder layout

| Folder          | Holds                                           |
| --------------- | ----------------------------------------------- |
| `app/`          | Routes (Next.js App Router)                     |
| `components/`   | Shared UI components                            |
| `lib/contract/` | Types and validation for the 10 shared messages |
| `lib/case/`     | Case store: event reducer and selectors         |
| `lib/feed/`     | Event feed adapter (fixture and live)           |
| `lib/store/`    | Luma Botanics sample store (baseline B1)        |
| `fixtures/`     | Synthetic LUMA-01 messages and edge cases       |
| `docs/`         | PRDs and phase cards                            |

The sample store is at `/sample-store`, with its agent API under `/api/sample-store`. Teammates: see
[docs/sample-store-B1.md](docs/sample-store-B1.md) before testing or repairing it.
