import { describe, expect, it } from 'vitest'
import { redact, REDACTED } from './redact'

describe('redact', () => {
  it('masks token-shaped strings anywhere and drops credential-named string fields', () => {
    const out = redact({
      data: {
        note: 'used ghp_abcdefghijklmnopqrstuvwxyz0123 and Bearer abcdefghijklmnopqrstuvwxyz',
        api_key: 'plain',
        nested: [{ blob: 'vercel_blob_rw_ABC123_def' }],
        line_cents: 3199,
        retest_run_id: 'R3',
      },
    })
    expect(out.data.note).not.toContain('ghp_')
    expect(out.data.note).not.toContain('abcdefghijklmnopqrstuvwxyz')
    expect(out.data.api_key).toBe(REDACTED)
    expect(out.data.nested[0].blob).toBe(REDACTED)
    expect(out.data.line_cents).toBe(3199)
    expect(out.data.retest_run_id).toBe('R3')
  })

  it('leaves ordinary event fields alone', () => {
    const e = { event_id: 'p3:LUMA-01:A1:preview.ready', data: { pr_url: 'https://github.com/x/y/pull/1' } }
    expect(redact(e)).toEqual(e)
  })

  it('masks the scope gate credential shapes and blanks the line of a SECRET violation', () => {
    const aws = 'AKIA' + 'IOSFODNN7EXAMPLE'
    const assign = 'const apiKey = "' + 's3cr3t' + '-value-1234"'
    const out = redact({
      note: `key ${aws} and ${assign}`,
      violations: [
        { code: 'SECRET', path: 'lib/store/agent-quote.ts', line: 'const x = "anything at all"', message: 'Looks like a credential.' },
        { code: 'LITERAL_AMOUNT', line: 'return 3199', message: 'amount' },
      ],
    })
    expect(out.note).not.toContain(aws)
    expect(out.note).not.toContain('s3cr3t')
    expect(out.note).toContain('apiKey = "[redacted]"')
    expect(out.violations[0].line).toBe(REDACTED)
    expect(out.violations[1].line).toBe('return 3199')
  })
})
