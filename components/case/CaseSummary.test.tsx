import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'

import { CaseSummary } from './CaseSummary'

test('the LUMA-01 story renders in full from fixtures on the first render', () => {
  const { container } = render(<CaseSummary caseId="LUMA-01" />)
  const text = container.textContent ?? ''

  expect(screen.getByText('SAMPLE')).toBeDefined()
  expect(text).toContain('missing_promotion')
  expect(text).toContain('A1 → P0: Retest failed (overbroad_promotion, control fail)')
  expect(text).toContain('A2 → P1: Verified preview (verified_for_tested_scope, control pass)')
  expect(text).toContain(
    'Approve for release review is unavailable: A decision is already recorded for P1.',
  )
  expect(text).toContain('Recorded: approve_for_release_review for P1')
  expect(text).toContain('Production changed: false')
  expect(text).toContain('Impact not measured.')

  // Prices come straight from Person 2's cents: $31.99 in the browser, $39.99 from the agent.
  const newRow = screen.getByText('Quote gap').closest('tr')
  expect(newRow?.textContent).toBe('newQuote gap$31.99$39.99')
  expect(newRow?.className).toContain('bg-highlight-soft')
})
