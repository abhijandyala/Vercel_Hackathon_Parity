# Driftwell agent-quote repair (case 2), fast run: finish in 20 minutes without asking me

SAMPLE store, FICTIONAL data (Driftwell Sleep Co.). Repo: `cibarbia05/parity-sleep-store` (public). Default branch `main`. Repair baseline tag `S2` (commit `af0201e`). The store reports revision "S1"; that is expected. The hard deadline is soon: don't ask me questions, and decide within these rules. Read `AGENTS.md` in the repo root first.

## Goal
The agent quote path (`POST /api/store/quote`) must match the browser cart for promotion WINTER-200 (data in `lib/store/policy.ts`, read-only). Three seeded defects, one per file. Create 3 tasks and start 3 agents IN PARALLEL right away, one per row. Each gets its own branch and its own draft PR.

| Task | Agent | Branch | Only file it may edit | Fix (copy the logic of `lib/store/cart-quote.ts`, import from `'../pricing'`) | Commit message = PR title |
|---|---|---|---|---|---|
| F1 | agent-promo | `ws/S1-promo` | `lib/store/agent/discount.ts` | `isPromotionEligible(product, req) ? promotionDiscountCents(product, req.quantity) : 0` | `fix(agent-quote): apply WINTER-200 discount` |
| F2 | agent-ship | `ws/S1-ship` | `lib/store/agent/shipping.ts` | `standardShippingCents(isPromotionEligible(product, req))` | `fix(agent-quote): free standard shipping under WINTER-200` |
| F3 | agent-gift | `ws/S1-gift` | `lib/store/agent/gifts.ts` | `bundledGiftSkus(isPromotionEligible(product, req))` | `fix(agent-quote): include WINTER-200 bundled gift` |

Rename `_product` and `_req` if needed, and update the file's header comment so it no longer says "SEEDED DEFECT".

## Each agent, start to finish
```bash
# use the existing clone if there is one; otherwise:
git clone https://github.com/cibarbia05/parity-sleep-store.git && cd parity-sleep-store
git fetch origin --tags
git switch -c <branch> S2
npm ci
```
1. Make the one-file fix.
2. Run `npm test` and `npm run typecheck`; both must exit 0. Run `npm run test:baseline-pins`; expect exactly 1 failure, the pin for your own defect.
3. `git diff --name-only S2..HEAD` lists only your file. `grep -nE "150000|130000|20000|4900|DRIFT-SYSTEM|DRIFT-SHEETS" <your file>` prints nothing.
4. Make one commit with the message from the table and no trailers. `git push -u origin <branch>`. Then `gh pr create --draft --base main --head <branch> --title "<title>" --body-file /tmp/pr-body.md` (or use any GitHub tool you have). The body lists the defect, the file, each check with its command, its output and PASS/FAIL, and says "Part of the Driftwell workstream (3 parallel agents)."
5. Report: branch, sha, PR URL, check results.

## Rules (hooks enforce most of them)
- Edit only your one file. No tests, policy, pricing, cart-quote, app/, package files or .factory/.
- No hardcoded amounts or SKUs. No shell edits around a hook denial.
- No AI or assistant mentions. Never push to main, force-push, merge, mark ready, or deploy. Never read or write .env files.
- If a check fails, still open the draft PR, mark it FAIL, and report it. Never weaken a check.

## Your final report (orchestrator)
A table of the 3 PRs (task, agent, branch, sha, PR URL, check results), your orchestrator session id, and anything a hook denied. Done means 3 draft PRs are open. Nothing gets merged.
