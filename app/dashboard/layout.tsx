import type { Metadata } from 'next'

import { DashboardFrame } from '@/components/dashboard/DashboardFrame'
import { DashboardProvider } from '@/components/dashboard/DashboardProvider'
import { DashboardRail } from '@/components/dashboard/DashboardRail'

export const metadata: Metadata = {
  title: 'Dashboard · Parity',
}

export default function DashboardLayout({ children }: LayoutProps<'/dashboard'>) {
  return (
    <DashboardProvider>
      <div className="flex min-h-[calc(100dvh-70px)] flex-col bg-[linear-gradient(160deg,#eaf3fc_0%,#f1f0fa_50%,#f8f1f5_100%)] lg:flex-row">
        <DashboardRail />
        <DashboardFrame>{children}</DashboardFrame>
      </div>
    </DashboardProvider>
  )
}
