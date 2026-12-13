# Remediation service: module contract (shared by all builders)

Next.js 16.5.1 app in `remediation/` (branch `person-3`, repo `abhijandyala/xxhhxx`). TypeScript strict, zod 4, vitest (node env). `@/*` → `remediation/*`.
Read `node_modules/next/dist/docs/` for Next 16 APIs before writing route code. Use Context7 for every library API (workflow, @vercel/board, @vercel/blob, @vercel/sdk).

## Ownership (one owner per path; never edit another owner's files)
| Path | Owner |
|---|---|
| `lib/domain/**` (+ tests) | core |
| `lib/integrations/**` (+ tests) | clients |
| `workflows/**`, `app/api/**` | pipeline |
| `app/page.tsx`, `app/case/**`, `app/components/**` | ui |
| `board/schemas/**`, `scripts/**` | clients |
| `package.json` deps | ask the lead (Person 3 main session); don't add deps yourself |

## Domain (core) — `lib/domain/`
- `contract.ts`: copy of Person 1's schemas (`origin/person-1:lib/contract/schemas.ts` + `parse.ts`), plus v1.1 additions and Person 3's new kinds:
  `repair.rejected | repair.escalated | repair.released | preview.retired | review.requested | decision.validated | connection.updated` (owner 3).
  Exports `parseEvent(raw): {ok:true, event} | {ok:false, reason, detail?}`, `KIND_OWNER`, types `ParityEvent`, `EventOf<K>`.
- `ids.ts`: `p3EventId(caseId, attempt, kind)` → `p3:{case}:{attempt}:{kind}` (deterministic), `nowUtc()`.
- `state.ts` / `reducer.ts`: `type CaseState`; `initialState(caseId)`; `reduce(state, event): { state: CaseState; effects: Effect[]; outcome: 'applied'|'duplicate'|'quarantined'|'rejected'; reason?: string }`.
  `Effect = {type:'claim_task', threadRef} | {type:'start_attempt', attempt, reason, parentAttempt?} | {type:'emit', event} | {type:'board_post', threadRef, event} | {type:'retire_preview', previewRevision, reason}`.
- `scope-gate.ts`: `gatePatch(input: {files: {path:string; status:'added'|'modified'|'removed'|'renamed'; patch:string}[]; expectedCents: number[]; allowlist: string[]}): {status:'pass'|'reject'|'no_patch'; violations:{code:string; path?:string; line?:string; message:string}[]}`.
- `decision.ts`: `validateDecision(state, decisionEvent, now): {outcome:'accepted'|'rejected'; reason_code?: string}`.
- `brief.ts`: `renderBrief(input: BriefInput): string` (Factory task brief, evidence fenced as data).
- `evidence.ts`: `isEvidenceComplete(retestData): boolean`.

## Integrations (clients) — `lib/integrations/`
- `board.ts`: `claimTask(taskId, runKey)`, `renewClaim(taskId, runKey)`, `replyEvent(taskId, event, extraBlocks?, attachments?)` (reply id = event_id), `readThread(taskId)`, `completeTask(taskId, runKey, result)`. Profile `parity-repair`. Token = HMAC-SHA256(`CLAIM_SECRET`, runKey) base64url.
- `github.ts`: `findPrForBranch(branch)`, `getPrFiles(prNumber)`, `prBody(prNumber)` (public fork `cibarbia05/parity-luma-repairs`, `GITHUB_TOKEN` optional).
- `vercel.ts`: `setBranchEnv(branch, key, value)`, `findDeploymentForSha(sha)`, `waitReady(deploymentId)`, `productionDeploymentId()`.
- `factory.ts`: `triggerRepair(brief, meta)` → POST Factory webhook automation (`FACTORY_AUTOMATION_URL`, `FACTORY_AUTOMATION_SECRET`, nonce in body).
- `store-probe.ts`: `probeQuote(baseUrl, shopper)`, `probeRevision(baseUrl)` against Person 1's store API.
- `blob.ts`: `putArtifact(path, body)` private, write-once.
- `signing.ts`: `verifySignature(rawBody, header, writer)` (per-writer keys `PARITY_KEY_P1`, `PARITY_KEY_P2`), `sign(rawBody)` (`PARITY_KEY_P3`).

## Pipeline — `workflows/repair.ts`, `app/api/**`
- `POST /api/events` (signed inbox), `GET /api/cases/[caseId]/events`, `POST /api/board` (Board watcher via `team.fetch`), `GET /api/artifacts/[...ref]`.
- Workflow `repairCase(issueEvent)`: claim → attempt loop → trigger Factory → poll PR → gate → wait preview → preflight → emit `preview.ready` + Board reply → hook `retest:{case}:{attempt}` → hook `decision:{case}`.

## Env var names (values set by the user; never commit values)
`CLAIM_SECRET, PARITY_KEY_P1, PARITY_KEY_P2, PARITY_KEY_P3, FACTORY_AUTOMATION_URL, FACTORY_AUTOMATION_SECRET, GITHUB_TOKEN, VERCEL_API_TOKEN, VERCEL_TEAM_ID, STORE_PROJECT_ID, BLOB_READ_WRITE_TOKEN, BOARD_NAME`
