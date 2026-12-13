# Running Droid Control `/verify` against a Luma preview, headless

Status (2026-12-13, ~2:30 PM PT): **tested.** `/verify` runs non-interactively through
`droid exec` with no approval prompt at `--auto medium`. Two smoke runs on this machine:

| Run | Target | Input | Verdict | Time | Factory credits |
| --- | --- | --- | --- | --- | --- |
| 1 | https://example.com, browser claim (agent-browser) | prompt as an argument | **REFUTED** | 174 s, 23 turns | 50,621 |
| 2 | `POST https://httpbin.org/post` with the Luma JSON body | prompt file (`-f`) | **CONFIRMED** | 247 s, 12 turns | 20,795 |

Both used `-m claude-haiku-4-5-20251001`. Run 1's REFUTED is correct: example.com no longer has
an `<h1>`, and the claim said "main heading". This shows the verifier will refute a wrong claim
rather than go along with it. The full reports are in `factory-local/samples/verify-run1.md` and
`factory-local/samples/verify-run2.md`. The prompt file for run 2 is
`factory-local/samples/verify-run2-claim.md`.

## 0. One-time setup on this machine (done)

| Step | Command | Result |
| --- | --- | --- |
| Droid CLI | `droid update` (on Windows the update is staged and applied on the next launch) | `droid --version` = 1.33.0 |
| Marketplace | `droid plugin marketplace add https://github.com/Factory-AI/factory-plugins` | was already registered as `factory-plugins` |
| Plugin | `droid plugin install droid-control@factory-plugins --scope user` | `Successfully installed droid-control@factory-plugins (e63e519)` |
| Check | `droid plugin list --scope user` | `droid-control@factory-plugins  Enabled  user  e63e519a7361` |
| Browser driver | `npm install -g agent-browser`, then `agent-browser install` | agent-browser 0.45.0, Chrome 159.0.8154.59 in `C:\Users\chris\.agent-browser\browsers\` |
| Auth | `droid` then `/login`, or `$env:FACTORY_API_KEY` in the shell | signed in |

The video (Remotion, ffmpeg) and terminal (tuistory) prerequisites were skipped on purpose. To
verify a web URL, `/verify` only needs agent-browser.

## 1. What `/verify` produces (from the plugin's `commands/verify.md`)

- Argument: a claim, or `<PR-number> -- <claim>`.
- It loads the `droid-control` skill and picks a driver: agent-browser for pages, or a plain HTTP
  request for API claims (run 2 used Python urllib). It captures evidence and ends with this report:

```
## Verify: <claim>
**Environment:** ...
### Evidence
...
### Conclusion
**CONFIRMED** | **REFUTED** | **INCONCLUSIVE**
<one paragraph>
```

- A step it cannot observe (for example, the preview is unreachable) is marked `BLOCKED`, which
  forces **INCONCLUSIVE**.
- The verdict is a bold markdown token, not a JSON field. With `-o json`, the whole report is in the
  `.result` string. The model may write text before the `## Verify:` heading (run 2 did, and even
  wrote "✓ CONFIRMED" mid-text), so take the **last** `**CONFIRMED|REFUTED|INCONCLUSIVE**` match.
- When the slash command expands, `droid exec` prints `/verify is running` on stderr. If that line
  is missing, the plugin did not load.

## 2. Gotcha: quotes in PowerShell 5.1

Windows PowerShell 5.1 breaks double quotes inside an argument it passes to a program. For example,
`droid exec '/verify "a claim"'` failed with
`error: too many arguments for 'exec'. Expected 1 argument but got 17`. The Luma claims contain JSON,
so **always put the claim in a file and use `-f`**. The slash command still expands from a file
(run 2). Git Bash with single quotes would also work, but the file method works in both shells.

## 3. The Luma claims

The quote endpoint is `POST <preview>/api/sample-store/quote` with the body
`{"variant":"LUMA-100","quantity":1,"shopper":"new"|"returning","market":"US","currency":"USD"}`
(see `remediation/lib/integrations/store-probe.ts`). The response has `revision` and a `quote`
object with `base_cents`, `discount_cents`, `shipping_cents` and `line_cents`. Use the immutable
commit URL from `preview.ready.targets`, never a `-git-<branch>-` URL. The claims assume the preview
is public, with no Deployment Protection header.

## 4. Commands (PowerShell, tested pattern)

Run from a scratch folder, not the repo, so the Droid has nothing to edit. `--auto medium` was
enough for both the HTTP request and agent-browser. Neither run stopped to ask for permission.

```powershell
$preview = "https://<commit-url>.vercel.app"   # from preview.ready.targets, no trailing slash
$rev     = "P1"                                 # preview_revision
$out     = "C:\Users\chris\orca\Vercel-Hackathon\factory-local\runs"
New-Item -ItemType Directory -Force $out | Out-Null
Set-Location $out

# Claim A: a new shopper gets 20% off and free shipping
@'
/verify A POST to {{PREVIEW}}/api/sample-store/quote with header Content-Type: application/json and body {"variant":"LUMA-100","quantity":1,"shopper":"new","market":"US","currency":"USD"} returns JSON whose quote.discount_cents equals 20% of quote.base_cents rounded to the nearest cent, whose quote.shipping_cents equals 0, and whose revision equals {{REV}}. Test it with a single HTTP request (curl or equivalent) and report the raw response as evidence.
'@.Replace('{{PREVIEW}}', $preview).Replace('{{REV}}', $rev) | Out-File -Encoding ascii "$out\claim-A.md"

# Claim B: returning-shopper control, with no discount and 500 shipping
@'
/verify A POST to {{PREVIEW}}/api/sample-store/quote with header Content-Type: application/json and body {"variant":"LUMA-100","quantity":1,"shopper":"returning","market":"US","currency":"USD"} returns JSON whose quote.discount_cents equals 0, whose quote.shipping_cents equals 500, and whose revision equals {{REV}}. Test it with a single HTTP request (curl or equivalent) and report the raw response as evidence.
'@.Replace('{{PREVIEW}}', $preview).Replace('{{REV}}', $rev) | Out-File -Encoding ascii "$out\claim-B.md"

foreach ($c in 'A','B') {
  droid exec -m claude-haiku-4-5-20251001 --auto medium -o json --tag parity-verify `
    -f "$out\claim-$c.md" 2> "$out\verify-$c.stderr.txt" | Out-File -Encoding utf8 "$out\verify-$c.json"
  $r = Get-Content "$out\verify-$c.json" -Raw | ConvertFrom-Json
  $r.result | Out-File -Encoding utf8 "$out\verify-$c.md"          # full markdown report
  $m = [regex]::Matches($r.result, '\*\*(CONFIRMED|REFUTED|INCONCLUSIVE)\*\*')
  $verdict = if ($m.Count) { $m[$m.Count-1].Groups[1].Value } else { 'NO_VERDICT' }
  "$c verdict=$verdict session=$($r.session_id) credits=$($r.usage.factory_credits)"
}
```

Use `Out-File -Encoding ascii` for the claim files. PowerShell 5.1's `utf8` adds a byte-order mark,
which could put a stray character before `/verify` (not tested; ascii avoids the risk).

Expected results on B1 (the unfixed baseline): claim A is **REFUTED**, because the bug is that new
shoppers miss the promotion, and claim B is **CONFIRMED**. On a good repair preview, both are
**CONFIRMED**. Any **INCONCLUSIVE** result: read the BLOCKED steps in `verify-*.md`. Usually the
preview is unreachable or protected.

Optional browser claim (uses agent-browser; run 1 shows that path works). Put it in a file the same
way:

```
/verify On {{PREVIEW}}/sample-store, a new US shopper buying 1 x LUMA-100 sees a 20% discount and free shipping, and the page shows revision {{REV}}. Capture an annotated browser snapshot as evidence.
```

## 5. Cost and time

Haiku 4.5 took about 3 to 4 minutes per claim and 20k to 50k Factory credits. The browser path cost
more. A stronger model (the default `claude-opus-5-5`) will cost more and is probably not needed
for these yes/no API claims. For a live demo, run claims A and B in two shells at the same time
rather than one after the other.

## 6. Notes

- `droid exec` exits 0 whatever the verdict. The verdict is only in the report, so scripts must
  parse it (section 4).
- `--tag parity-verify` makes the sessions easy to find in Factory. The smoke sessions are
  `bff0ce98-a87f-4c05-a914-6f5b3f0199f7` (run 1) and `44621d72-5054-41fe-9cfd-17b6db03ff06` (run 2).
- `agent-browser` commands have no built-in permission rule
  (`droid rules check --command "agent-browser open https://example.com" --json` returns
  `"decision":"no-match"`), so `--auto medium` decides. It was enough in run 1.
