/**
 * HMAC-SHA256 signatures over the raw request body, in the `x-parity-signature` header
 * as `sha256=<hex>`. Each writer has its own key: Person 1 (`PARITY_KEY_P1`) and
 * Person 2 (`PARITY_KEY_P2`) sign what they send us; we sign what we send with `PARITY_KEY_P3`.
 */
import { createHmac, timingSafeEqual } from 'node:crypto'
import { requireEnv } from './env'

export const SIGNATURE_HEADER = 'x-parity-signature'

export type Writer = 1 | 2

const WRITER_KEY: Record<Writer, string> = { 1: 'PARITY_KEY_P1', 2: 'PARITY_KEY_P2' }

function hmacHex(key: string, rawBody: string | Uint8Array): string {
  return createHmac('sha256', key).update(rawBody).digest('hex')
}

/** The header value for an outgoing body, signed with `PARITY_KEY_P3`. */
export function sign(rawBody: string | Uint8Array): string {
  return `sha256=${hmacHex(requireEnv('PARITY_KEY_P3'), rawBody)}`
}

/**
 * Whether `header` is a valid signature of `rawBody` by `writer`. Takes `sha256=<hex>` or a bare
 * hex digest (the handoff notes only said "HMAC-SHA256 of the raw body"). Constant-time compare.
 */
export function verifySignature(
  rawBody: string | Uint8Array,
  header: string | null | undefined,
  writer: Writer,
): boolean {
  if (!header) return false
  const given = header.trim().replace(/^sha256=/i, '').toLowerCase()
  if (!/^[0-9a-f]{64}$/.test(given)) return false
  const expected = hmacHex(requireEnv(WRITER_KEY[writer]), rawBody)
  return timingSafeEqual(Buffer.from(given, 'hex'), Buffer.from(expected, 'hex'))
}
