import { render, screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'

import { MoneyCell } from './MoneyCell'
import { ProvenanceBadge } from './ProvenanceBadge'
import { StatusPill } from './StatusPill'

describe('shared components', () => {
  test('a status pill reads as its word, with the icon hidden from screen readers', () => {
    const { container } = render(<StatusPill status="blocked" />)
    expect(container.textContent).toBe('⊘Blocked')
    expect(container.querySelector('[aria-hidden="true"]')?.textContent).toBe('⊘')
    expect(container.firstElementChild?.className).toContain('text-blocked')
  })

  test('a recorded badge shows its time and revision', () => {
    render(<ProvenanceBadge provenance={{ kind: 'recorded', at: '20:05 UTC', revision: 'P1' }} />)
    expect(screen.getByText('RECORDED · 20:05 UTC · P1')).toBeDefined()
  })

  test('money comes from cents; a missing price says so in text', () => {
    const { container, rerender } = render(<MoneyCell cents={3199} />)
    expect(container.textContent).toBe('$31.99')
    rerender(<MoneyCell />)
    expect(screen.getByText('Not observed')).toBeDefined()
  })
})
