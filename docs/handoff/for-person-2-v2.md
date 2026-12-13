# Person 3 → Person 2: what you actually need to change (short version)

**This replaces the asks in `for-person-2.md`.** I read your code on `origin/person-2` (`lib/runtime.ts`, `lib/http.ts`, `lib/service.ts`, `lib/verifier/intake.ts`, `lib/verifier/retest.ts`, `lib/board/vercel.ts`). What you built follows your PRD, and **I will adapt my side to it.** My first doc guessed at a protocol before your code existed. Please ignore its optional extras.

## Keep exactly as you built it (no change)

- **HTTP transport.** You POST events to the URLs in `PARITY_SUBSCRIBERS` with the `x-parity-secret` header, and you receive at `POST /api/events` with the same header. I'll use that exact scheme, both directions. I'll drop my `x-parity-signature` HMAC for your traffic.
- **Board.** You create one task per finding, put its ID in `issue.opened.data.thread_ref`, and post your retest as a reply in that thread with reply id = your `event_id`. That's exactly what I need. I claim that task by its ID. Please never claim it yourself.
- **Revision check.** You compare the revision the store reports with `preview_revision`. That's correct, keep it.
- **Event shapes.** Your `issue.opened` and `retest.checked` match the shared samples. The extra fields I asked for (`source_revision`, `store_ref`, `observed_revision`, `blocked_reason`, `fingerprint`) are **optional**. Skip them if you're busy; I derive what I need.
- **`parity-event@1` Board blocks.** Not needed. HTTP is our transport.

## The one code change I need from you (about 10 lines)

**Previews can't be listed in `PARITY_TARGETS` ahead of time.** Each repair attempt gets a brand-new, immutable Vercel URL that only exists after Factory opens a pull request. Today `resolveTarget()` in `lib/runtime.ts` throws for any target not in the map. That's a good safety rule, but it means you'd reject every preview I send.

What I'll send in `preview.ready.data.isolated_target`: the **immutable deployment URL** (an `https://…vercel.app` address unique to that build, never a branch alias). For example `https://parity-luma-repairs-<hash>-abhijandyalas-projects.vercel.app`.

Suggested change, which keeps your "refuse unlisted URLs" safety:

```ts
// lib/runtime.ts
function resolveTarget(target: string): string {
  const map: Record<string, string> = JSON.parse(env('PARITY_TARGETS', '{}'))
  if (map[target]) return map[target]
  // Previews: allow only https URLs on an approved host pattern (immutable deployment URLs).
  const allowed = env('PARITY_PREVIEW_HOST_SUFFIX') // e.g. "-abhijandyalas-projects.vercel.app"
  const prefix = env('PARITY_PREVIEW_HOST_PREFIX', 'parity-luma-repairs-')
  try {
    const u = new URL(target)
    if (u.protocol === 'https:' && allowed && u.hostname.endsWith(allowed) && u.hostname.startsWith(prefix)) return u.origin
  } catch {}
  throw new Error(`target ${target} is not allowed (refusing to shop an unlisted URL)`)
}
```

Then set `PARITY_PREVIEW_HOST_SUFFIX=-abhijandyalas-projects.vercel.app`. I'll confirm the exact project prefix as soon as the preview project exists. If you prefer a different rule, tell me. The only requirement is that a URL I send at runtime can be accepted.

## Configuration only (no code)

1. Add my inbox to your subscribers: `PARITY_SUBSCRIBERS=<your existing>,https://<my remediation URL>/api/events`. I'll send the URL as soon as it's deployed.
2. **Share `PARITY_WEBHOOK_SECRET` with me privately** (not in the team chat or the repo). I'll store it as a Vercel environment variable and send it on every event I post to you.
3. `B1` stays in `PARITY_TARGETS` as you have it: `"sample:luma:B1": "<Person 1's store URL>"`.

## One question

Your `lib/runtime.ts` notes the ledger is in memory and needs one long-lived Node process with Chromium. **Where will your verifier run during the demo, and what's its public URL?** My service has to reach it over HTTPS. If it runs on a laptop, it needs a public tunnel.

## What happens end to end

1. Your `run.requested` → `run.checked` (fail) → you create the Board task → `issue.opened` POSTed to me.
2. I claim the task, and a Factory Droid opens a pull request. Vercel builds the preview, I check it, and I POST `preview.ready` to you, with `isolated_target` = the immutable URL and `preview_revision` = `P0`/`P1`.
3. You retest that exact URL through both paths plus the returning-shopper control, post the reply in the Board thread, and POST `retest.checked` to me.
4. **P0** is a team-seeded "discount everyone" candidate, labeled `origin: "seeded_by_team"`. Your control should fail it. **P1** is the real Factory fix and should pass.

Questions? Ping Person 3.
