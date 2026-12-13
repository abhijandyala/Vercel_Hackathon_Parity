/**
 * QA: Board reply size for the preview.ready the workflow builds, and Factory trigger
 * idempotency across a step retry.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildReplyText } from '@/lib/integrations/board'
import { triggerRepair } from '@/lib/integrations/factory'

const SHA = 'a'.repeat(40)

/** A patch of `chars` characters, quote- and newline-heavy like real TypeScript. */
function patch(chars: number): string {
  const line = '+  const discount = isHolidayEligible(ctx) ? holidayDiscountCents(line, "HOLIDAY-1") : 0\n'
  return line.repeat(Math.ceil(chars / line.length)).slice(0, chars)
}

function previewReady(report: { customer_impact: string; unchanged_behavior: string[]; remaining_risks: string[]; checks: number }) {
  const files = [{ path: 'lib/store/agent-quote.ts', status: 'modified', patch: patch(4_000) }] // at INLINE_PATCH_BUDGET
  return {
    version: '1.1',
    event_id: 'p3:LUMA-01:A2:preview.ready',
    case_id: 'LUMA-01',
    run_id: 'R1',
    kind: 'preview.ready',
    owner: 3,
    at: '2026-12-13T20:07:00.000Z',
    data: {
      thread_ref: '812',
      attempt: 'A2',
      source_revision: 'B1',
      preview_revision: 'P1',
      isolated_target: 'https://parity-luma-repairs-abc123def-team.vercel.app',
      changed_scope: 'Isolated agent quote promotion calculation only',
      artifact_ref: `https://parity-remediation.vercel.app/api/artifacts/sample/LUMA-01/A2/${SHA}.diff`,
      rollback_ref: 'discard:dpl_abcdefghijklmnopqrstuvwxyz',
      parent_run_id: 'R1',
      fingerprint: 'luma|offer|LUMA-100|holiday|US|new|agent_quote',
      origin: 'factory',
      deployment_id: 'dpl_abcdefghijklmnopqrstuvwxyz',
      targets: {
        browser: { url: 'https://parity-luma-repairs-abc123def-team.vercel.app/sample-store' },
        agent_tool: { url: 'https://parity-luma-repairs-abc123def-team.vercel.app/api/sample-store/quote', method: 'POST' },
      },
      pr_url: 'https://github.com/cibarbia05/parity-luma-repairs/pull/12',
      diff_url: `https://parity-remediation.vercel.app/api/artifacts/sample/LUMA-01/A2/${SHA}.diff`,
      expires_at: '2026-12-14T20:07:00.000Z',
      scope_gate: { status: 'pass', violations: [], files },
      factory_session_ref: 'https://app.factory.ai/sessions/0123456789abcdef',
      unchanged_behavior: report.unchanged_behavior,
      remaining_risks: report.remaining_risks,
      worker_checks: [
        ...Array.from({ length: report.checks }, (_, i) => ({ name: `check-${i}`, status: 'pass', detail: 'x'.repeat(300) })),
        { name: 'preflight', status: 'pass', detail: 'revision P1 on both paths; production unchanged' },
      ],
      preflight: {
        at: '2026-12-13T20:06:00.000Z',
        observed_revision: 'P1',
        quotes: {
          new: { agent_tool: { line_cents: 3199, discount_cents: 800, shipping_cents: 0, base_cents: 3999 } },
          returning: { agent_tool: { line_cents: 3999, discount_cents: 0, shipping_cents: 500, base_cents: 3999 } },
        },
        production_deployment_before: 'dpl_prod_1',
        production_deployment_after: 'dpl_prod_1',
      },
      summary: { customer_impact: report.customer_impact },
    },
  }
}

const reply = (e: ReturnType<typeof previewReady>) =>
  buildReplyText(e, {
    summary: 'A2 preview P1 ready for independent retest',
    commit: { sha: SHA, title: 'fix(agent-quote): apply the approved holiday promotion' },
    deployment: { url: e.data.isolated_target, gitSha: SHA },
  })

describe('QA Board reply size for preview.ready (Board text limit 10,000)', () => {
  it('a typical Droid report with a patch at the inline budget fits', () => {
    const text = reply(
      previewReady({
        customer_impact: 'New shoppers asking the agent now get the same $31.99 holiday price as the cart.',
        unchanged_behavior: ['Returning shoppers keep $39.99 + $5 shipping', 'Eligibility rule unchanged'],
        remaining_risks: ['Only LUMA-100 tested'],
        checks: 3,
      }),
    )
    expect(text.length).toBeLessThanOrEqual(10_000)
  })

  it('a verbose Droid report is capped so preview.ready still posts', () => {
    const text = reply(
      previewReady({
        customer_impact: 'c'.repeat(600),
        unchanged_behavior: Array.from({ length: 6 }, () => 'u'.repeat(200)),
        remaining_risks: Array.from({ length: 6 }, () => 'r'.repeat(200)),
        checks: 6,
      }),
    )
    expect(text.length).toBeLessThanOrEqual(10_000)
  })
})

describe('QA Factory trigger idempotency (PRD p7 "never create a competing patch silently")', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('a retried trigger for the same attempt sends a byte-identical body, so Factory dedupes it', async () => {
    vi.stubEnv('FACTORY_AUTOMATION_URL', 'https://factory.example/hook')
    vi.stubEnv('FACTORY_AUTOMATION_SECRET', 'qa-secret')
    const bodies: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init: RequestInit) => {
        bodies.push(String(init.body))
        return new Response('ok', { status: 200 })
      }),
    )
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-13T20:03:00Z'))
    const meta = { case_id: 'LUMA-01', attempt: 'A1', branch: 'parity/LUMA-01/A1', preview_revision: 'P0' }
    await triggerRepair('brief', meta)
    vi.setSystemTime(new Date('2026-12-13T20:03:20Z')) // step retry after a lost 200
    await triggerRepair('brief', meta)
    expect(bodies[1]).toBe(bodies[0])
  })
})
