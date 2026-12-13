# Case 2: start the Driftwell Workstream (click steps)

## Quick version (the full steps are below)

1. Go to https://app.factory.ai → **Settings → Session Defaults** → set Autonomy to **Auto High**.
2. **Settings → Environments** → click `parity-luma-b1` → **Edit**.
3. **Add repository** → pick `cibarbia05/parity-sleep-store` → **Done**. In that repo's setup script, type `npm ci`.
4. Click **Save**, then wait until the status says **Ready** (5 to 15 minutes).
5. In the sidebar, click **New Workstream** → **Or, start a Custom Workstream**. Name it `Driftwell case 2`.
6. If asked, choose **Private**. Under **Where should it run?**, choose **Cloud** → `parity-luma-b1` → **Create workstream**.
7. Copy everything in `docs/submission/workstream/workstream-brief.md`, paste it into the chat, and press Enter.
8. Copy the page URL from the address bar and send it to us.
9. If an agent shows **Waiting on you**: approve git push, PR or npm commands. Deny pushes to `main`, merges, and edits to any other file.
10. When it's done: the **PRs** tab has 4 draft PRs. Send us their links and `case2-result.json` from the **Files** tab. Never click **Merge**.

About 10 minutes of clicking, plus 5 to 15 minutes for the environment to rebuild. Button names come from Factory's docs (docs.factory.com/workstreams and /environments, checked 2026-12-13). Where a docs name might not match your screen exactly, the step says so.

The repo is ready. On GitHub, the baseline tag `S2` and `main` are the same commit, `af0201e` (checked 2026-12-13). Each agent checks this again itself and stops if it no longer holds. Agents and PRs still say "S1" in places, such as `ws/S1-promo` or revision "S1". That is expected: it's the store's revision name.

## A. Before you start (one time, about 2 minutes)

1. Open https://app.factory.ai and sign in.
2. **Autonomy.** Open **Settings → Session Defaults** and set the Autonomy selector to **Auto High**. If you can't find that page, the same selector sits next to the chat box in a new session. Workstream agents start at your default autonomy and keep it. Below High they stop and ask you to approve every push and every `gh pr create`, and the run stalls while nobody is watching. (Factory's docs say orchestration needs High.)
3. **Workstream Defaults.** Open **Settings → Workstream Defaults**. Check that **Remote delegation** is **On** (the default). It gives each agent its own fresh cloud computer. Leave **Default machine** at **None**, or set it to `parity-luma-b1`. Don't point it at another computer.

## B. Add the store repo to the environment (about 3 clicks, then wait)

4. Open **Settings → Environments**. Click the `parity-luma-b1` card or name.
5. Click **Edit**.
6. Under the repositories (build step "Clone repositories"), click **Add repository**. Search for `parity-sleep-store`, select `cibarbia05/parity-sleep-store`, and click **Done**.
   - If `parity-sleep-store` doesn't appear in the search, the Factory GitHub App can't see it yet. On GitHub, go to **Settings → Applications → Installed GitHub Apps → Factory → Configure**. Under **Repository access**, add `parity-sleep-store` and save, then come back and search again.
7. Expand the new `parity-sleep-store` repository row's setup script and type exactly:
   ```
   npm ci
   ```
   Leave the `parity-luma-repairs` script as it is.
8. Click **Save**. Saving starts a replacement build. The status shows **Updating**, and case 1 keeps using the previous build meanwhile.
9. Wait for the status to return to **Ready**. If it shows **Update failed**, open the build output (**Show log**), copy the last lines, and send them to us. Don't create the workstream yet.
    - If the environment already shows **Ready** but the lead changed the repo after the build started, click **Rebuild** and wait for **Ready** again. Each agent also runs `git fetch`, so a slightly old snapshot is fine.

## C. Create the Workstream (about 6 clicks)

10. In the left sidebar, click **New Workstream** (the **+** next to **Workstreams**).
11. Under **Start your workstream as**, click **Or, start a Custom Workstream**.
12. Under **What should we call it?**, type: `Driftwell case 2: agent quote parity (S1)`
13. If you're asked **Who's this workstream for?**, choose **Private**.
14. Under **Where should it run?**, choose **Cloud**, then pick the environment `parity-luma-b1`. Don't pick **Local**: Local would put all the agents in one folder on this laptop, where another agent is also working.
15. Optional: the setup screen lists the machines agents may use. It should say agents get fresh computers from `parity-luma-b1`. If it says every agent has to stay on the orchestrator's machine, that still works (the brief handles it), but tell us.
16. Click **Create workstream**. Wait until the orchestrator chat is ready. This takes a minute or two while the cloud computer starts.

## D. Send the brief (1 paste)

17. Open `docs/submission/workstream/workstream-brief.md` in this repo, select **all** of it, and copy it.
18. Paste it into the orchestrator chat as the first message and press Enter. The orchestrator doesn't start until you send this.
19. Copy the browser address bar URL now (the workstream's URL) and send it to us.

## E. While it runs (check every 10 to 15 minutes, no action needed otherwise)

20. Open the **Agents** tab in the right pane. You should see 3 agents under **Working** (promo, ship, gift), and later a 4th (parity).
21. If an agent shows under **Waiting on you**, click it and read the question:
    - If it asks to approve a command like `git push`, `gh pr create`, `npm ci` or `npm run dev`, approve it.
    - If it asks to push to `main`, force-push, merge, or edit any file other than `discount.ts`, `shipping.ts` or `gifts.ts`, deny it and tell us.
22. The **Tasks** tab shows F1 to F4 with status. **In review** means a PR is ready to look at.

## F. Find the PRs and the evidence (when the orchestrator posts its final report)

23. Open the **PRs** tab in the right pane. Under **Draft** there should be 4 pull requests:
    - `fix(agent-quote): apply WINTER-200 discount` (branch `ws/S1-promo`)
    - `fix(agent-quote): free standard shipping under WINTER-200` (branch `ws/S1-ship`)
    - `fix(agent-quote): include WINTER-200 bundled gift` (branch `ws/S1-gift`)
    - `fix(agent-quote): match WINTER-200 on the agent quote path` (branch `ws/S1-parity`)
24. For each row, open the row's menu and choose the option that copies its link (the docs say a row lets you "open it on GitHub, or copy its link"). Paste the 4 links to us.
25. Click a row to open the PR in a tab. **Conversation** shows the description with the validation evidence (each check id, the command, the output, and PASS or FAIL). **Files changed** should show exactly one file per fix PR.
26. About the **Validation** view in the PR tab: it shows reports from Factory's Automated QA, which isn't set up for this repo. It will most likely be empty and offer **Set up QA**. Don't click that. Our evidence is in the PR description and in the **Files** tab.
27. Open the **Files** tab and open `case2-result.md` and `case2-result.json`. Open `case2-result.json` and use the option that copies its contents.
28. Don't click **Merge**, **Ready for review**, or **Auto-merge** on any PR.

## G. What to send back to us (copy and paste)

- The workstream URL (step 19).
- The 4 PR links (step 24).
- The contents of `case2-result.json` (step 27). If it's missing, copy the orchestrator's final chat message instead.
- The usage line: open the **Settings** tab in the workstream's right pane and copy the **Usage** numbers (agents, sessions, credits if shown).
- Anything that was denied, failed, or looked odd.

## If something goes wrong

- **"Workstreams restricted"** or no **Workstreams** in the sidebar: the account doesn't have Workstream access. Stop and tell us.
- `parity-luma-b1` isn't offered under **Cloud**: its build isn't **Ready** yet. Wait, or check its status in step 9.
- An agent reports "tag S2 missing" or "S2 is not origin/main": someone pushed to `main` after S2 was made. Tell us. Once we confirm, message the orchestrator: "S2 is fixed now; restart the stopped agents from the beginning of their task."
- Usage banner at 90%: in the workstream's **Settings** tab, click **Edit** next to **Models** and pick a lower reasoning effort for agents.
