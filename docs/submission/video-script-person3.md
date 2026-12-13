# Video script: Person 3 beats

Planned cuts from PRD 03 page 12. Target length is 2:50, and the hard limit is 3:00. After the
final edit, write the actual times into the description's `<TIMESTAMP_...>` slots: a planned time is
not a proof timestamp.

Narration is in quotes. "Screen" is exactly what must be visible. Keep every amount readable at
normal speed (zoom the browser to 125% or more, and zoom the terminal font).

## Before recording (screen hygiene)

- Use a separate browser profile, **signed out** of GitHub and Vercel for every public page (PR,
  preview, trace page). Open Board, the Factory app and the Vercel dashboard in a different window
  that you only show cropped.
- Nothing on screen may show env values, Automation webhook URLs or secrets, API keys, `.env*`
  files, personal email addresses, or bookmarks bar contents. Hide the bookmarks bar. Close
  notification popups.
- In the Factory app, close Settings → Automations before recording. The webhook URL and secret
  appear there.
- Terminal: start a fresh shell with a plain prompt (no username or host). Use `clear` before each
  take. Don't run `env`, `vercel env pull` or `cat .env*`.
- Any clip that is not live gets the overlay `RECORDED · <HH:MM PT> · <revision>` (Person 1's badge
  rule).

## Beat A: 0:40–1:00, Board claim → Factory attempt → narrow diff (Person 2 + Person 3)

Person 2 owns 0:40–0:45 (the finding on Board). Person 3 takes over at 0:45.

| Time | Screen | Narration |
|---|---|---|
| 0:40–0:44 | Board, channel `parity`: task "LUMA-01: agent quote misses HOLIDAY-1 for new shoppers", with labels `case=LUMA-01` and `fp=...`. | (Person 2) "The checker opened one Board task for the mismatch." |
| 0:44–0:47 | Same task: the thread's first reply shows the claim, `claimed by parity-repair`, plus the `repair.claimed` block (attempt A1, source B1). | "Parity's repair service claims that exact task, so only one worker owns it." |
| 0:47–0:51 | Factory app: the Automation run started by the webhook. The session runs in Environment `parity-luma-b1`. Show the spec plan file heading. Crop out the sidebar and settings. | "That claim triggers a Factory Automation. A Droid starts in a clean copy of the store and writes its plan first." |
| 0:51–0:55 | Factory session timeline: one hook event showing an edit outside `agent-quote.ts` blocked, or the Stop-hook acceptance probe passing. Pick whichever the real run shows. Don't stage it. | "Hooks keep it to one file and make it check its own quote before it stops." |
| 0:55–1:00 | GitHub PR in the signed-out profile: Files changed, 1 file, `lib/store/agent-quote.ts`, with the `0` discount replaced by the eligibility and discount calls the cart already uses. Hold for 2 seconds on the diff. | "The result is a pull request: one function, the same rule the cart already uses. No tests, prices or policy touched." |

Fallback: if the live run is still in progress while recording, show it running in a small window
beside the finished earlier run, which carries the overlay `RECORDED · <HH:MM PT> · P1`.

## Beat B: 1:30–2:05, seeded P0 rejected by the control (Person 3 + Person 2)

The top-left overlay for the whole beat reads: `REPLAY of an earlier rejected attempt · P0 ·
seeded by team`.

| Time | Screen | Narration |
|---|---|---|
| 1:30–1:35 | Trace page or Person 1's feed, filtered to P0. Badge "Seeded candidate", `origin: seeded_by_team`. | "Now a replay of an earlier rejected attempt. We seeded this candidate ourselves to test the check. Factory didn't write it." |
| 1:35–1:41 | P0's diff: a one-line change that applies the 20% discount to every shopper. | "It discounts everyone, so on its own it looks like a fix." |
| 1:41–1:49 | Terminal: `curl` to the P0 **commit URL**, new shopper. Output shows `"revision":"P0"`, `"line_cents":3199`. | "A new shopper gets $31.99. That part is correct." |
| 1:49–1:57 | Terminal: the same `curl` with `"shopper":"returning"`. Output shows `"line_cents":3199`. Highlight it in red, next to the expected value of 3999. | "But a returning shopper should still pay $39.99, and here gets $31.99. That breaks the merchant's rule." |
| 1:57–2:02 | Board thread: Person 2's `retest.checked` reply for P0, status `fail`, reason `overbroad_promotion`. Below it, `preview.retired` for P0. | (Person 2) "The independent control fails it in the original thread, and the preview is retired." |
| 2:02–2:05 | Board thread: the P1 `review.requested` entry, which enables the review buttons for P1 only. | "Only the verified P1 goes to Sarah for review." |

The curl commands are the same as in `judge-runbook.md`, with the P0 commit URL in place of P1's.

## Proposed 15-second insert: Mission and Workstream

This is a team decision. The insert supports the Factory Primitives challenge, but it costs 15
seconds. Options:

- (a) **Recommended:** cut Beat B to 1:30–1:57 by dropping the 2:02–2:05 shot and shortening the
  diff shot. Insert at 1:57–2:12, and shift Person 1's segments by 7 seconds (ending at 2:57).
- (b) Replace part of Person 1's 2:35–2:50 closing. This loses "what happens when the next
  promotion changes", which the Workstream's scheduled re-check also answers, so the insert can say
  it.

Insert script (15 seconds):

| Time | Screen | Narration |
|---|---|---|
| +0–5 | Mission Control for the fictional Driftwell sleep-system store: 3 features (missing $200 discount, $49 shipping, missing gift). | "The same loop scales. A Factory Mission took a second fictional store with three defects and planned one fix per defect." |
| +5–10 | Validator report: assertions from `validation-contract.md`, each one `Tool: curl`, with pass or fail shown. | "Separate validators checked each defect against a written contract." |
| +10–15 | Workstream "Parity Repair Desk": Tasks board with LUMA-01 and the Driftwell items, plus the PRs tab. | "And Sarah's desk keeps every case, PR and check in one place." |

On-screen caption for the whole insert: "Fictional store. No defect observed or alleged on Orion's
site." If the Mission hasn't finished by recording time, show its live progress and caption it
`IN PROGRESS · <HH:MM PT>`. Don't show a finished state that doesn't exist.

## Timestamps to capture after the final cut

| Slot | Beat |
|---|---|
| `<TIMESTAMP_BOARD_CLAIM>` | Claim visible in the thread (about 0:44) |
| `<TIMESTAMP_FACTORY_RUN>` | Factory session from the Automation (about 0:47) |
| `<TIMESTAMP_FACTORY_DIFF>` | PR one-file diff (about 0:55) |
| `<TIMESTAMP_BOARD_RETEST>` | Person 2's P1 retest in the thread (inside 1:00–1:30) |
| `<TIMESTAMP_CONTROL_REJECTS_P0>` | Returning-shopper curl and the fail verdict (about 1:49) |
| `<TIMESTAMP_BOARD_DECISION>` | Sarah's decision in the thread (inside 2:05–2:35) |
| `<TIMESTAMP_MISSION_WORKSTREAM>` | The insert, if used |
