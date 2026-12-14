import type { Metadata } from 'next'

import { AuthBackdrop } from '@/components/account/AuthBackdrop'
import { SignUpScreen } from '@/components/account/SignUpForm'

export const metadata: Metadata = {
  title: 'Create your account · Parity',
}

export default function Page() {
  return (
    <AuthBackdrop>
      <SignUpScreen />
    </AuthBackdrop>
  )
}
