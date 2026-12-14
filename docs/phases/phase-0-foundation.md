# Phase 0 — Foundation (Person 1 · Frontend)

Source: `docs/prd/Parity-01-Frontend.pdf` (pages 5, 7, 10, 14–17).

Phase 0 has no screens. Its job is to give later phases a deployed app, a single set of rules, and the sample case LUMA-01 replaying from fixtures. Then Phases 1–4 can be built without waiting on Person 2 or Person 3.

- **0.1–0.2:** basic setup.
- **0.3 onward:** design decisions and the foundation itself.

**Boundary for every card:** Person 1 displays events and writes only `run.requested` and `decision.recorded`. No card runs a shopper, computes a verdict, opens or claims a Board task, calls Factory, or stores credentials.

| Card | Title                           | Kind       | Timebox |
| ---- | ------------------------------- | ---------- | ------- |
| 0.1  | Project setup                   | Basics     | 15 min  |
| 0.2  | Vercel deployment               | Basics     | 10 min  |
| 0.3  | Design decisions                | Design     | 20 min  |
| 0.4  | Shared message contract         | Foundation | 20 min  |
| 0.5  | LUMA-01 fixtures and edge cases | Foundation | 15 min  |
| 0.6  | Case store (event reducer)      | Foundation | 30 min  |
| 0.7  | Event feed adapter              | Foundation | 15 min  |
| 0.8  | App shell and routes            | Foundation | 15 min  |

---

## 0.1 · Project setup

**Kind:** Basics · **Depends on:** nothing

**Goal:** a clean app skeleton on the `person-1` branch.

**First, decide:** does a frontend already exist? The PRD says to "keep the frontend that already works." If it does, import it here and skip the scaffold. Judges will ask what existed before the event.

**Tasks**

- Scaffold Next.js (App Router) + TypeScript + Tailwind.
- Add lint, format and test scripts (Vitest for the reducer in 0.6).
- Folder layout: `app/` (routes), `components/`, `lib/contract/` (0.4), `lib/case/` (0.6), `lib/feed/` (0.7), `fixtures/` (0.5).
- Add `.env.example` with no real values, and a `.gitignore` that excludes `.env*`.
- Update the README with how to run the app locally.

**Done when** `npm run dev`, `npm run lint` and `npm test` all pass on a fresh clone.

---

## 0.2 · Vercel deployment

**Kind:** Basics · **Depends on:** 0.1

**Goal:** a public URL exists from the first hour onward.

**Tasks**

- Link the repo to a Vercel project, under the team's event account.
- Make sure the `person-1` branch gets preview deploys.
- Confirm a **signed-out** visitor can open the demo URL. Vercel's Deployment Protection can block judges on preview URLs.
- Confirm event credits before relying on them (PRD page 4, "Access check").

**Done when** a push to `person-1` produces a URL that loads in a private window.

---

## 0.3 · Design decisions

**Kind:** Design · **Depends on:** 0.1

**Goal:** settle the rules every screen follows, so later phases never debate them. Write them in `docs/design-decisions.md`, one line per decision.

**Decide and record**

1. **Status vocabulary.** These are the only states the UI shows: `Pass`, `Fail`, `Blocked`, `Needs review`, `Not reached`, `Historical`, `Unavailable`, `Pending`. Each one always has **text + icon + color**, never color alone.
2. **Provenance badge.** Every evidence view carries one of `LIVE`, `RECORDED · <time> · <revision>`, `SAMPLE` or `UNAVAILABLE`. An animation or script never runs under a `LIVE` badge.
3. **Money.** Prices are always rendered from Person 2's `*_cents` fields. The UI formats the numbers but never re-derives prices or verdicts. The "Agent quote is $X higher" line shows only when Person 2's `run.checked` marks the outcomes comparable.
4. **Copy rules.** "$8 quote gap" is allowed. "Lost revenue" or "per visitor" claims are not. With no sales evidence, show "Impact not measured", and label example arithmetic as an example.
5. **Visual language.** Evidence-first and calm: neutral palette, one accent color, and a highlight reserved for the discrepancy row. Default to no decorative motion, and respect `prefers-reduced-motion`.
6. **Layout pattern.** Desktop uses two columns (Browser simulation | Agent path) with rows aligned by step. Mobile stacks both observations under one shared step heading, with the request pinned.
7. **Redaction.** The UI renders only opaque references (`sample:board:01`), never tokens, cookies, customer details or model reasoning.
8. **Accessibility baseline.** Logical focus order and visible focus rings. Every status is announced as text.

**Output:** `docs/design-decisions.md`, plus design tokens (colors, type scale, status styles) in the Tailwind config.

**Done when** a teammate can read the doc in 2 minutes and predict how a "blocked retest on P1" would look.

---

## 0.4 · Shared message contract

**Kind:** Foundation · **Depends on:** 0.1

**Goal:** TypeScript types and runtime validation for the 10 shared messages, mirroring PRD pages 5 and 14–17 exactly.

**Tasks**

- Envelope fields: `version`, `event_id`, `case_id`, `run_id`, `kind`, `owner`, `at` (UTC ISO), `data`.
- One schema per kind, with its writer:

  | kind                | owner |
  | ------------------- | ----- |
  | `run.requested`     | 1     |
  | `run.checked`       | 2     |
  | `issue.opened`      | 2     |
  | `repair.claimed`    | 3     |
  | `preview.ready`     | 3     |
  | `retest.checked`    | 2     |
  | `decision.recorded` | 1     |

- Validate on the way in (Zod or similar): reject unknown **major** versions, missing identity fields, and a `kind`/`owner` mismatch.
- Money stays in integer cents end to end.
- Keep the shared keys exactly as written. Internal names can differ, but the wire keys cannot (PRD "Team check", page 14).

**Boundary:** these types _mirror_ the team agreement; they don't define it. Any change to a shared key is agreed with Person 2 and Person 3 first.

**Done when** all 10 sample messages parse, and a copy with `"version":"2.0"` or a missing `case_id` is rejected.

---

## 0.5 · LUMA-01 fixtures and edge cases

**Kind:** Foundation · **Depends on:** 0.4

**Goal:** the full B1 → P0 → P1 story replays locally with no backend.

**Tasks**

- Copy the 10 messages from pages 14–17 verbatim into `fixtures/luma-01.json`.
- Add edge-case fixtures, one for each PRD "Team check":
  - **Duplicate:** same `event_id` sent twice → one task, one claim, one preview.
  - **Late result:** the P0 `retest.checked` arrives after P1's `preview.ready` → P1 stays current and still needs its own verdict.
  - **Out of order:** `preview.ready` arrives before its `repair.claimed` → it waits until the parent exists.
  - **Stale decision:** a `decision.recorded` for P0 → rejected.
  - **Missing evidence:** P1 has no `retest.checked` → approval blocked.
  - **Bad version / missing identity** → rejected.
- Every fixture is labeled synthetic, and all references stay fictional.

**Done when** each edge case has an expected final state written beside it.

---

## 0.6 · Case store (event reducer)

**Kind:** Foundation · **Depends on:** 0.4, 0.5

**Goal:** one pure function, `(state, event) → state`, that turns any event stream into the current truth for a case. Every screen reads from this store.

**Rules it enforces (PRD page 5)**

- A duplicate `event_id` has no effect.
- An unknown major version or missing identity is rejected.
- Out-of-order messages are quarantined until their parent exists.
- An older success never replaces a newer failure.
- A new run gets a new `run_id` and links to its parent, and history is kept, never overwritten.
- A changed policy, baseline or revision marks earlier results `Historical`.

**Derived views (selectors)**

- Current request, latest run, and latest verdict **per preview revision**.
- Current preview and the attempt chain (A1/P0 → A2/P1).
- Board responsibility: thread, claimant, latest activity.
- **Approval eligibility.** Approval is allowed only when all of these hold:
  - the newest preview has a `retest.checked` for exactly that revision
  - that retest has `status: pass` and `control_status: pass`
  - nothing newer exists

  Otherwise the selector returns the reason it's blocked. This is UI gating on Person 2's verdict, not a new verdict.

**Done when** unit tests pass for the main fixture plus every 0.5 edge case. All of these hold:

- The final state is "P1 verified, approved for release review."
- P0 shows as rejected for the overbroad discount.
- Replaying in a different order gives the same result.

---

## 0.7 · Event feed adapter

**Kind:** Foundation · **Depends on:** 0.6

**Goal:** screens don't know or care where events come from.

**Tasks**

- One interface with two sources:
  - **Fixture source:** replays at a chosen speed. Always badged `RECORDED`/`SAMPLE`.
  - **Live source:** a stub for now. Transport is settled with Person 2 and Person 3 in Phase 8, since the PRD leaves it open.
- Connection state: `connected`, `reconnecting`, `unavailable`. When unavailable, show the Unavailable state; never fall back silently to fixtures under a LIVE badge.
- On reconnect, load the authoritative latest state, then apply new events through the reducer, so duplicates or late events can't roll the UI back.
- Outbound: `sendRunRequested()` and `sendDecisionRecorded()` with an idempotency key, so a double-click or timeout can't create two runs. Runs can be recovered by `run_id`.

**Done when** switching between fixture mode and the live stub changes the badge and nothing else.

---

## 0.8 · App shell and routes

**Kind:** Foundation · **Depends on:** 0.3, 0.7

**Goal:** empty but working pages for every later phase, all wired to the case store.

**Routes (placeholders)**

- `/`: landing (Phase 2)
- `/run`: run form (Phase 3)
- `/case/[caseId]`: dashboard, with views for comparison (Phase 4), issue (Phase 5) and repair (Phase 6)
- `/sample-store`: Luma Botanics B1 (Phase 1)

**Tasks**

- Global header with the Parity name, the current case and the provenance badge.
- A plain debug list on `/case/LUMA-01` that renders the store's derived state as text. This is a dev-only event log, hidden in production for redaction.
- Status components from 0.3 (badge, status pill, money cell) built once and reused.

**Done when** the deployed URL `/case/LUMA-01` shows the whole fixture story as plain text, including P0 rejected, P1 verified and the approval reason.

---

## Phase 0 exit check

- [ ] A signed-out visitor can open the deployed URL. **Deferred: card 0.2 (Vercel) moves to the end, by decision.**
- [x] `docs/design-decisions.md` exists, and tokens are in `app/globals.css` (Tailwind 4 keeps them there).
- [x] All 10 messages validate, and bad ones are rejected.
- [x] The reducer tests pass for every edge case.
- [x] `/case/LUMA-01` renders the full B1 → P0 → P1 story from fixtures.
- [x] Nothing in the codebase computes a verdict, calls Board or Factory, or stores a credential.
