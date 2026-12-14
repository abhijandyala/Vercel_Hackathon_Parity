import { fireEvent, render, screen } from '@testing-library/react'
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'

import { getWorkspace, resetWorkspace, setAccount } from '@/lib/onboarding/workspace'

import { HeaderActions } from './HeaderActions'
import { stubLocalStorage } from './testEnv'

const push = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))

beforeAll(stubLocalStorage)
beforeEach(() => {
  window.localStorage.clear()
  resetWorkspace()
  push.mockClear()
})

test('signed out, "Check my store" leads to sign up', () => {
  render(<HeaderActions />)
  expect(screen.getByRole('link', { name: 'Check my store' }).getAttribute('href')).toBe('/signup')
  expect(screen.queryByRole('button', { name: /Account/ })).toBeNull()
})

test('signed in, an account menu replaces "Check my store" and signs out', () => {
  setAccount({
    kind: 'demo',
    name: 'Ada Lovelace',
    email: 'ada@luma.example',
    storeName: 'Luma Botanics',
    createdAt: '2026-12-13T00:00:00.000Z',
  })
  render(<HeaderActions />)

  expect(screen.queryByRole('link', { name: 'Check my store' })).toBeNull()
  const button = screen.getByRole('button', { name: 'Account: Ada Lovelace' })
  expect(button.textContent).toContain('AL')
  expect(button.getAttribute('aria-expanded')).toBe('false')

  fireEvent.click(button)
  expect(button.getAttribute('aria-expanded')).toBe('true')
  expect(screen.getByText('Luma Botanics')).toBeDefined()
  expect(screen.getByRole('link', { name: 'Dashboard' }).getAttribute('href')).toBe('/dashboard')
  expect(screen.getByRole('link', { name: 'Connections' }).getAttribute('href')).toBe('/connect')

  fireEvent.keyDown(document, { key: 'Escape' })
  expect(button.getAttribute('aria-expanded')).toBe('false')

  fireEvent.click(button)
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
  expect(getWorkspace().account).toBeUndefined()
  expect(push).toHaveBeenCalledWith('/')
  expect(screen.getByRole('link', { name: 'Check my store' })).toBeDefined()
})
