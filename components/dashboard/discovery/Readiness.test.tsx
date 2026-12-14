import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Readiness } from './Readiness'

describe('Readiness', () => {
  it('shows the measured Is Agentic scores with links to each scan', () => {
    render(<Readiness />)
    expect(screen.getAllByText(/^55/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/^96/).length).toBeGreaterThan(0)
    const links = screen.getAllByRole('link').map((a) => a.getAttribute('href'))
    expect(links.some((h) => h?.includes('is-agentic.com/scan/'))).toBe(true)
    expect(links.some((h) => h?.endsWith('/pull/14'))).toBe(true)
  })
})
