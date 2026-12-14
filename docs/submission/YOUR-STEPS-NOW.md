# Your steps now

## 1. Make a Driftwell-only environment (start first: it takes 5–15 min to build)
1. Factory → **Settings → Cloud Environments** → **New environment**. Name: `driftwell`.
2. **Add repository** → `cibarbia05/parity-sleep-store` (only this one). Setup script: `npm ci`.
3. Click **Save**, then wait for **Ready**.

## 2. Create the chained automation (while step 1 builds)
1. Factory → **Automations**. If `Agent-readiness check (Is Agentic)` is already listed, skip to step 3 below.
2. **New automation** → **Create with Droid**. Paste this line, then the whole file `docs\submission\automation-chain\agent-readiness-instructions.md` under it, and press **Enter**:

   > Create a chained automation (trigger "automation") named "Agent-readiness check (Is Agentic)". It runs when a run of my automation "Parity repair (Luma)" ends, with passUpstreamContext true. It runs on the Environment "parity-luma-b1" and is private. Use the instructions below exactly, word for word:

3. Approve **CreateAutomation**. Tell me "chain done".

## 3. Start the Workstream again (once `driftwell` is Ready)
1. Sidebar → **New Workstream** → **Or, start a Custom Workstream** → name `Driftwell case 2 (v2)` → **Private** → **Cloud** → `driftwell` → **Create workstream**.
2. Paste all of `docs\submission\workstream\workstream-brief-fast.md` and press **Enter**. Send me the URL.
3. If an agent shows **Waiting on you**: approve `git`, `npm` and `gh pr create`. Deny anything to `main` and any merge.

## 4. Usage (optional, one click)
**Settings → Limits → Models** → **Extra Usage**, so runs don't drop to Droid Core when your 5-hour usage runs out (it's at 77%).
