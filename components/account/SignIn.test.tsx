import { fireEvent, render, screen } from '@testing-library/react'
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'

import SignInPage from '@/app/signin/page'
import {
  getWorkspace,
  resetWorkspace,
  setAccount,
  setSetup,
  upsertConnection,
} from '@/lib/onboarding/workspace'

import { SignInForm } from './SignInForm'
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

const ADA = {
  kind: 'demo' as const,
  name: 'Ada Lovelace',
  email: 'ada@luma.example',
  storeName: 'Luma Botanics',
  createdAt: '2026-12-13T00:00:00.000Z',
}

function signIn(email: string) {
  fireEvent.change(screen.getByLabelText('Work email'), { target: { value: email } })
  fireEvent.click(screen.getByRole('button', { name: /Continue/ }))
}

test('the sign-in page asks for an email only', () => {
  render(<SignInPage />)
  expect(screen.getByRole('heading', { level: 1 })).toBeDefined()
  expect(screen.getAllByRole('textbox')).toHaveLength(1)
  expect(document.querySelector('input[type="password"]')).toBeNull()
})

test('a bad email shows a text error', () => {
  render(<SignInPage />)
  signIn('nope')
  expect(screen.getByText(/Enter an email like/)).toBeDefined()
  expect(push).not.toHaveBeenCalled()
})

test('an unknown email says so and links to sign up', () => {
  render(<SignInPage />)
  signIn('someone@else.example')

  expect(screen.getByText(/No account with that email in this browser/)).toBeDefined()
  expect(screen.getByRole('link', { name: 'Create one' }).getAttribute('href')).toBe('/signup')
  expect(push).not.toHaveBeenCalled()
})

test('a known email continues to the next unfinished step', () => {
  setAccount(ADA)
  upsertConnection({
    platform: 'shopify',
    status: 'connected',
    displayName: 'luma-botanics.myshopify.com',
    reads: ['Products and prices'],
    connectedAt: '2026-12-13T00:00:00.000Z',
    demo: true,
  })
  setSetup({
    products: [],
    offers: [],
    cohorts: ['new'],
    market: 'US',
    currency: 'USD',
    schedule: 'manual',
    startedAt: '2026-12-13T00:00:00.000Z',
  })
  // The bare form: on /signin itself a signed-in browser sees the notice instead.
  render(<SignInForm />)
  signIn('ADA@luma.example ')

  expect(push).toHaveBeenCalledWith('/dashboard')
})

test('a signed-in browser sees who it is instead of the form', () => {
  setAccount(ADA)
  render(<SignInPage />)

  expect(screen.getByText(/signed in as Ada Lovelace/)).toBeDefined()
  expect(screen.queryByLabelText('Work email')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /Continue/ }))
  expect(push).toHaveBeenCalledWith('/connect')
})

test('"Use the demo account" signs in as the ready-made demo merchant', () => {
  render(<SignInPage />)
  fireEvent.click(screen.getByRole('button', { name: 'Use the demo account' }))

  expect(getWorkspace().account).toMatchObject({
    kind: 'demo',
    name: 'Demo Merchant',
    email: 'demo@parity.test',
    storeName: 'Northwind Goods',
  })
  expect(push).toHaveBeenCalledWith('/connect')
})
