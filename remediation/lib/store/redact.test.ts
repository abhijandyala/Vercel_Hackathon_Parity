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
})
