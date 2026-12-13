# Parity — Vercel Hackathon

Product requirement docs live in [`docs/prd/`](docs/prd/). Each teammate has their own branch.

| Person | Branch | PRD | Area |
|---|---|---|---|
| Person 1 | `person-1` | [Parity-01-Frontend.pdf](docs/prd/Parity-01-Frontend.pdf) | Frontend & merchant experience |
| Person 2 | `person-2` | [Parity-02-Shopper-Verification.pdf](docs/prd/Parity-02-Shopper-Verification.pdf) | Shopper simulation & verification (detection backend) |
| Person 3 | `person-3` | [Parity-03-Factory-Repairs.pdf](docs/prd/Parity-03-Factory-Repairs.pdf) | Factory repairs & integrations (remediation backend) |

## Getting started

```bash
git clone https://github.com/abhijandyala/Vercel-Hackathon.git
cd Vercel-Hackathon
git checkout person-1   # or person-2 / person-3
```

## Person 2: verifier service

The verifier shops the store two ways: a real browser (Playwright, Path A) and Claude via AI Gateway with one allowlisted quote tool (Path B). It scores both against the approved rule with deterministic checks, opens one Vercel Board task per reproducible failure, and independently retests Person 3's previews.

- **Webhook:** `POST /api/events` with header `x-parity-secret`. Send it `run.requested`, `repair.claimed`, `preview.ready` and `decision.recorded`.
- **History:** `GET /api/events?case_id=LUMA-01` returns the events plus the current preview and verdict.
- **Storefront contract for Person 1:** [docs/contracts/storefront.md](docs/contracts/storefront.md).

The service keeps its event ledger in memory and launches Chromium, so run it as one long-lived Node process (`next start`), not as serverless functions.

| Env var | Meaning |
|---|---|
| `PARITY_WEBHOOK_SECRET` | Shared secret for `x-parity-secret` |
| `AI_GATEWAY_API_KEY` | Needed for Path B (the agent) |
| `PARITY_AGENT_MODEL` | Default `anthropic/claude-sonnet-5.5` |
| `PARITY_TARGETS` | JSON map from target ref to URL, e.g. `{"sample:luma:B1":"https://…","sample:preview:P1":"https://…"}`. Unlisted targets are refused. |
| `PARITY_PREVIEW_HOST_SUFFIX` / `PARITY_PREVIEW_HOST_PREFIX` | Which runtime preview URLs from Person 3 may be shopped. Example: `-abhijandyalas-projects.vercel.app` and `parity-luma-repairs-`. Branch aliases (`-git-`) are always refused |
| `PARITY_SUBSCRIBERS` | Comma-separated webhook URLs that receive `run.checked`, `issue.opened` and `retest.checked` |
| `PARITY_BOARD` | `vercel` (default; needs `vercel link`) or `memory` |
| `PARITY_BOARD_CHANNEL` | Default `parity` |

Run it locally against the mock store:

```bash
npx playwright install chromium
node scripts/mock-store.ts B1 4101 & node scripts/mock-store.ts P0 4102 & node scripts/mock-store.ts P1 4103 &
npm run build && npx next start -p 3100   # with .env.local set as above
curl -X POST localhost:3100/api/events -H "x-parity-secret: $SECRET" -H "content-type: application/json" \
  --data "$(node -e 'console.log(JSON.stringify(require("./fixtures/luma-01.events.json")[0]))')"
```

**Board when running locally:** `vercel link` puts a project token (`VERCEL_OIDC_TOKEN`) in `.env.local`. The team's board grants projects access only in preview and production, so a local server using that token is refused. Start the server with the token blanked so it posts as your `vercel login`: `VERCEL_OIDC_TOKEN= npx next start -p 3100`. Deployed previews and production need no change.

`npm test` runs the regression suite. It includes a real-Chromium end-to-end run of B1 → one task → P0 rejected → P1 accepted.
