import { describe, expect, test } from 'vitest'

import { STATUSES, formatCents, provenanceLabel } from './status'

describe('design decisions', () => {
  test('exactly the 8 agreed statuses, each with a word, an icon and a color', () => {
    expect(Object.values(STATUSES).map((s) => s.label)).toEqual([
      'Pass',
      'Fail',
      'Blocked',
      'Needs review',
      'Not reached',
      'Historical',
      'Unavailable',
      'Pending',
    ])
    for (const s of Object.values(STATUSES)) {
      expect(s.icon).not.toBe('')
      expect(s.text).toMatch(/^text-/)
      expect(s.bg).toMatch(/^bg-.*-soft$/)
    }
  })

  test('a recorded badge always names its time and revision', () => {
    expect(provenanceLabel({ kind: 'recorded', at: '20:05 UTC', revision: 'P1' })).toBe(
      'RECORDED · 20:05 UTC · P1',
    )
    expect(provenanceLabel({ kind: 'live' })).toBe('LIVE')
  })

  test('cents from Person 2 format as USD', () => {
    expect(formatCents(3199)).toBe('$31.99')
    expect(formatCents(3999)).toBe('$39.99')
    expect(formatCents(800)).toBe('$8.00')
  })
})
