# Local end-to-end smoke test (Person 3)

`run-local.mjs` runs the three Parity services on one machine and plays case LUMA-01 over HTTP:

1. `run.requested` → Person 2's verifier shops B1 → `run.checked` (expect fail, `missing_promotion`) + `issue.opened`
2. `repair.claimed` A1 + `preview.ready` P0 (the team-seeded overbroad fix) → Person 2 retest (expect the returning control to fail, `overbroad_promotion`)
3. `repair.claimed` A2 + `preview.ready` P1 (the real Factory fix) → Person 2 retest (expect pass, `verified_for_tested_scope`)
4. `decision.recorded` → Person 2 accepts it, and our inbox gets it signed with Person 1's key
5. Probes on the open risks: a second case with the same defect (a rehearsal), closing a stalled claim with `repair.rejected`, and a preview sent as an https deployment URL

Proposed patches for other people's code are in `patches/`. They are proposals only, never applied to their branches.

## What is real and what is emulated

| Piece | In this harness |
|---|---|
| Stores | Real Next builds. B1 = `origin/person-1`. P0 = fork branch `parity/LUMA-01/A1-seeded`. P1 = fork branch `parity/REHEARSAL-1/A1` (the real Factory fix). Both forks come from `cibarbia05/parity-luma-repairs` and are built with `NEXT_PUBLIC_STORE_REVISION`. `E2E_STORES=mock` swaps in Person 2's own mock store (`scripts/mock-store.ts`). |
| Person 2 | `origin/person-2` unchanged, `next start`, `PARITY_BOARD=memory`, real Chromium for Path A. |
| Path B (agent) | `E2E_AGENT=scripted` (the default) preloads `scripted-agent.mjs` with `NODE_OPTIONS=--import`. It sets `globalThis.AI_SDK_DEFAULT_PROVIDER`, the hook that `ai`'s model resolver reads before it falls back to the Gateway. The agent is scripted, not an LLM: it calls `quote_cart` once and reports the tool's `line_cents`, the same as `faithfulAgent()` in Person 2's `lib/e2e.test.ts`. To use a real model, set `E2E_AGENT=gateway` with `AI_GATEWAY_API_KEY` in your shell. |
| Person 3 | `remediation/` from `origin/person-3` under `next dev`, with the memory event store. Only the inbox and case log are exercised. Our workflow does start on `issue.opened`, but it stops at `claimStep`: the thread id came from Person 2's memory Board. The harness itself posts the `repair.claimed` / `preview.ready` events our workflow would send, so Factory, Vercel and Board are never called. |
| Person 1 transport | Person 1 has no live transport yet, so the harness sends `run.requested` and `decision.recorded` itself: to Person 2 with `x-parity-secret`, and to us with `x-parity-signature: sha256=HMAC(PARITY_KEY_P1, body)`. |
| Secrets | Each run generates new random throwaway values. They are never printed. No `.env` file is read, and real credentials are removed from the child processes' environment. |

## Setup (once)

```bash
TEAM=/some/scratch/dir            # anywhere outside the repo; or e2e/.team (gitignored)
git fetch origin
git worktree add --detach $TEAM/p1 origin/person-1
git worktree add --detach $TEAM/p2 origin/person-2
git worktree add --detach $TEAM/p3 origin/person-3
git clone --no-checkout https://github.com/cibarbia05/parity-luma-repairs $TEAM/fork
git -C $TEAM/fork fetch origin 'refs/heads/parity/*:refs/remotes/origin/parity/*'
git -C $TEAM/fork worktree add --detach ../store-p0 origin/parity/LUMA-01/A1-seeded
git -C $TEAM/fork worktree add --detach ../store-p1 origin/parity/REHEARSAL-1/A1
for d in p1 p2 p3/remediation store-p0 store-p1; do (cd $TEAM/$d && npm ci); done
# Person 2 pins playwright 1.66 (chromium-1259). Keep the download inside $TEAM:
(cd $TEAM/p2 && PLAYWRIGHT_BROWSERS_PATH=$TEAM/pw npx playwright install chromium)
```

The harness builds any store or Person 2 checkout that has no `.next/BUILD_ID`. After you move a worktree to a newer commit, delete its `.next` folder so the harness rebuilds it.

## Run

```bash
E2E_TEAM_DIR=$TEAM node e2e/run-local.mjs                  # real stores (the actual integration)
E2E_TEAM_DIR=$TEAM E2E_STORES=mock node e2e/run-local.mjs  # Person 2's mock store (protocol only)
```

| Env | Default | Meaning |
|---|---|---|
| `E2E_TEAM_DIR` | `e2e/.team` | Folder that holds the worktrees above |
| `E2E_B1_URL` | unset | Shop a deployed B1 (e.g. `https://parity-luma-repairs-53uji4yj8-abhijandyalas-projects.vercel.app`) instead of building one locally. It is also used as the https preview in the risk (b) probe. |
| `E2E_PREVIEW_HOST_SUFFIX` | `-abhijandyalas-projects.vercel.app` | Passed to Person 2 as `PARITY_PREVIEW_HOST_SUFFIX` |
| `E2E_STORES` | `real` | `real` or `mock` |
| `E2E_AGENT` | `scripted` | `scripted` or `gateway` |
| `E2E_SKIP_P3` | unset | `1` skips our remediation service |
| `E2E_RISKS` | on | `0` skips the risk probes |
| `E2E_KEEP` | unset | `1` leaves the services running afterwards |
| `PLAYWRIGHT_BROWSERS_PATH` | `$E2E_TEAM_DIR/pw` if it exists | Passed through to Person 2 |

Ports: Person 2 on 4100, our service on 4300, stores B1/P0/P1 on 4201/4202/4203.

Each run writes `e2e/logs/<time>-<stores>-<agent>/`: `results.md`, `results.json`, `transcript.log` and one log per service (gitignored). The exit code is 1 when any step reports `BREAK`.

Each step reports one of these results:

- `PASS`: the step works the way the team needs.
- `BREAK`: the step doesn't work.
- `INFO`: expected in this harness, not a bug.
- `SKIP`: the step was never reached.
