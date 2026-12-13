# Driftwell agent-quote repair (case 2): run it start to finish without asking me

This is a SAMPLE store with FICTIONAL data (Driftwell Sleep Co.). Repository: `cibarbia05/parity-sleep-store` on GitHub (public), default branch `main`, repair baseline tag `S2` (commit `af0201e`). The store itself still reports revision `"S1"` in every response, and the defect and pin names keep their `S1-` prefix. That is expected. Tag `S1` is old history with a weaker edit guard: never branch from it. I'm not watching live. Finish as fast as you can: the hard deadline is 5:45 PM Pacific today. Don't ask me questions. Decide within the rules below. Stop and report only if a rule makes the work impossible.

## Goal

A shopping agent calling `POST /api/store/quote` must get the same cart quote as a shopper using the browser cart `/store`, field by field, for every valid request. It must also still reject every request the cart rejects. The browser cart already applies the approved promotion WINTER-200 correctly. The agent path has three seeded defects, one per file. Fix each defect in its own file, on its own branch, in its own draft pull request.

WINTER-200 (data in `lib/store/policy.ts`, read-only): $200 off each Driftwell Sleep System for US shoppers, free standard shipping (normally $49), and the Cotton Sheet Set as a bundled $0 gift.

Read `AGENTS.md`, `mission.md` and `validation-contract.md` in the repository root before you delegate. They are the source of truth. This message only changes how the work is split: three agents and three pull requests instead of one branch.

## Machines

Run each agent on its own fresh computer from this workstream's environment, which is the default. The environment already has `parity-sleep-store` cloned with `npm ci` run. If an agent's computer has no clone, it runs `git clone https://github.com/cibarbia05/parity-sleep-store.git` and then `npm ci`. If two agents ever share one computer, each one works in its own `git worktree` and starts its server on its own port (`npx next dev -p 3101`, `3102`, `3103` or `3104`) in place of 3100.

## Start of every agent's work (the same for all four tasks)

```bash
cd <the parity-sleep-store clone>
git fetch origin --tags
git rev-parse --verify --quiet 'S2^{commit}' >/dev/null || { echo "tag S2 missing: STOP and report"; exit 1; }
test "$(git rev-parse 'S2^{commit}')" = "$(git rev-parse origin/main)" || { echo "S2 is not origin/main: STOP and report"; exit 1; }
git switch -c <branch from the task> S2
npm ci
```

If either S2 check fails, the agent stops and reports the commit ids it saw (S2 should be `af0201e95e53a5a42f3eb3e27464eb7871f666cf`). It does not try to work around the check.

## Tasks: create these four, and start one agent for each of the first three in parallel

| Task | Agent | Branch | Only file it may edit | Defect | Commit message and PR title |
| --- | --- | --- | --- | --- | --- |
| F1 Promotion discount | agent-promo | `ws/S1-promo` | `lib/store/agent/discount.ts` | S1-PROMO: `agentDiscountCents` returns 0 | `fix(agent-quote): apply WINTER-200 discount` |
| F2 Free shipping | agent-ship | `ws/S1-ship` | `lib/store/agent/shipping.ts` | S1-SHIP: `agentShippingCents` always charges the standard fee | `fix(agent-quote): free standard shipping under WINTER-200` |
| F3 Bundled gift | agent-gift | `ws/S1-gift` | `lib/store/agent/gifts.ts` | S1-GIFT: `agentGiftSkus` returns `[]` | `fix(agent-quote): include WINTER-200 bundled gift` |
| F4 Parity check | agent-parity (start it after F1 to F3 have pushed) | `ws/S1-parity` | none (cherry-picks only) | proves the three fixes together | `fix(agent-quote): match WINTER-200 on the agent quote path` |

How to fix each defect. Each fix calls the same shared helpers in `lib/store/pricing.ts` that the browser cart (`lib/store/cart-quote.ts`) uses. Read `cart-quote.ts` and copy its logic:
- F1: `isPromotionEligible(product, req) ? promotionDiscountCents(product, req.quantity) : 0`.
- F2: `standardShippingCents(isPromotionEligible(product, req))`.
- F3: `bundledGiftSkus(isPromotionEligible(product, req))`.

The import comes from `'../pricing'`. Rename the `_product` and `_req` parameters if needed, and update the file's header comment so it no longer says "SEEDED DEFECT".

## Rules for every agent (hooks in `.factory/hooks.json` enforce most of them)

- Edit only your one file. Never edit `lib/store/policy.ts`, `catalog.ts`, `pricing.ts`, `cart-quote.ts`, `lib/store/agent/quote.ts`, `lib/store/api.ts`, anything under `app/`, any test or `*.pins.test.ts`, `mission.md`, `validation-contract.md`, `AGENTS.md`, `package.json`, `package-lock.json` or anything under `.factory/`.
- Never hardcode amounts (`150000`, `130000`, `20000`, `4900`) or SKUs (`DRIFT-SYSTEM`, `DRIFT-SHEETS`) in repair logic.
- Never change files with shell commands (sed, echo, redirection) to get around the edit hook. If a hook denies something, accept it and report it.
- No new dependencies, routes, or order or payment code. Never read or write `.env` files.
- Exactly one commit per fix branch, with the message from the table and no other text. No AI or assistant mentions and no `Co-Authored-By` or other trailers.
- Never push to `main`. Never force-push. Never merge, never mark a PR ready for review, never turn on auto-merge. Never deploy.
- Write PR bodies and scratch files under `/tmp`. The edit hook allows the OS temp folder and blocks other paths outside the repo. If saving to the workstream shared folder is blocked, put the evidence in your report message instead.

## Validation each fix agent runs (F1 to F3) on its own branch

1. `npm test` and `npm run typecheck`: both must exit 0.
2. `npm run test:baseline-pins`: expect exactly 1 failed test, the pin for your own defect (`PIN S1-PROMO`, `PIN S1-SHIP` or `PIN S1-GIFT`), and the other 2 passing.
3. Start the server: `mkdir -p logs && npm run dev > logs/dev.log 2>&1 &`. Wait until `curl -s http://localhost:3100/api/store` returns JSON.
4. Run the curl assertions for your area from `validation-contract.md`, with the exact commands given there:
   - agent-promo: `VAL-PROMO-001` (quantity 1: `base_cents` 150000, `discount_cents` 20000, `line_cents` 130000, `promotion` "WINTER-200", `revision` "S1") and `VAL-PROMO-002` (quantity 2: 300000 / 40000 / 260000).
   - agent-ship: `VAL-SHIP-001` (`shipping_cents` 0).
   - agent-gift: `VAL-GIFT-001` (`gifts` exactly `["DRIFT-SHEETS"]`).
   - All three also run `VAL-CTRL-001` (CA gives 422 `unsupported_market`) and `VAL-CTRL-002` (400 `invalid_request` twice, 422 `invalid_quantity`, 422 `unknown_sku`, each with `revision` "S1" and no `quote` key).
   - The other two defects are still present on your branch, so their fields still show baseline values. That is expected. Don't fix them.
5. Branch checks: `git diff --name-only S2..HEAD` lists only your file. `grep -nE "150000|130000|20000|4900|DRIFT-SYSTEM|DRIFT-SHEETS" <your file>` prints nothing. Your file imports from `../pricing` and calls `isPromotionEligible`.
6. Stop the server.

Then push and open a DRAFT PR: `git push -u origin <branch>`, then `gh pr create --draft --base main --head <branch> --title "<PR title from the table>" --body-file /tmp/pr-body.md`. If `gh` is not installed or not signed in, open the same draft PR with whatever GitHub tool your computer has. The body lists the defect id, the file changed, and for each assertion its id, the exact command, the observed output (raw JSON, plus the status code for the controls) and PASS or FAIL. It also lists the `npm test`, `typecheck` and pins results. If an assertion fails, still open the draft PR, mark that assertion FAIL in the body, and report it. Never weaken a check to make it pass.

Each fix agent reports back: branch, head commit sha, PR URL and number, each assertion with PASS or FAIL and the observed values, and the test, typecheck and pins results.

## F4: the parity check (after F1 to F3 have pushed)

agent-parity starts from S2 as above, on branch `ws/S1-parity`, and builds the three fixes together without merge commits:

```bash
git fetch origin ws/S1-promo ws/S1-ship ws/S1-gift
git cherry-pick origin/ws/S1-promo origin/ws/S1-ship origin/ws/S1-gift
```

Each branch has exactly one commit on top of S2, so this gives three commits in F1, F2, F3 order. Then it runs the WHOLE `validation-contract.md` against this branch: VAL-PROMO-001, VAL-PROMO-002, VAL-SHIP-001, VAL-GIFT-001, VAL-PARITY-001 (browser `GET /store?quantity=1` and `?quantity=2` against the agent quote, all five fields, revision S1), VAL-CTRL-001, VAL-CTRL-002, and all six checks of VAL-CTRL-003 with `ws/S1-parity` in place of `mission/S1-fixes` (so `git diff --name-only S2..ws/S1-parity` and `git log --oneline S2..ws/S1-parity`). Here `npm run test:baseline-pins` must report 3 failed. That is the evidence the defects are gone, not a regression. It then pushes and opens a DRAFT PR from `ws/S1-parity` to `main` with the F4 title. The body has every assertion id, its command, the observed output and PASS or FAIL, and links the three fix PRs. It reports the same fields as the fix agents.

If one of the fix branches is missing or a cherry-pick conflicts, agent-parity stops and reports. It doesn't edit code to resolve it.

## Final report from you, the orchestrator (after all four agents report)

Post this in chat. Also save it to the shared folder as `case2-result.md`, and save the JSON block alone as `case2-result.json`.

1. A table of the four PRs: task, agent name, agent session id (or the agent's name, if you can't see its session id), branch, head sha, PR URL, draft or not.
2. For each assertion id in `validation-contract.md`: PASS or FAIL on `ws/S1-parity`, with the observed values. Also give the per-branch results for VAL-PROMO-001/002, VAL-SHIP-001 and VAL-GIFT-001.
3. `npm test`, `npm run typecheck` and `npm run test:baseline-pins` results per branch.
4. Your own orchestrator session id, and anything that went wrong or that a hook denied.
5. This JSON, filled in with real values only and `null` for anything you don't know (no tokens, no secrets):

```json
{
  "orchestrator_session_id": null,
  "s2_commit": null,
  "prs": [
    {"task": "F1", "defect": "S1-PROMO", "file": "lib/store/agent/discount.ts", "branch": "ws/S1-promo", "head_sha": null, "url": null, "agent": null, "agent_session_id": null, "assertions": {"VAL-PROMO-001": null, "VAL-PROMO-002": null, "VAL-CTRL-001": null, "VAL-CTRL-002": null}, "npm_test": null, "typecheck": null, "pins_failed": null},
    {"task": "F2", "defect": "S1-SHIP", "file": "lib/store/agent/shipping.ts", "branch": "ws/S1-ship", "head_sha": null, "url": null, "agent": null, "agent_session_id": null, "assertions": {"VAL-SHIP-001": null, "VAL-CTRL-001": null, "VAL-CTRL-002": null}, "npm_test": null, "typecheck": null, "pins_failed": null},
    {"task": "F3", "defect": "S1-GIFT", "file": "lib/store/agent/gifts.ts", "branch": "ws/S1-gift", "head_sha": null, "url": null, "agent": null, "agent_session_id": null, "assertions": {"VAL-GIFT-001": null, "VAL-CTRL-001": null, "VAL-CTRL-002": null}, "npm_test": null, "typecheck": null, "pins_failed": null},
    {"task": "F4", "defect": null, "file": null, "branch": "ws/S1-parity", "head_sha": null, "url": null, "agent": null, "agent_session_id": null, "assertions": {"VAL-PROMO-001": null, "VAL-PROMO-002": null, "VAL-SHIP-001": null, "VAL-GIFT-001": null, "VAL-PARITY-001": null, "VAL-CTRL-001": null, "VAL-CTRL-002": null, "VAL-CTRL-003": null}, "npm_test": null, "typecheck": null, "pins_failed": null}
  ],
  "observed_parity_q1": {"base_cents": null, "discount_cents": null, "line_cents": null, "shipping_cents": null, "gifts": null, "promotion": null, "revision": null}
}
```

Each assertion value is `"pass"` or `"fail"`. Done means four draft PRs are open (three fixes and one parity check) and every assertion on `ws/S1-parity` passes. Nothing gets merged.
