import type { Metadata } from 'next'

import { SetupWizard } from '@/components/setup/SetupWizard'

export const metadata: Metadata = {
  title: 'Setup · Parity',
  description: 'Choose the products, offers, customers and market Parity checks.',
}

export default function SetupPage() {
  return <SetupWizard />
}
