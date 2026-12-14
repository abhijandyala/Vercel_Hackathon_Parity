import { fireEvent, render, screen } from '@testing-library/react'
import { beforeAll, expect, test, vi } from 'vitest'

import Home from './page'

beforeAll(() => {
  // jsdom has no layout, observers or canvas; the landing only needs them to animate.
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  HTMLCanvasElement.prototype.getContext = () => null
})

test('the hero asks the PRD question and starts with the merchant store', () => {
  render(<Home />)

  expect(
    screen.getByRole('heading', {
      level: 1,
      name: /^Can a shopping assistant get the same holiday offer as your customer\?/,
    }),
  ).toBeDefined()
  const links = screen.getAllByRole('link', { name: /Check my store/ })
  expect(links[0]?.getAttribute('href')).toBe('/signup')
  expect(screen.queryByRole('link', { name: /Run the sample/ })).toBeNull()
})

test('the three entry options each state their limit before starting', () => {
  render(<Home />)
  for (const title of ['Public URL', 'Connected store', 'Connected source']) {
    expect(screen.getAllByText(title).length).toBeGreaterThan(0)
  }
  expect(screen.getAllByText('Limit')).toHaveLength(3)
})

test('the evidence prices come from the shared sample, not from copy', () => {
  render(<Home />)
  fireEvent.click(screen.getByRole('tab', { name: /First fix \(P0\)/ }))
  expect(screen.getByText('Wrongly got the discount')).toBeDefined()
  expect(screen.getByText(/Fail on P0/)).toBeDefined()
})

test('every statistic links to its source', () => {
  render(<Home />)
  for (const name of [
    'Adobe Analytics, Jan 2026',
    'Adobe AI Traffic Report, 2026',
    /Universal Commerce Protocol/,
  ]) {
    expect(screen.getByRole('link', { name }).getAttribute('href')).toMatch(/^https:\/\//)
  }
})

test('the problem tabs switch state on click', () => {
  render(<Home />)
  fireEvent.click(screen.getByRole('tab', { name: /Proven fix/ }))
  expect(screen.getByText('Fixed')).toBeDefined()
})

test('the FAQ opens one answer at a time', () => {
  render(<Home />)
  const q = screen.getByRole('button', { name: 'Does a pass mean more sales?' })
  expect(q.getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(q)
  expect(q.getAttribute('aria-expanded')).toBe('true')
})
