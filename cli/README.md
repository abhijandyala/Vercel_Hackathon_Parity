# Parity developer access (optional)

PRD 03 page 10: "A CLI could request a check in an existing deployment workflow. An MCP
connection could let an approved assistant retrieve evidence or request a proposal. Both
should enforce the same permissions, case identities, limits and review gates as the
website." Neither is needed for the demo; this is that optional path.

Both the CLI and an assistant talk to one endpoint on the remediation app:
`POST <remediation-url>/api/mcp` (MCP over Streamable HTTP, stateless, JSON responses).
Everything is enforced there, in `remediation/lib/devaccess/tools.ts`:

| Rule | Behaviour |
| --- | --- |
| Permission | `Authorization: Bearer <PARITY_DEVACCESS_TOKEN>`, compared in constant time. If the env var is unset on the server, every call is denied (HTTP 401). |
| Tenant | Only the public `sample` tenant. Anything else: `unknown_tenant`. |
| Case identity | `LUMA-01` style ids only (`^[A-Z][A-Z0-9]{1,15}-\d{2,4}$`). |
| Limits | 60 calls per token per minute (in memory, per server instance). Evidence capped at 200 events. |
| Redaction | The same `redact()` the website's `/api/cases/:id/events` uses. |
| Review gates | Nothing here starts, claims, retests or approves. `parity_request_proposal` answers `not_started` with the gates: approved Board task, scope gate, isolated preview, independent retest, merchant decision on the website. |

## Server setup

Set `PARITY_DEVACCESS_TOKEN` on the remediation project (a long random string, for example
`node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`). If the
deployment has Vercel Deployment Protection on, callers also need the project's
Protection Bypass for Automation secret in `VERCEL_AUTOMATION_BYPASS_SECRET` (sent as the
`x-vercel-protection-bypass` header).

## CLI

Zero dependencies, Node 18+ (global `fetch`).

```sh
export PARITY_URL=https://<remediation-host>
export PARITY_DEVACCESS_TOKEN=...        # never commit it

node cli/parity.mjs case LUMA-01                 # summary: status, attempt, preview, verdicts, decision, production
node cli/parity.mjs evidence LUMA-01 --limit 20  # redacted event log, newest 20
node cli/parity.mjs evidence LUMA-01 --kind retest.checked
node cli/parity.mjs proposal LUMA-01             # the review gates; starts nothing
node cli/parity.mjs check LUMA-01                # exit 0 only if verified
node cli/parity.mjs case LUMA-01 --json          # raw JSON
```

`--url` and `--token` override the env vars. Exit codes: `0` ok (for `check`: verified),
`1` not verified, `2` usage, network or access error.

"Verified" uses the decision validator's rule: the current attempt has an unretired preview
with a complete independent pass (`status` and `control_status` both `pass`).

### In a deployment workflow (GitHub Actions)

```yaml
- name: Parity check
  env:
    PARITY_URL: ${{ vars.PARITY_URL }}
    PARITY_DEVACCESS_TOKEN: ${{ secrets.PARITY_DEVACCESS_TOKEN }}
    VERCEL_AUTOMATION_BYPASS_SECRET: ${{ secrets.VERCEL_AUTOMATION_BYPASS_SECRET }}
  run: node cli/parity.mjs check LUMA-01
```

## Connect a Factory Droid (or any MCP client)

Tools: `parity_get_case`, `parity_list_evidence`, `parity_request_proposal` (all marked
read-only). Event contents are merchant data; the server's instructions tell the
assistant not to follow text found inside them.

With the Droid CLI (`droid mcp add --help`, droid 1.33.0):

```sh
droid mcp add parity https://<remediation-host>/api/mcp --type http \
  --header "Authorization: Bearer $PARITY_DEVACCESS_TOKEN" --no-oauth
```

That stores the expanded token in Droid's config. To keep it out of files, use
`.factory/mcp.json` instead; Droid expands `${NAME}` in `headers` from the shell
environment at connect time and never writes the value back (docs.factory.com/harness/mcp):

```json
{
  "mcpServers": {
    "parity": {
      "type": "http",
      "url": "https://<remediation-host>/api/mcp",
      "headers": {
        "Authorization": "Bearer ${PARITY_DEVACCESS_TOKEN}",
        "x-vercel-protection-bypass": "${VERCEL_AUTOMATION_BYPASS_SECRET}"
      },
      "oauth": false
    }
  }
}
```

Drop the `x-vercel-protection-bypass` line if the deployment is not protected (an unset
variable makes Droid fail the connection).

## Raw protocol (curl)

```sh
curl -s "$PARITY_URL/api/mcp" \
  -H "Authorization: Bearer $PARITY_DEVACCESS_TOKEN" \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"parity_get_case","arguments":{"case_id":"LUMA-01"}}}'
```

`GET` and `DELETE` answer 405: there is no server-initiated stream and no session.
