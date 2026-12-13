/**
 * Redaction for anything served publicly from the event log. Events should never hold
 * secrets; this is the second line: drop credential-named keys and mask token-shaped
 * strings.
 */
const SECRET_KEY = /(secret|token|password|passwd|authorization|api[_-]?key|private[_-]?key|cookie|bypass)/i

/** Token shapes (the scope gate's credential patterns, global, plus OIDC/JWT and Bearer). */
const SECRET_VALUE: RegExp[] = [
  /\bsk_(?:live|test)_[A-Za-z0-9]{8,}/g, // Stripe
  /\bsk-[A-Za-z0-9_-]{20,}/g, // provider API keys
  /\bgh[pousr]_[A-Za-z0-9]{20,}/g, // GitHub tokens
  /\bgithub_pat_[A-Za-z0-9_]{20,}/g,
  /\bAKIA[0-9A-Z]{16}\b/g, // AWS access key id
  /\bxox[abprs]-[A-Za-z0-9-]{10,}/g, // Slack
  /\bfk-[A-Za-z0-9_-]{20,}/g, // Factory
  /\bvercel_blob_rw_[A-Za-z0-9_]+/g,
  /\bBearer\s+[A-Za-z0-9._~+/=-]{16,}/g,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, // JWTs (OIDC)
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g,
]

/** `apiKey = "..."`, `token: '...'`: keep the name, drop the value. */
const SECRET_ASSIGNMENT = /((?:api[_-]?key|secret|token|password|passwd)\s*[:=]\s*)(['"`])[^'"`\s]{8,}\2/gi

export const REDACTED = '[redacted]'

function redactString(value: string): string {
  const masked = SECRET_VALUE.reduce((s, re) => s.replace(re, REDACTED), value)
  return masked.replace(SECRET_ASSIGNMENT, `$1$2${REDACTED}$2`)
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
