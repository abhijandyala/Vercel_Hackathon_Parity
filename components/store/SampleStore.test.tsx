import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'

import { SampleStore } from './SampleStore'

const cents = (container: HTMLElement, field: string) =>
  container.querySelector(`[data-field="${field}"]`)?.getAttribute('data-cents')

test('a new customer sees $31.99 with free shipping for the 100 ml size', () => {
  const { container } = render(<SampleStore />)
  expect(screen.getByText('SAMPLE')).toBeDefined()
  expect(screen.getByText('Revision B1')).toBeDefined()
  expect(screen.getByText('Your cart is empty.')).toBeDefined()

  fireEvent.click(screen.getByRole('radio', { name: /100 ml/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }))

  expect(cents(container, 'base_cents')).toBe('3999')
  expect(cents(container, 'discount_cents')).toBe('800')
  expect(cents(container, 'line_cents')).toBe('3199')
  expect(cents(container, 'shipping_cents')).toBe('0')
  expect(screen.getByText('−$8.00')).toBeDefined()
  expect(screen.getByText('$31.99')).toBeDefined()
  expect(screen.getByText('Free')).toBeDefined()
  expect(container.querySelector('[data-variant]')?.getAttribute('data-variant')).toBe('LUMA-100')
})

test('a returning customer pays full price plus $5.00 shipping, in a fresh cart', () => {
  const { container } = render(<SampleStore />)
  fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }))
  fireEvent.click(screen.getByRole('radio', { name: 'Returning customer' }))
  expect(screen.getByText('Your cart is empty.')).toBeDefined()

  fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }))
  expect(cents(container, 'discount_cents')).toBe('0')
  expect(cents(container, 'line_cents')).toBe('3999')
  expect(cents(container, 'shipping_cents')).toBe('500')
  expect(screen.getByText('$5.00')).toBeDefined()
})

test('the next action is Review cart, and it stops before any order', () => {
  render(<SampleStore />)
  fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }))
  const review = screen.getByRole('button', { name: 'Review cart' })
  expect(review.getAttribute('data-next-action')).toBe('review_cart')
  fireEvent.click(review)
  expect(screen.getByRole('status').textContent).toContain(
    'No order, payment or reservation is made.',
  )
})

test('quantity and size change the quote', () => {
  const { container } = render(<SampleStore />)
  fireEvent.click(screen.getByRole('radio', { name: /200 ml/ }))
  fireEvent.change(screen.getByRole('combobox', { name: 'Quantity' }), { target: { value: '2' } })
  fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }))
  expect(cents(container, 'base_cents')).toBe('12998')
  expect(cents(container, 'discount_cents')).toBe('2600')
})

test('no visible text on the store says fragrance-free', () => {
  const { container } = render(<SampleStore />)
  fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }))
  expect(container.innerHTML).not.toMatch(/fragrance/i)
})
