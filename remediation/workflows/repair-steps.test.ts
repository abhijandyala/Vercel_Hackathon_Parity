import { describe, expect, it } from 'vitest'
import { DEFAULT_ALLOWLIST, gatePatch } from '@/lib/domain/scope-gate'
import { EXPECTED_CENTS, HARDCODED_AMOUNT, P0_DISCOUNT_EVERYONE, REAL_FIX, TEST_EDIT } from '@/fixtures/patches'
import { buildReplyText } from '@/lib/integrations/board'
import { fitBoardReply, LUMA_EXPECTED_CENTS, parseDroidReport } from './repair-steps'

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

describe('preview.ready always fits a Board reply', () => {
  it('a verbose Droid report is capped and inline patches dropped over budget', () => {
    const report = parseDroidReport(
      body(
        JSON.stringify({
          status: 'fixed',
          customer_impact: 'c'.repeat(600),
          unchanged_behavior: Array.from({ length: 8 }, () => 'u'.repeat(400)),
          remaining_risks: Array.from({ length: 8 }, () => 'r'.repeat(400)),
          local_checks: Array.from({ length: 8 }, (_, i) => ({ name: `check-${i}`, result: 'pass', notes: 'x'.repeat(400) })),
          factory_session_id: 'sess_1',
        }),
      ),
    )!
    expect(report.customer_impact!.length).toBeLessThanOrEqual(300)
    expect(report.unchanged_behavior).toHaveLength(5)
    expect(report.worker_checks).toHaveLength(5)

    const line = '+  const discount = isHolidayEligible(ctx) ? holidayDiscountCents(line, "HOLIDAY-1") : 0\n'
    const data = {
      thread_ref: '812',
      attempt: 'A2',
      source_revision: 'B1',
      preview_revision: 'P1',
      isolated_target: 'https://x.vercel.app',
      changed_scope: 'agent quote',
      artifact_ref: 'https://r.vercel.app/api/artifacts/sample/LUMA-01/A2/x.diff',
      rollback_ref: 'discard:dpl_1',
      parent_run_id: 'R1',
      scope_gate: { status: 'pass', violations: [], files: [{ path: 'lib/store/agent-quote.ts', status: 'modified', patch: line.repeat(45) }] },
      summary: { customer_impact: report.customer_impact },
      unchanged_behavior: report.unchanged_behavior,
      remaining_risks: report.remaining_risks,
      worker_checks: report.worker_checks,
    }
    const fitted = fitBoardReply('preview.ready', 'LUMA-01', data, {})
    const event = { version: '1.1', event_id: 'p3:LUMA-01:A2:preview.ready', case_id: 'LUMA-01', run_id: 'R1', kind: 'preview.ready', owner: 3, at: '2026-12-13T20:07:00.000Z', data: fitted }
    expect(buildReplyText(event).length).toBeLessThanOrEqual(10_000)
    expect(fitted.scope_gate.files[0].path).toBe('lib/store/agent-quote.ts')
  })
})
