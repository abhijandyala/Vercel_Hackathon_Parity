import { createHmac } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sign, verifySignature } from './signing'

describe('signing', () => {
  beforeEach(() => {
    vi.stubEnv('PARITY_KEY_P1', 'k1')
    vi.stubEnv('PARITY_KEY_P2', 'k2')
    vi.stubEnv('PARITY_KEY_P3', 'k3')
  })
  afterEach(() => vi.unstubAllEnvs())

  const body = '{"event_id":"e1"}'
  const hex = (key: string) => createHmac('sha256', key).update(body).digest('hex')

  it('signs with P3 as sha256=<hex>', () => {
    expect(sign(body)).toBe(`sha256=${hex('k3')}`)
  })

  it('verifies each writer with its own key', () => {
    expect(verifySignature(body, `sha256=${hex('k1')}`, 1)).toBe(true)
    expect(verifySignature(body, `sha256=${hex('k2')}`, 2)).toBe(true)
    expect(verifySignature(body, `sha256=${hex('k1')}`, 2)).toBe(false)
  })

  it('accepts a bare hex digest', () => {
    expect(verifySignature(body, hex('k1'), 1)).toBe(true)
  })

  it('rejects a changed body, missing or malformed header', () => {
    expect(verifySignature(`${body} `, `sha256=${hex('k1')}`, 1)).toBe(false)
    expect(verifySignature(body, null, 1)).toBe(false)
    expect(verifySignature(body, 'sha256=zz', 1)).toBe(false)
  })

  it('fails loudly when the key is unset', () => {
    vi.stubEnv('PARITY_KEY_P1', '')
    expect(() => verifySignature(body, `sha256=${hex('k1')}`, 1)).toThrow('PARITY_KEY_P1 is not set')
  })
})
