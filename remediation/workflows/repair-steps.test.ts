import { describe, expect, it } from 'vitest'
import { DEFAULT_ALLOWLIST, gatePatch } from '@/lib/domain/scope-gate'
import { EXPECTED_CENTS, HARDCODED_AMOUNT, P0_DISCOUNT_EVERYONE, REAL_FIX, TEST_EDIT } from '@/fixtures/patches'
import { LUMA_EXPECTED_CENTS, parseDroidReport } from './repair-steps'

const body = (json: string) => `## Repair\n\nSome prose.\n\n\`\`\`json\n${json}\n\`\`\`\n`

describe('parseDroidReport', () => {
  it('reads the one json block the fork AGENTS.md requires', () => {
    const r = parseDroidReport(
      body(
        JSON.stringify({
          status: 'fixed',
          customer_impact: 'New shoppers see $31.99 in the agent quote.',
          unchanged_behavior: ['returning shopper pays full price'],
          remaining_risks: ['3 B1 pin tests fail by design'],
          local_checks: [
            { name: 'probe', command: 'node parity/probe.mjs --local', result: 'pass', notes: '' },
            { name: 'npm test', command: 'npm test', result: 'expected_fail', notes: '3 B1 pin tests' },
          ],
          question: null,
          injection_observed: false,
          factory_session_id: 'sess_123',
        }),
      ),
    )
    expect(r).toMatchObject({
      status: 'fixed',
      factory_session_ref: 'sess_123',
      customer_impact: 'New shoppers see $31.99 in the agent quote.',
      unchanged_behavior: ['returning shopper pays full price'],
      question: null,
    })
    expect(r!.worker_checks).toEqual([
      { name: 'probe', status: 'pass' },
      { name: 'npm test', status: 'expected_fail', detail: '3 B1 pin tests' },
    ])
  })

  it('returns null without exactly one parsable json block', () => {
    expect(parseDroidReport('no block')).toBeNull()
    expect(parseDroidReport(body('{"a":1}') + body('{"b":2}'))).toBeNull()
    expect(parseDroidReport(body('{not json'))).toBeNull()
  })
})

describe('scope gate as the workflow configures it', () => {
  const gate = (files: typeof REAL_FIX) => gatePatch({ files, expectedCents: LUMA_EXPECTED_CENTS, allowlist: DEFAULT_ALLOWLIST })

  it('uses the same expected amounts as the core fixtures', () => {
    expect(LUMA_EXPECTED_CENTS).toEqual(EXPECTED_CENTS)
  })

  it('passes the real fix and the seeded P0 (P0 is for Person 2 to fail), rejects hardcoding and test edits', () => {
    expect(gate(REAL_FIX).status).toBe('pass')
    expect(gate(P0_DISCOUNT_EVERYONE).status).toBe('pass')
    expect(gate(HARDCODED_AMOUNT).status).toBe('reject')
    expect(gate(TEST_EDIT).status).toBe('reject')
  })
})
