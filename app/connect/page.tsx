import type { Metadata } from 'next'

import { ConnectChooser } from '@/components/connect/ConnectChooser'
import { OnboardingShell } from '@/components/onboarding/OnboardingShell'

export const metadata: Metadata = { title: 'Connect a platform · Parity' }

export default function ConnectPage() {
  return (
    <OnboardingShell
      step="connect"
      demo
      lead="Connect your store."
      rest="Parity only reads, never buys or changes anything."
    >
      <ConnectChooser />
    </OnboardingShell>
  )
}
