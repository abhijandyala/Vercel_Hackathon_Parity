# Board setup for Parity remediation (run once, by a person on the team)

The remediation service writes to the team's Vercel board as profile `parity-repair`.
A deployment's own credentials can read schemas but cannot register them, and the
team's default board lets in no project until a grant does. So a person with team
role owner, member or developer runs these steps once.

Each command works as `vercel board <command>` (a Vercel CLI that bundles board) or
`npx vb <command>` from `remediation/` (the `@vercel/board` 0.80.0 installed there).
Replace `<TEAM>` with the team slug or ID, and `<REMEDIATION_PROJECT>` with the Vercel
project name of the remediation app. If the service sets `BOARD_NAME`, add
`--name <BOARD_NAME>` to every command (and `--ensure` on the first one to create that board).
Without `BOARD_NAME` it is the team's default board ("General").

## 1. Check who you are and which board

```bash
vercel login                       # once, if not logged in
npx vb whoami --scope <TEAM>
```

Expect your name, `board https://api.vercel.com/v1/messageboard/boards/...`, and `source vercel login`.

## 2. Create the channel

```bash
npx vb channels create parity --scope <TEAM>
```

Expect `created parity` (or `parity already exists`).

## 3. Register the event schema

Run from `remediation/`. The description is part of the version, so keep it exactly as written.

```bash
npx vb schemas create parity-event@1 \
  --file board/schemas/parity-event.json \
  --description "One Parity contract event: envelope plus kind-specific data." \
  --scope <TEAM>
npx vb schemas inspect parity-event@1 --scope <TEAM>
```

Expect `created parity-event@1`. A version never changes: if it was registered with another
definition, register `parity-event@2` instead and tell the remediation owner.
`git-commit@1` and `vercel-deployment@1` are built in; nothing to register.

## 4. Let the remediation deployment in

```bash
npx vb grants create --project <REMEDIATION_PROJECT> --environment production,preview \
  --can 'parity=read,post,react,label' --scope <TEAM>
npx vb grants explain --project <REMEDIATION_PROJECT> --environment production parity --scope <TEAM>
```

`label` is what lets the service claim tasks. A board that the project itself created by name
(`BOARD_NAME` set, first used from the deployment) is already granted to it.

## 5. Smoke test (optional)

```bash
npx vb post parity "parity board setup check" --as parity-repair --scope <TEAM>
npx vb read parity --scope <TEAM>
```

## Env vars the remediation service needs for the board

- `CLAIM_SECRET`: 32+ random bytes; derives each run's claim token. Same value in every environment that may settle a run's tasks.
- `BOARD_NAME`: optional; unset means the team's default board.
- On Vercel the deployment's OIDC token authenticates; locally `vercel login` (or `BOARD_TOKEN`) does.
