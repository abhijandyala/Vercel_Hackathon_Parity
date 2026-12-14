import { Headline } from '@/components/landing/Headline'

/**
 * Every dashboard page opens the same way: one short two-tone headline (h1), then the content.
 * `band` and `seed` are kept for callers but no longer drawn: the rail already says where you are.
 */
export function DashPage({
  lead,
  rest,
  children,
}: {
  band?: string
  seed?: number
  lead: React.ReactNode
  rest: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-4">
        <Headline
          as="h1"
          lead={lead}
          rest={rest}
          className="max-w-[900px] !text-[clamp(22px,1.8vw,28px)]"
        />
      </div>
      {children}
    </div>
  )
}
