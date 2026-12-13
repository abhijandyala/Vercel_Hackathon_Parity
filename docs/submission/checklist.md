# Person 3 pre-submit checklist

Deadline: submissions close at **5:45 PM PT**. Aim to submit by 5:35 and save the confirmation.

Source: the official rules page, https://community.vercel.com/hackathons/sleigh-the-backlog/rules,
read by the team lead on 2026-12-13. The rules require:
- one project per team, with 1–4 people on the roster;
- a project name, a concise description and a deployed link;
- a working deployment and try-it instructions;
- an explanation of what Factory and what Vercel each did;
- what you built today, and how you checked the result;
- up to 5 links;
- a video that is Public or Unlisted on YouTube, at most 3:00, and included in the project links;
- the video and the deployment both tested signed out;
- for each challenge, the challenge name and a video timestamp.

Judging is usefulness, creativity and impact, equally weighted. The page says nothing about
pre-existing work or licensing.
Outside tester at 4:30. Start the video upload by 5:00. Tick each box with evidence: a command and
its output, or a screenshot.

## 1. Secrets (by 4:30, again after the last commit)

The scans print **file names and line numbers only**. Never print matched values. If a scan finds a
hit, open the file yourself, rotate the key if it was ever pushed, and tell the team lead.

- [ ] `git -C C:/Users/chris/orca/Vercel-Hackathon status --short` shows no `.env*` (other than
      `.env.example`), `.vercel/` or credential files staged or untracked-and-about-to-be-added.
- [ ] Same check in `C:/Users/chris/orca/parity-luma-repairs`.
- [ ] Pattern scan over tracked files and the PR diffs, with file names only. At 13:50 PT both
      repos returned no hits. The `fk-` prefix for Factory keys is a guess (unverified): add the
      real prefix if it differs.
      ```bash
      PAT='(sk-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{30,}|github_pat_|fk-[A-Za-z0-9]{20,}|vercel_blob_rw_|BEGIN [A-Z ]*PRIVATE KEY|xox[abp]-|AKIA[0-9A-Z]{16}|(SECRET|TOKEN|KEY)=[^$<{ ]{8,})'
      git -C C:/Users/chris/orca/Vercel-Hackathon grep -nIlE "$PAT" -- . ':!**/package-lock.json'
      git -C C:/Users/chris/orca/parity-luma-repairs grep -nIlE "$PAT" -- . ':!**/package-lock.json'
      gh pr diff <PR_NUMBER> -R cibarbia05/parity-luma-repairs | grep -cE "$PAT"   # expect 0
      ```
- [ ] Board thread: `vercel board read <TASK_ID> --json | grep -cE "$PAT"` gives 0.
- [ ] Stored transcripts and artifacts (Blob, `/api/artifacts/...`), and the public trace page: the
      same count gives 0 on the fetched JSON.
- [ ] The Factory session, PR body and `@droid review` comments contain no webhook URL, secret or
      email address. Read them by eye.
- [ ] The video, frame by frame at each tab switch, shows no env values, Automation dialog, API key
      page, personal email or bookmarks bar.

## 2. Signed-out tests (by 4:30, with the outside tester)

Use a fresh profile: `playwright-cli` with a new context, or an incognito window, never logged in
to GitHub or Vercel.

- [ ] `<TRACE_URL>` loads and shows the full event sequence (runbook Part 1, step 1).
- [ ] `<PR_URL>` loads. It shows 1 file changed (`lib/store/agent-quote.ts`), is open and not
      merged, and the review comments are visible.
- [ ] `<P1_URL>/sample-store` loads with no Vercel login wall (Vercel Authentication is off on
      `parity-luma-repairs`).
- [ ] curl against P1: new gives `revision` P1, 3199, shipping 0. Returning gives P1, 3999,
      shipping 500.
- [ ] curl against B1: new gives `revision` B1, 3999 (unchanged).
- [ ] `git ls-remote https://github.com/cibarbia05/parity-luma-repairs refs/heads/b1` shows
      `7c316e6fed5a1f3ca0546b1077097a10cf166033`.
- [ ] `<P0_URL>` is still reachable, or the description says it has expired.
- [ ] Production deployment ID before and after the runs is identical:
      `<DEPLOYMENT_ID_BEFORE>` = `<DEPLOYMENT_ID_AFTER>`.
- [ ] The outside tester followed `judge-runbook.md` Part 1 without help. Note every step they
      asked about, and fix the wording.

## 3. Links (by 5:00)

The rules allow up to 5 links, and the YouTube video must be one of them. Proposed order: deployment (frontend), YouTube video, trace page,
P1 PR, repo (optional).

- [ ] Every link in the description opens signed out, and none is a `-git-<branch>-` alias.
- [ ] Preview `expires_at` is after judging ends (8:00 PM PT), or a longer-lived re-preview is
      linked.
- [ ] The deployment and evidence stay accessible through 8:00 PM PT.

## 4. Video and timestamps (from 5:00)

- [ ] The video is at most 3:00 and is Public or Unlisted on YouTube. It plays signed out.
- [ ] Each `<TIMESTAMP_...>` slot in `person3-description.md` is replaced with the **actual** time
      from the final upload, and spot-checked by clicking `?t=` links.
- [ ] Both exact challenge titles appear in the description: **Best use of Vercel Board** and
      **Best use of Factory Primitives**, each with timestamps and "what it proves".
- [ ] Every non-live clip carries the overlay `RECORDED · <time> · <revision>`. P0 carries the
      overlays "seeded by team" and "replay of an earlier rejected attempt".
- [ ] The Driftwell insert (if used) carries the caption "Fictional store. No defect observed or
      alleged on Orion's site."

## 5. Description accuracy

- [ ] Every `[CONFIRM]` claim in `person3-description.md` has a working evidence link, or has been
      removed or moved to Limitations.
- [ ] The counts (planned, passed, failed, blocked, independently verified) are filled from the
      trace page, not estimated.
- [ ] Limitations still say: sample store only, P0 seeded and labeled, impact not measured, worker
      checks self-reported.
- [ ] No hype words, and no claim of revenue, conversion or customer impact.

## 6. Handoff to the submitter (by 5:30)

- [ ] Send the team lead the final `person3-description.md` text and the five links.
- [ ] Confirm the roster (all members joined the Community hackathon) with the submitter.
- [ ] After the submission is in, save the confirmation screenshot.
