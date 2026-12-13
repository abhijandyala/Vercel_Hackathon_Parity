import { DashboardTopBar } from './DashboardTopBar'

/** The top bar plus a centered content column, shared by every dashboard page. */
export function DashboardFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <DashboardTopBar />
      <div className="w-full px-3 py-5 sm:px-4 lg:px-5 lg:py-6">{children}</div>
    </div>
  )
}
