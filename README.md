# Parity — Vercel Hackathon

Product requirement docs live in [`docs/prd/`](docs/prd/). Each teammate has their own branch.

| Person   | Branch     | PRD                                                                               | Area                                                  |
| -------- | ---------- | --------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Person 1 | `person-1` | [Parity-01-Frontend.pdf](docs/prd/Parity-01-Frontend.pdf)                         | Frontend & merchant experience                        |
| Person 2 | `person-2` | [Parity-02-Shopper-Verification.pdf](docs/prd/Parity-02-Shopper-Verification.pdf) | Shopper simulation & verification (detection backend) |
| Person 3 | `person-3` | [Parity-03-Factory-Repairs.pdf](docs/prd/Parity-03-Factory-Repairs.pdf)           | Factory repairs & integrations (remediation backend)  |

## Getting started

```bash
git clone https://github.com/abhijandyala/Vercel-Hackathon.git
cd Vercel-Hackathon
git checkout person-1   # or person-2 / person-3
```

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
