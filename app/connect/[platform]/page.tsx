import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'

import { ConnectFlow } from '@/components/connect/ConnectFlow'
import { OnboardingShell } from '@/components/onboarding/OnboardingShell'
import { PLATFORMS, platformById } from '@/lib/onboarding/platforms'

export const metadata: Metadata = { title: 'Connect · Parity' }

export function generateStaticParams() {
  return PLATFORMS.map((p) => ({ platform: p.id }))
}

/** Reads the segment inside Suspense, so the shell below stays in the shared prefetch. */
async function Flow({ params }: { params: PageProps<'/connect/[platform]'>['params'] }) {
  const { platform } = await params
  const p = platformById(platform)
  if (!p) {
    notFound()
  }

  return <ConnectFlow platformId={p.id} />
}

/** Same frame as the flow, so nothing jumps when the platform streams in. */
function Fallback() {
  return (
    <OnboardingShell
      step="connect"
      demo
      band="Connect"
      lead="Connecting your store."
      rest="Loading the platform…"
    >
      <div className="h-[420px] animate-pulse rounded-[24px] border border-line bg-white motion-reduce:animate-none" />
    </OnboardingShell>
  )
}

export default function ConnectPlatformPage({ params }: PageProps<'/connect/[platform]'>) {
  return (
    <Suspense fallback={<Fallback />}>
      <Flow params={params} />
    </Suspense>
  )
}
