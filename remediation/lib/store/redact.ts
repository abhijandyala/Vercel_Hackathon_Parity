/**
 * Redaction for anything served publicly from the event log. Events should never hold
 * secrets; this is the second line: drop credential-named keys and mask token-shaped
 * strings.
 */
import { SECRET_PATTERNS } from '@/lib/domain/scope-gate'

const SECRET_KEY = /(secret|token|password|passwd|authorization|api[_-]?key|private[_-]?key|cookie|bypass)/i

/** The scope gate's credential patterns (global copies), plus shapes only a log would hold. */
const SECRET_VALUE: RegExp[] = [
  // Assignments are handled by SECRET_ASSIGNMENT below, which keeps the name readable.
  ...SECRET_PATTERNS.filter(([, name]) => name !== 'credential assignment').map(
    ([re]) => new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`),
  ),
  /\bsk-[A-Za-z0-9_-]{20,}/g, // provider API keys
  /\bBearer\s+[A-Za-z0-9._~+/=-]{16,}/g,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, // JWTs (OIDC)
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g,
]

/** `apiKey = "..."`, `token: '...'`: keep the name, drop the value. */
const SECRET_ASSIGNMENT = /((?:api[_-]?key|secret|token|password|passwd)\s*[:=]\s*)(['"`])[^'"`\s]{8,}\2/gi

export const REDACTED = '[redacted]'

function redactString(value: string): string {
  // Assignments first, so the name stays readable; then any remaining token shape.
  const named = value.replace(SECRET_ASSIGNMENT, `$1$2${REDACTED}$2`)
  return SECRET_VALUE.reduce((s, re) => s.replace(re, REDACTED), named)
}

const isSecretViolation = (v: Record<string, unknown>) => v.code === 'SECRET' && typeof v.line === 'string'

export function redact<T>(value: T): T {
  if (typeof value === 'string') return redactString(value) as T
  if (Array.isArray(value)) return value.map((v) => redact(v)) as T
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    const record = value as Record<string, unknown>
    for (const [k, v] of Object.entries(record)) {
      // A scope-gate SECRET violation quotes the offending line: never pass it on.
      if (k === 'line' && isSecretViolation(record)) out[k] = REDACTED
      else out[k] = SECRET_KEY.test(k) && typeof v === 'string' ? REDACTED : redact(v)
    }
    return out as T
  }
  return value
}
