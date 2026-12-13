/**
 * Redaction for anything served publicly from the event log. Events should never hold
 * secrets; this is the second line: drop credential-named keys and mask token-shaped
 * strings.
 */
const SECRET_KEY = /(secret|token|password|passwd|authorization|api[_-]?key|private[_-]?key|cookie|bypass)/i

const SECRET_VALUE: RegExp[] = [
  /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g, // GitHub tokens
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g,
  /\bvercel_blob_rw_[A-Za-z0-9_]+\b/g,
  /\bsk-[A-Za-z0-9_-]{20,}\b/g, // provider API keys
  /\bfk-[A-Za-z0-9_-]{20,}\b/g, // Factory API keys
  /\bBearer\s+[A-Za-z0-9._~+/=-]{16,}/g,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, // JWTs (OIDC)
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
]

export const REDACTED = '[redacted]'

function redactString(value: string): string {
  return SECRET_VALUE.reduce((s, re) => s.replace(re, REDACTED), value)
}

export function redact<T>(value: T): T {
  if (typeof value === 'string') return redactString(value) as T
  if (Array.isArray(value)) return value.map((v) => redact(v)) as T
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SECRET_KEY.test(k) && typeof v === 'string' ? REDACTED : redact(v)
    }
    return out as T
  }
  return value
}
