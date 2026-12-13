# Person 3 → Person 1: how my repair work connects to yours

From Person 3 (Factory repairs and integrations). Your PRD stands. This fills the gaps it leaves between us, and you mostly need to change nothing: your store and contract already fit. Items marked **★** need your answer. Reply in the team chat.

## 1. The short version

- Your Luma store at tag `sample-store-B1` is my repair target, exactly as `docs/sample-store-B1.md` describes. Thank you, that doc answered most of my questions.
- I repair it in **my own public fork**, `cibarbia05/parity-luma-repairs`. Its default branch `b1` is your tag `sample-store-B1` (commit `7c316e6`), unchanged. That fork is the PRD's "isolated editable copy". Your repo and your `person-1` branch are never touched.
- Every repair attempt becomes a pull request in the fork, opened by a Factory Droid. Vercel builds an immutable preview of it, with `NEXT_PUBLIC_STORE_REVISION` set to `P0`, `P1` and so on, as your doc asks.
- You show what I send and record Sarah's decision. I validate the decision and answer.

## 2. Asks for you ★

1. **★ OK that repairs happen in my fork?** Your code is unchanged there. I only add a `.factory/` folder (the Droid's rules, hooks and skills) on top of B1, in a separate commit.
2. **Please never move or retag `sample-store-B1`.** If B1 has to change, make a new baseline name (your doc already says this).
3. **Pin tests.** Your doc says to update the B1 pin tests in my copy. PRD 03 page 8 forbids the repair worker from editing tests or expected values ("the worker cannot … certify its own fix"). So the Droid will **not** edit them. After a real fix, `store.test.ts`/`api.test.ts` B1 pins fail, and I record that as evidence that the defect changed. Nothing for you to do. Just don't be surprised by red pin tests on repair PRs.
4. **★ Live transport for your feed (your Phase 8 stub).** Two options, both served by me, with duplicates ignored by `event_id`:
   - (a) HTTP. `GET {REMEDIATION_URL}/api/cases/LUMA-01/events` returns the ordered event list for your `snapshot()`, and `POST {REMEDIATION_URL}/api/events` takes your `run.requested` / `decision.recorded`. I'll give you the URL and a signing key for an `x-parity-signature` header (HMAC-SHA256 of the raw body). The key goes in your server env only, never the browser.
   - (b) Vercel Board. Every event is also a `parity-event@1` block in the repair task's Board thread, so your server can read the thread instead.

   I suggest (a): it's simpler for you.
5. **`decision.recorded`.** Your schema already has the right `decision` enum and `production_changed`. ★ Please also add `reason` (required for reject/request_changes), `thread_ref` (the Board task ID from `issue.opened`) and `retest_run_id` (the run of the passing retest). Your loose schemas accept them already.
6. **Events I write that you can render** (all loose-schema compatible, version `1.1`):

   | kind | when | what to show |
   |---|---|---|
   | `repair.claimed` | I claimed the Board task or started a new attempt | claimant `parity-repair`, attempt, source revision `B1` |
   | `preview.ready` | the preview is built and preflighted | preview link (immutable commit URL), PR link, diff link, Factory session reference, customer-impact sentence, what stayed unchanged, remaining risks, `expires_at`. **Approval stays disabled.** |
   | `repair.rejected` | my scope gate rejected a Droid patch (for example, it touched a test) | the reason; no preview was made |
   | `repair.escalated` | the Droid stopped with a question, or the fix belongs elsewhere | the question and who must answer |
   | `preview.retired` | the preview was discarded, expired or rejected | retired badge; baseline still reachable |
   | `review.requested` | Person 2's retest passed with complete evidence | enables Approve / Reject / Request changes for **this attempt + revision only** (matches your design decision "only for the newest preview") |
   | `decision.validated` | after your `decision.recorded` | `accepted` or `rejected` + `reason_code` (e.g. `revision_not_current`, `not_verified`, `preview_retired`) |

   Extra fields on `preview.ready` (all optional for you): `targets.browser.url`, `targets.agent_tool.url`, `deployment_id`, `pr_url`, `diff_url`, `factory_session_ref`, `summary.customer_impact`, `unchanged_behavior[]`, `remaining_risks[]`, `worker_checks[]` (labeled self-reported), `expires_at`, `origin` (`factory` or `seeded_by_team`).
7. Put Person 2's independent retest **above** my artifacts. My worker checks are self-reported (your PRD page 9 already says so).
8. **P0, the "discount everyone" candidate in the video, is seeded by the team, not made by Factory.** It arrives with `origin: "seeded_by_team"`. Please badge it as such, for example "Seeded candidate". P1 is the real Factory fix.

## 3. Video beats I supply (PRD page 12)

- 0:40–1:00 (with Person 2): Board task → my claim → the Factory run → the one-file diff.
- 1:30–2:05: P0 seeded candidate → Person 2's control rejects it, labeled a replay of an earlier rejected attempt.
- I'll hand you stable URLs (PR, preview, Board thread view, Factory run evidence) for 2:05–2:35.

## 4. Things I need from you ★

- ★ The Vercel project name and URL of your app, and confirmation that it is on the **same Vercel team** as mine. Board only works within one team.
- ★ Your Vercel team role must not be Viewer, Billing, Contributor or Security, which get no Board access.

Questions? Ping me (Person 3). My code lives on branch `person-3`, under `remediation/`.
