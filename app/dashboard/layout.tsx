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
      <div className="bg-dots flex min-h-[calc(100dvh-70px)] flex-col lg:flex-row">
        <DashboardRail />
        <DashboardFrame>{children}</DashboardFrame>
      </div>
    </DashboardProvider>
  )
}
