import Link from 'next/link'
import { Shell } from '@/app/components/Shell'

export default function NotFound() {
  return (
    <Shell>
      <h1 className="page-title">Page not found</h1>
      <p className="lede">There is no repair trace at this address. Check the case id, or start from a known case.</p>
      <p>
        <Link href="/case/LUMA-01">Open the LUMA-01 repair trace</Link> · <Link href="/">Back to the overview</Link>
      </p>
    </Shell>
  )
}
