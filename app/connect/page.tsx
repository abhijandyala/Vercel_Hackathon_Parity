import type { Metadata } from 'next'

import { ConnectChooser } from '@/components/connect/ConnectChooser'
import { OnboardingShell } from '@/components/onboarding/OnboardingShell'

export const metadata: Metadata = { title: 'Connect a platform · Parity' }

export default function ConnectPage() {
  return (
    <OnboardingShell
      step="connect"
      demo
      band="Connect a platform"
      lead="Where does your store live?"
      rest="Pick your platform. Add GitHub too if you want fixes proposed as code."
    >
      <ConnectChooser />
    </OnboardingShell>
  )
}
