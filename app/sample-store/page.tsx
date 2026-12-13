import type { Metadata } from 'next'

import { SampleStore } from '@/components/store/SampleStore'

export const metadata: Metadata = {
  title: 'Luma Botanics (sample store)',
  description:
    'A fictional store used to test whether people and shopping agents get the same offer.',
}

export default function SampleStorePage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-10">
      <SampleStore />
    </main>
  )
}
