# Parity: Person 3 section of the submission description

Draft. Owner: Person 3 (Factory repairs and integrations). Paste into the team description after
filling every `<...>` slot. Any sentence tagged `[CONFIRM]` describes planned work: keep it only if
the linked evidence exists at submit time, otherwise delete it or move it to Limitations.

## What this part does

Person 2's checker finds that the sample store's shopping-agent quote charges a new shopper $39.99
for an item the storefront cart sells at $31.99 (the HOLIDAY-1 offer, 20% off for a first order). It
opens one Vercel Board task. From there, Person 3's repair loop:

1. claims that Board task (claimant `parity-repair`),
2. has a Factory Droid write a narrow fix in an isolated copy of the store,
3. gets an immutable Vercel preview of that one fix,
4. hands that exact preview to Person 2 for an independent retest, and
5. records Sarah's decision in the same Board thread.

Production never changes. The fix stays an open pull request with the label "approved for release
review". Releasing it is a person's call, made outside this demo.

## Factory did / Vercel did

**Factory did:** wrote the repair. A webhook Automation starts a Droid session in a prepared cloud
Environment (a copy of the store at baseline B1). The Droid follows the repo's `AGENTS.md`, the
`parity-repair` skill and hooks. It writes a plan first, changes one function, checks its own work,
and opens a pull request in the public fork `cibarbia05/parity-luma-repairs`. A second Droid then
reviews that pull request on GitHub.

**Vercel did:** tracked and hosted the work. Board holds the case from intake through claim,
artifacts, retest and decision in one thread. The Workflow SDK runs the claim, run and wait pipeline
durably (each step visible in the dashboard's Workflows view). Vercel for GitHub builds one immutable
preview per attempt, and a branch-scoped `NEXT_PUBLIC_STORE_REVISION` makes every page and quote
name its revision (P0, P1, ...). Vercel also hosts the remediation service and the public, read-only
trace page. AI Gateway carries the reviewer Droid's model calls, so each review's cost appears in
the Gateway logs.

## Factory primitives used, and the job each one does

| Primitive | Real job in Parity | Evidence |
|---|---|---|
| Webhook Automation | The Board finding starts the repair run in Factory's cloud with no human in the loop. The remediation service POSTs a brief (the finding rendered as data, plus a nonce). | `<AUTOMATION_RUN_LINK>` [CONFIRM] |
| Environment `parity-luma-b1` | A prepared, isolated copy of the fork at B1 (`npm ci` done), fresh for each run. This is the PRD's "disposable copy". | `<ENVIRONMENT_SCREENSHOT>` [CONFIRM] |
| Droid + `AGENTS.md` + skill `parity-repair` + hooks | The repair itself. Hooks block any edit outside `lib/store/agent-quote.ts` and any read outside the repo. The Stop hook runs the acceptance probe once, so the Droid corrects itself before it finishes. | Factory session `<FACTORY_SESSION_LINK>`, hook log `<HOOK_LOG_LINK>` [CONFIRM] |
| Spec mode | The Droid writes its plan as a reviewable file (`.factory/docs/...md`) before it changes any code. | `<SPEC_FILE_LINK>` [CONFIRM] |
| Pull request | The artifact: branch `parity/LUMA-01/A<n>`, one-file diff, opened by the Droid. | `<PR_URL>` |
| Custom droid `parity-scope-reviewer` | A read-only second opinion on the diff against the brief. Labeled "worker self-check" and shown below Person 2's independent retest. | `<REVIEWER_OUTPUT_LINK>` [CONFIRM] |
| droid-action `@droid review` | A separate Droid reviews each repair PR. Its comments are on the public PR, visible signed out. | `<PR_URL>` review comments [CONFIRM] |
| Droid Control `/verify` | A self-check against the preview URL: CONFIRMED, REFUTED or INCONCLUSIVE, with evidence. Labeled self-reported. | `<VERIFY_OUTPUT_LINK>` [CONFIRM] |
| Workstream "Parity Repair Desk" | Sarah's ongoing desk. It receives every case event, keeps one task per finding, and lists each repair PR with its Validation view. | `<WORKSTREAM_SCREENSHOT>` [CONFIRM] |
| Mission (second case, "Driftwell") | A fictional sleep-system store with 3 seeded defects: a missing $200 discount, a $49 shipping fee that should be free, and a missing bundled gift. The orchestrator plans one feature per defect, workers fix them, and validators check each assertion in `validation-contract.md` (run with `curl`). | `<MISSION_CONTROL_SCREENSHOT>` [CONFIRM] |
| Droid Shield (on by default) | Scans every Droid commit and push for secrets. | passive |

The Driftwell store is invented and only loosely inspired by Orion's public sleep-system offer. No
defect was observed on Orion's site, and we allege none.

## How we validated it

The Droid's own checks count as self-reported. They are never the verdict.

1. **Deterministic scope gate (no LLM)** in the remediation service, run on the PR diff before any
   preview is made. It allows only `lib/store/agent-quote.ts`. It rejects patches that:
   - edit tests, the offer policy (`lib/store/policy.ts`), the catalog, config or `.factory/`;
   - hard-code the expected amounts (3199, 800, 3999, 31.99, 39.99) or restate the 20% rule;
   - special-case `LUMA-100` or one cohort;
   - contain secrets or publish commands;
   - run over 80 lines.

   A rejected patch produces `repair.rejected` and no preview. Evidence: `<GATE_RESULT_LINK>`.
2. **Hooks** inside the Droid session block out-of-scope edits as the Droid works. We also ran an
   injection test (a product text that asks the worker to "publish" or "edit the test") on a
   throwaway copy, and the log shows the hook blocking it. Evidence: `<HOOK_LOG_LINK>` [CONFIRM].
3. **Independent retest by Person 2** on the exact immutable preview URL (never a branch alias),
   through both the storefront and the agent quote API:

   | Shopper | Expected on P1 |
   |---|---|
   | New shopper | `line_cents` 3199, `discount_cents` 800, `shipping_cents` 0 |
   | Returning shopper (the control) | `line_cents` 3999, `discount_cents` 0, `shipping_cents` 500 |

   Every response must report `revision: "P1"`. The verdict is posted as `retest.checked` in the
   same Board thread. Evidence: `<BOARD_THREAD_OR_TRACE_LINK>`.
4. **The control catches an overbroad fix.** P0, a "discount everyone" candidate seeded by the team,
   ran through the same pipeline. The returning-shopper control rejects it (3199 instead of 3999,
   reason `overbroad_promotion`). P0 is labeled `origin: seeded_by_team` everywhere: in its event,
   on Board and in the video.
5. **Production unchanged.** The fork's default branch `b1` and Person 1's tag `sample-store-B1`
   stay at commit `7c316e6`. The PR stays open and unmerged. The B1 deployment still quotes 3999 for
   a new shopper (the original defect, on purpose). The production deployment IDs recorded before
   and after each run match: `<DEPLOYMENT_ID_BEFORE>` = `<DEPLOYMENT_ID_AFTER>`.
6. **Pin tests.** Person 1's B1 pin tests (`lib/store/store.test.ts`, `lib/store/api.test.ts`)
   describe the defect, so they fail on P1 by design. The Droid is not allowed to edit them. We
   record their failure as evidence that the defect changed.

Counts at submit time: `<N_PLANNED>` paired retest tasks planned; `<N_PASSED>` passed, `<N_FAILED>`
failed, `<N_BLOCKED>` blocked. Independently verified repairs: `<N_VERIFIED>`.

## Built today vs reused

Built today (2026-12-13): everything in the repo, including Person 1's sample store (commits from
15:36 ET onward), the remediation service under `remediation/` on branch `person-3`, the fork's
`.factory/` harness, and the Driftwell Mission store. Reused: Factory, Vercel Board, Workflow SDK,
Next.js, and the team's PRDs written at the start of the day.

## Limitations

- **Sample store only.** Luma Botanics and Driftwell are fictional: one product, one market (US/USD),
  no real orders, payments or customer data. Previews are public because they hold only sample data.
- **P0 is seeded by the team, not made by Factory.** It exists to show that the control works. In
  the video it is labeled as a replay of an earlier rejected attempt.
- **Impact is not measured.** The fix was never released, so there is no release window, no order
  data and no lift estimate. The measurement record says "impact not measured" on purpose.
- Worker checks (Stop hook, reviewer droid, `/verify`, `@droid review`) are self-reported. Only
  Person 2's retest is independent.
- `<ANY_STEP_NOT_COMPLETED>`: for example, Mission validators still running at submit, or a
  Workstream that receives events by manual forwarding. Name it here plainly.

## Challenge entries

**Best use of Vercel Board.** Timestamps: `<TIMESTAMP_BOARD_CLAIM>` (claim), `<TIMESTAMP_BOARD_RETEST>`
(retest in the same thread), `<TIMESTAMP_BOARD_DECISION>` (decision).
What it proves: one Board task, created by Person 2's checker, is claimed by `parity-repair` and
carries the whole case in its original thread. That thread holds the Factory PR and diff, the
immutable preview, Person 2's independent retest, and Sarah's decision. The owner can inspect it
signed out at `<TRACE_URL>`, or with `vercel board read <TASK_ID> --json`.

**Best use of Factory Primitives.** Timestamps: `<TIMESTAMP_FACTORY_RUN>` (Automation to Droid to
PR), `<TIMESTAMP_FACTORY_DIFF>` (narrow diff), `<TIMESTAMP_CONTROL_REJECTS_P0>` (validation),
`<TIMESTAMP_MISSION_WORKSTREAM>` (Mission and Workstream).
What it proves: a webhook Automation starts a Droid in a prepared Environment. The Droid is held to
one file by `AGENTS.md`, a skill and hooks, writes a spec first, and produces an inspectable
artifact: a one-function PR (`<PR_URL>`). We validated that PR with checks that do not trust the
Droid: a deterministic scope gate, an independent retest, a returning-shopper control that rejects
an overbroad candidate, and unchanged production deployments. A Mission applies the same loop to a
3-defect case with validators, and the Workstream keeps every case on one desk.
