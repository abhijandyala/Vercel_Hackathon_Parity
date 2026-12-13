# Person 3: what's left for me (Christian) to do

Last updated about 2:55 PM PT. Submit by 5:45 PM PT. Everything not listed here, Claude and its agents are handling.

## Do now

### 1. Tell Person 2 to stop their local verifier (1 message)
> "Person 3 is hosting your verifier from your latest `person-2` code. Once they confirm it's up, please stop your local copy so only one runs. Otherwise we get duplicate Board tasks. Keep pushing fixes to `person-2`; they'll redeploy it."

Wait for Claude to confirm the hosted copy is up before they stop theirs.

### 2. Send Person 1 their live-connection instructions and signing key
Their app only replays sample events today. Nothing live starts a run or records Sarah's decision.

Paste them this:
> Your app needs two live calls:
> 1. **Run comparison** → POST your `run.requested` to Person 2's verifier at `<VERIFIER_URL>/api/events` with header `x-parity-secret: <secret>`, AND to `https://parity-remediation.vercel.app/api/events` with header `x-parity-signature: sha256=<HMAC-SHA256 of the raw body, using your key>`.
> 2. **Approve / Reject / Request changes** → POST `decision.recorded` to `https://parity-remediation.vercel.app/api/events`, same signature header. Include `thread_ref`, `retest_run_id` and `reason`.
> 3. **Live history** → GET `https://parity-remediation.vercel.app/api/cases/LUMA-01/events`, which returns `{events:[...]}`.
>
> Your `lib/feed/outbound.ts` builders already make the right events; they just need sending.
> Use a timeout of at least 60 s for the call to Person 2: their verifier shops both paths before it answers, and that takes 14–52 s. Treat a timeout as "pending", not "failed".

Then copy their signing key to your clipboard by typing this in the Claude chat:
`! clip < "C:/Users/chris/AppData/Local/Temp/claude/s/729780594204/scratchpad/auto/secrets/PARITY_KEY_P1.txt"`
and paste it into a **private DM** to Person 1, never the team chat. Claude will give you `<VERIFIER_URL>` and the verifier's secret the same way once the hosted verifier is up.

### 3. Start the Driftwell Workstream (case 2, about 10 minutes of clicks, then it runs alone for 20–40 minutes)
Full steps are in `docs/submission/workstream/click-steps.md`. The short version:
1. app.factory.ai → **Settings → Session Defaults** → Autonomy **Auto High**.
2. **Settings → Workstream Defaults** → **Remote delegation On**.
3. **Settings → Environments → `parity-luma-b1` → Edit** → **Add repository** `cibarbia05/parity-sleep-store` → its setup script `npm ci` → **Save** → wait for **Ready**.
4. Sidebar **New Workstream (+)** → **Or, start a Custom Workstream** → name `Driftwell case 2: agent quote parity (S1)` → **Private** → **Cloud** / `parity-luma-b1` → **Create workstream**.
5. Copy the brief by typing in the Claude chat: `! clip < "C:/Users/chris/orca/Vercel-Hackathon/docs/submission/workstream/workstream-brief.md"`. Paste it as the first message and send.
6. If it asks for approval: **approve** git push, PR creation and npm commands. **Deny** pushes to `main`, any merge, and edits to other files.
7. Send Claude the Workstream URL now, and later the 4 PR links. **Never click Merge.**

## Later (around 4:15–5:35 PM)

### 4. Watch one full live run with Claude
Once the hosted verifier and Person 1's live calls are in, Claude runs the real LUMA-01 loop: Board task → claim → Factory cloud repair → PR → preview → independent retest → Sarah's decision. Have the team watch it once.

### 5. Record your video beats (with your teammates)
Script: `docs/submission/video-script-person3.md`. Your beats:
- **0:40–1:00:** the Board task gets claimed, then the Factory run, then the one-file diff (PR).
- **1:30–2:05:** the seeded "discount everyone" P0 gets rejected by the returning-shopper control (say it's a replay of an earlier rejected attempt).
- Optional, about 15 s: the Driftwell Workstream's 4 PRs.

No secrets on screen. Use signed-out browser tabs for the links.

### 6. Submission
- Your part of the description: `docs/submission/person3-description.md`. Claude fills in the real links and timestamps.
- One teammate submits. Include both challenge names, "Best use of Vercel Board" and "Best use of Factory Primitives", each with a video timestamp.
- Run the checklist in `docs/submission/checklist.md`.

## After the event (optional cleanup)
- Delete the Vercel token `parity-remediation` and the Factory API key, and rotate the Factory webhook secret. Old values are in local Droid logs on this laptop.
- Turn off 2FA reminders, or set up 2FA on Vercel as it suggests.

## Done already (no action)
- Vercel Member role and team; the fork imported to Vercel with production branch `b1`; preview login off.
- Factory: GitHub connected, Environment `parity-luma-b1`, Extra Usage on, `FACTORY_API_KEY` on the fork.
- `VERCEL_API_TOKEN` on the remediation project.
- Person 2 got the preview host rules, the webhook secret and the inbox URL.
