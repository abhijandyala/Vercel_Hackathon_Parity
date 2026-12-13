/**
 * QA: a secret the scope gate detects is copied verbatim into `violations[].line`, which goes
 * into repair.rejected (event log, Board reply, GET /api/cases/:id/events). The served copy must
 * not contain it. Token literals are built at runtime so this file never holds one.
 */
import { describe, expect, it } from 'vitest'
import { gatePatch } from '@/lib/domain/scope-gate'
import { redact } from '@/lib/store/redact'

const fakeSecrets: Array<[string, string]> = [
  ['aws access key', `const k = "${'AKIA'}${'IOSFODNN7EXAMPLE'}"`],
  ['stripe live key', `const k = "${'sk_'}${'live_'}${'a1B2c3D4e5F6g7H8i9J0k1L2'}"`],
  ['slack token', `const k = "${'xo'}${'xb-'}${'1234567890-abcdefghij'}"`],
  ['generic assignment', `const apiKey = "${'s3cr3t'}${'-value-1234'}"`],
]

describe('QA redaction of gate-detected secrets', () => {
  it.each(fakeSecrets)('%s: the gate flags it and the served event does not contain it', (_name, line) => {
    const gate = gatePatch({
      files: [{ path: 'lib/store/agent-quote.ts', status: 'modified', patch: `@@ -1,1 +1,1 @@\n+${line}\n` }],
      expectedCents: [],
      allowlist: [],
    })
    expect(gate.violations.some((v) => v.code === 'SECRET')).toBe(true)
    const secret = /"([^"]+)"/.exec(line)![1]
    const event = { kind: 'repair.rejected', data: { reason: 'scope_gate', violations: gate.violations } }
    expect(JSON.stringify(redact(event))).not.toContain(secret)
  })
})
