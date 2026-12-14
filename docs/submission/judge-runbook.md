# Judge runbook (signed out) and live-demo runbook (team)

Fill every `<...>` slot before submit. All URLs must open in a signed-out browser. The store is a
fictional sample store, so no login, real orders or payments are involved.

| Slot | What it is |
|---|---|
| `<TRACE_URL>` | Public read-only trace page for case LUMA-01 on the remediation service, for example `<REMEDIATION_URL>/case/LUMA-01` |
| `<PR_URL>` | P1 repair PR in `https://github.com/cibarbia05/parity-luma-repairs` |
| `<P1_URL>` | Immutable **commit** deployment URL of P1 (not the `-git-<branch>-` alias) |
| `<P0_URL>` | Immutable commit deployment URL of the seeded P0 candidate (until it expires) |
| `<B1_URL>` | Baseline B1 deployment (the fork's production deployment of branch `b1`) |

## Part 1: try it yourself (about 5 minutes)

### 1. Follow the case

Open `<TRACE_URL>`.

Full rehearsal through the real independent verifier (passed end to end on 2026-12-13, 23:31–23:36
UTC): https://parity-remediation.vercel.app/case/TEST-06. It shows the same event order.

Expected: one case, LUMA-01, with events in this order:

1. `issue.opened` (Person 2's checker)
2. `repair.claimed` (claimant `parity-repair`, source B1)
3. `preview.ready` for P0 (`origin: seeded_by_team`), then `retest.checked` fail (`overbroad_promotion`), then `preview.retired`
4. `preview.ready` for P1 (`origin: factory`), then `retest.checked` pass, then `review.requested`
5. `decision.recorded`, then `decision.validated`

Each entry links to its Board task, PR, diff or preview.

### 2. Inspect the Factory artifact

Open `<PR_URL>`.

Expected:
- **Files changed: 1**, `lib/store/agent-quote.ts`. The discount argument that was hard-coded as
  `0` now comes from the same eligibility and discount functions the storefront cart uses
  (`isHolidayEligible`, `holidayDiscountCents` from `lib/store/pricing.ts`).
- No changes to tests, `lib/store/policy.ts` or prices.
- The PR is **open, not merged**, and labeled "approved for release review" once Sarah has decided.
- A comment from `@droid review` (a second Droid). This counts as a self-check, not the verdict.
  On earlier PRs it stopped with "Droid couldn't finish this review".
- A comment from the chained Factory Automation "Agent-readiness check (Is Agentic)", which runs when
  the repair run ends and posts Is Agentic scores for B1 (before) and the PR preview (after).
  The fix touches only pricing, so expect "no agent-readiness regression", not a higher score.
- Pin-test CI may show red on purpose: Person 1's B1 tests describe the defect, and the Droid may not
  edit them.

### 3. Check P1 yourself through the agent's quote API

macOS/Linux (bash or zsh):

```bash
P1=<P1_URL>
curl -s -X POST "$P1/api/sample-store/quote" -H 'content-type: application/json' \
  -d '{"variant":"LUMA-100","quantity":1,"shopper":"new","market":"US","currency":"USD"}'
curl -s -X POST "$P1/api/sample-store/quote" -H 'content-type: application/json' \
  -d '{"variant":"LUMA-100","quantity":1,"shopper":"returning","market":"US","currency":"USD"}'
```

Windows PowerShell:

```powershell
$P1 = '<P1_URL>'
foreach ($s in 'new','returning') {
  Invoke-RestMethod -Method Post -Uri "$P1/api/sample-store/quote" -ContentType 'application/json' `
    -Body (@{variant='LUMA-100';quantity=1;shopper=$s;market='US';currency='USD'} | ConvertTo-Json) |
    ConvertTo-Json -Depth 5
}
```

Expected (amounts in cents):

| Shopper | `revision` | `quote.line_cents` | `quote.discount_cents` | `quote.shipping_cents` |
|---|---|---|---|---|
| new | `P1` | **3199** | 800 | **0** |
| returning (control) | `P1` | **3999** | 0 | **500** |

### 4. Check P1 in the browser

Open `<P1_URL>/sample-store`. Under "Sample shopper", choose **New customer (first order)**, choose
**100 ml**, quantity 1, then **Add to cart**.

Expected: line $31.99 and shipping $0.00, and the page says SAMPLE and revision P1. Switch to
**Returning customer** (this empties the cart) and add the same item.

Expected: $39.99 and shipping $5.00. Both paths now agree.

### 5. Confirm production did not change

```bash
B1=<B1_URL>
curl -s -X POST "$B1/api/sample-store/quote" -H 'content-type: application/json' \
  -d '{"variant":"LUMA-100","quantity":1,"shopper":"new","market":"US","currency":"USD"}'
git ls-remote https://github.com/cibarbia05/parity-luma-repairs refs/heads/b1
```

Expected:
- `"revision":"B1"` and `"line_cents":3999` for a **new** shopper. This is the original defect,
  still in place, because nothing was released.
- Branch `b1` is at commit `7c316e6fed5a1f3ca0546b1077097a10cf166033`, the same commit as Person 1's
  tag `sample-store-B1`.

### 6. Optional: the rejected candidate

Run the step 3 commands against `<P0_URL>`.

Expected: `revision` P0, and **3199 for both** shoppers. The returning-shopper control should get
3999, which is why Person 2's retest failed P0. P0 was seeded by the team to test the control.
Factory did not write it.

## Part 2: live demo runbook (team)

Roles: **P1** = Person 1 (frontend, plays Sarah), **P2** = Person 2 (verification, Board task),
**P3** = Person 3 (repairs). Total of about 3 minutes, following the video order.

Setup (by 5:40 PM PT):
- P3's laptop: tabs 1–4 in a signed-out profile: `<TRACE_URL>`, `<PR_URL>`, `<P1_URL>/sample-store`,
  `<P0_URL>/sample-store`. Plus a terminal with the curl commands from steps 3 and 5 pasted into a
  script, and the Factory app on the LUMA-01 session (Settings closed).
- P2's laptop: Board task LUMA-01 open, plus their checker ready to run.
- P1's laptop: the Parity frontend on case LUMA-01.
- Everyone: notifications off, bookmarks bar hidden, and no `.env` or settings windows open.

| Step | Who | Clicks / says | Expected on screen |
|---|---|---|---|
| 1 | P1 | Frontend: Sarah's sale, the request | Case LUMA-01, sample store B1 |
| 2 | P2 | Runs the checker on B1 | Browser 3199 vs agent 3999, reason `missing_promotion` |
| 3 | P2 | Opens the Board task | Task LUMA-01, unclaimed or just claimed |
| 4 | P3 | Board thread → claim reply → Factory session → PR tab | Claim by `parity-repair`, Droid session, 1-file diff |
| 5 | P2 | Retest of P1 (both paths plus the control) | Verdict pass, posted in the thread |
| 6 | P3 | Terminal: P0 curl for new and returning, then the Board P0 fail | 3199 / 3199, `overbroad_promotion`, overlay "REPLAY · seeded by team" |
| 7 | P1 | Frontend: P1 review → Sarah approves for release review | `decision.recorded`, then `decision.validated` accepted |
| 8 | P3 | Terminal: B1 curl | B1 still 3999, so production is unchanged |
| 9 | P1 | Closing: built today, reused, next promotion, impact not measured | — |

**Optional live trigger:** if judges ask to see Factory start live, P2 re-sends `issue.opened` for a
**new** case or fingerprint. The repair service claims it and starts a new Automation run. Keep
talking over the finished run while the new one progresses beside it. Re-sending the same issue must
return the existing attempt (no second run). That is a guardrail, and it is fine to show.

### Fallback

The trigger is any step that stalls for more than 10 seconds: a Board, Factory, Vercel or network
failure.

- Switch to the earlier real run. The screen gets the overlay `RECORDED · <HH:MM PT> · <revision>`,
  and you say "This is our earlier real run from <time>."
- The fallback assets are the same public URLs (trace page, PR, P1 and P0 commit URLs). These stay
  up even if Board or Factory is slow. Also keep a local screen recording of the best run at
  `<LOCAL_RECORDING_PATH>`.
- Never present a recorded or seeded step as live. If a step failed, say which one, and leave it
  labeled on the trace page.
