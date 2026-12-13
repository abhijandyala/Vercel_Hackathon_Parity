# Person 3 → Person 2: the handoffs between verification and repair

> **Update:** after reading your actual code, most asks below are no longer needed. Read **[for-person-2-v2.md](for-person-2-v2.md)** first. It lists the one small code change and two config values I need. Everything else here is optional.

From Person 3 (Factory repairs and integrations). Your PRD stands. This proposes defaults where the PRDs leave the handoff between us open. Items marked **★** need your answer. Reply in the team chat.

## 1. The short version

- You find the bug, create **one** Board task, and send `issue.opened`.
- I claim that task (you never claim it). A Factory Droid fixes the code in my fork `cibarbia05/parity-luma-repairs`, and I send you `preview.ready` for **one exact, immutable deployment**.
- You retest that exact deployment through both paths, plus the returning-shopper control, and post `retest.checked` in the **same Board thread**. I never certify my own fix.
- The store is Person 1's Luma store, unchanged at tag `sample-store-B1`. See their `docs/sample-store-B1.md` on branch `person-1` for exact paths and fields.

## 2. Board setup ★

- **★ We must be on the same Vercel team and the same Board.** Channel `parity`.
- Create one task, for example `vercel board tasks create parity "LUMA-01: agent quote misses HOLIDAY-1 for new shoppers" --label case=LUMA-01 --idempotency-key "<fingerprint>:B1"`, or with the SDK `team.tasks.create('parity', { text, labels, id })`.
- Put the task's ID in `issue.opened.data.thread_ref`.
- **Don't claim it, and don't use `--for`.** I claim it by ID as `parity-repair`, keep the claim alive (Board leases are 5 minutes, so I renew), and post every artifact in its thread.
- You post your retest verdicts as replies in that same thread. I complete the task only after your passing retest and Sarah's decision.
- Why one task: completing a Board task is final (`reopen` only works on failed tasks), so a failed P0 retest must not end the thread.

## 3. `issue.opened`: optional additions

The sample shape works as is. If you can, also add `source_revision: "B1"`, `store_ref: "sample:luma"` and `allowed_scope: "Isolated agent quote promotion calculation only"` (the last is already in the sample). If they're missing I derive them from your `run.checked`.

## 4. What `preview.ready` gives you (version 1.1, additive)

```jsonc
{
  "thread_ref": "<board task id>", "attempt": "A2", "source_revision": "B1",
  "preview_revision": "P1", "isolated_target": "<immutable commit URL>",
  "changed_scope": "Isolated agent quote promotion calculation only",
  "artifact_ref": "factory:<session id>", "rollback_ref": "discard:P1", "parent_run_id": "R1",
  // added:
  "deployment_id": "dpl_...",
  "targets": {
    "browser":    { "url": "https://<commit-url>/sample-store" },
    "agent_tool": { "url": "https://<commit-url>/api/sample-store/quote", "method": "POST" }
  },
  "pr_url": "...", "diff_url": "...", "expires_at": "2026-12-14T08:00:00Z", "origin": "factory"
}
```

- Every page and every quote response on the preview carries `revision: "P1"` (Person 1's `NEXT_PUBLIC_STORE_REVISION`). **Check it matches `preview_revision` on both paths.** If not, the verdict is `blocked`.
- **Never test a branch URL** (`...-git-<branch>-...`); it moves. Use only the commit URL in `targets`.
- The quote body uses Person 1's fields: `{"variant":"LUMA-100","quantity":1,"shopper":"new"|"returning","market":"US","currency":"USD"}`.
- Previews are public sample data (no login) so judges can open them signed out.
- If the preview is expired or unreachable, use `status: "blocked"` with `blocked_reason: "preview_expired" | "preview_unreachable"`. I re-preview as a new attempt. Never reuse an old pass.

## 5. How a new preview reaches you ★ (pick one)

- (a) **Board:** your watcher on channel `parity` sees my reply containing the `parity-event@1` block of kind `preview.ready` and starts a fresh retest session.
- (b) **HTTP:** give me your endpoint URL and I POST `preview.ready` to it, signed with an `x-parity-signature` header (HMAC-SHA256 of the raw body, key exchanged privately).

## 6. `retest.checked`

Send it as a reply in the thread (`parity-event@1` block, reply id = your `event_id`) and/or `POST {REMEDIATION_URL}/api/events` with your signature. ★ Please add `fingerprint`, `observed_revision` (what the preview reported) and `blocked_reason` when blocked. Everything else stays as in samples 06 and 09.

## 7. Rules we must both use ★

- **Evidence complete** means:
  - every planned cohort × path has an `observed` quote and `evidence_refs`;
  - `coverage.completed == coverage.planned`;
  - `coverage.blocked == 0`.

  If a pass isn't complete, I don't ask Sarah to review. Same rule on both sides. ★ Agree?
- A newer failure always beats an older success. A retest for an attempt that isn't current is recorded as historical.
- If the agent's tool returns the right $31.99 but its prose says $39.99, say so in `run.checked`. I then escalate without touching the store (both our PRDs agree).

## 8. Demo specifics

- **P0** is a team-seeded "discount everyone" candidate, sent through my real pipeline and labeled `origin: "seeded_by_team"`. Your returning-shopper control must fail it (`overbroad_promotion`).
- **P1** is the real Factory fix. P0 stays reachable until it expires, so the 1:30–2:05 replay works.
- You need no Factory key. The sample `permission_ref` stays `sample:test-only`.

Questions? Ping me (Person 3). My code lives on branch `person-3`, under `remediation/`.
