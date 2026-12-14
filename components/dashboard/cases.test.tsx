import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'

import { DOCUMENTED_CASES } from '@/lib/dashboard/cases'

import { CaseList } from './CaseList'
import { CasesBrowser } from './CasesBrowser'

test('the cases panel leads with a KPI strip, then one linked row per case', () => {
  render(<CasesBrowser cases={DOCUMENTED_CASES} />)

  const numbers = screen.getByRole('list', { name: 'Case numbers' })
  expect(within(numbers).getByText('Cases')).toBeDefined()
  expect(within(numbers).getAllByText('5')).toHaveLength(2) // cases, categories
  expect(within(numbers).getByText('4')).toBeDefined() // companies
  expect(within(numbers).getByText('Companies')).toBeDefined()
  expect(within(numbers).getByText('Nov 2026')).toBeDefined()

  const rows = screen.getByRole('list', { name: 'Documented cases' })
  expect(within(rows).getAllByRole('listitem')).toHaveLength(DOCUMENTED_CASES.length)
  const mixer = within(rows).getByRole('link', { name: /refurbished mixer/ })
  expect(mixer.getAttribute('href')).toBe('/dashboard/cases/best-buy-mixer')
  // Both sides' values stay on the row.
  expect(mixer.textContent).toMatch(/\$349\.99.*\$219\.99/)
})

test('category chips filter the rows and show counts', () => {
  render(<CasesBrowser cases={DOCUMENTED_CASES} />)

  expect(screen.getByRole('button', { name: /^All\s*5$/ }).getAttribute('aria-pressed')).toBe(
    'true',
  )
  fireEvent.click(screen.getByRole('button', { name: /^Shipping\s*1$/ }))
  const rows = within(screen.getByRole('list', { name: 'Documented cases' })).getAllByRole(
    'listitem',
  )
  expect(rows).toHaveLength(1)
  expect(rows[0]!.textContent).toMatch(/discount voucher/)
})

test('a short case list elsewhere is the same compact rows', () => {
  render(<CaseList cases={DOCUMENTED_CASES.slice(0, 2)} />)
  const rows = screen.getByRole('list', { name: 'Documented cases' })
  expect(within(rows).getAllByRole('link')).toHaveLength(2)
})
