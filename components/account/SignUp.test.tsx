import { fireEvent, render, screen } from '@testing-library/react'
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'

import SignUpPage from '@/app/signup/page'
import { getWorkspace, resetWorkspace, setAccount } from '@/lib/onboarding/workspace'

import { stubBrowser, stubLocalStorage } from './testEnv'

const push = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))

beforeAll(() => {
  stubBrowser()
  stubLocalStorage()
})
beforeEach(() => {
  window.localStorage.clear()
  resetWorkspace()
  push.mockClear()
})

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

test('the account card has one heading, a demo account and no password field', () => {
  render(<SignUpPage />)
  expect(screen.getByRole('heading', { level: 1, name: 'Create your account' })).toBeDefined()
  expect(screen.getByRole('button', { name: 'Use the demo account' })).toBeDefined()
  expect(document.querySelector('input[type="password"]')).toBeNull()
  expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/signin')
})

test('an empty form names every missing field and stays put', () => {
  render(<SignUpPage />)
  fireEvent.click(screen.getByRole('button', { name: /Create account/ }))

  expect(screen.getByText('Enter your name.')).toBeDefined()
  expect(screen.getByText('Enter your work email.')).toBeDefined()
  expect(screen.getByText('Enter your store name.')).toBeDefined()
  expect(screen.getByLabelText('Name').getAttribute('aria-invalid')).toBe('true')
  expect(document.activeElement).toBe(screen.getByLabelText('Name'))
  expect(getWorkspace().account).toBeUndefined()
  expect(push).not.toHaveBeenCalled()
})

test('a malformed email is rejected', () => {
  render(<SignUpPage />)
  fill('Name', 'Ada Lovelace')
  fill('Work email', 'ada-at-luma')
  fill('Store name', 'Luma Botanics')
  fireEvent.click(screen.getByRole('button', { name: /Create account/ }))

  expect(screen.getByText(/Enter an email like/)).toBeDefined()
  expect(document.activeElement).toBe(screen.getByLabelText('Work email'))
  expect(getWorkspace().account).toBeUndefined()
})

test('signing up writes a demo account and goes to connect', () => {
  render(<SignUpPage />)
  fill('Name', ' Ada Lovelace ')
  fill('Work email', 'ada@luma.example')
  fill('Store name', 'Luma Botanics')
  fireEvent.click(screen.getByRole('button', { name: /Create account/ }))

  expect(getWorkspace().account).toMatchObject({
    kind: 'demo',
    name: 'Ada Lovelace',
    email: 'ada@luma.example',
    storeName: 'Luma Botanics',
  })
  expect(push).toHaveBeenCalledWith('/connect')
  // The form stays up while navigating; no flash of "You're signed in".
  expect(screen.queryByText(/signed in as/)).toBeNull()
})

test('"Use the demo account" signs in as the ready-made demo merchant', () => {
  render(<SignUpPage />)
  fireEvent.click(screen.getByRole('button', { name: 'Use the demo account' }))

  expect(getWorkspace().account).toMatchObject({
    kind: 'demo',
    name: 'Demo Merchant',
    email: 'demo@parity.test',
    storeName: 'Northwind Goods',
  })
  expect(push).toHaveBeenCalledWith('/connect')
})

test('a returning user sees who they are, can continue, or sign out', () => {
  setAccount({
    kind: 'demo',
    name: 'Ada Lovelace',
    email: 'ada@luma.example',
    storeName: 'Luma Botanics',
    createdAt: '2026-12-13T00:00:00.000Z',
  })
  render(<SignUpPage />)

  expect(screen.getByText(/signed in as Ada Lovelace/)).toBeDefined()
  expect(screen.queryByLabelText('Name')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /Continue/ }))
  expect(push).toHaveBeenCalledWith('/connect')

  fireEvent.click(screen.getByRole('button', { name: /Sign out/ }))
  expect(getWorkspace().account).toBeUndefined()
  expect(screen.getByLabelText('Name')).toBeDefined()
})
