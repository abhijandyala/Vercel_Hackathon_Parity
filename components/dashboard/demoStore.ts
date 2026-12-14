'use client'

import { defaultSetup } from '@/components/setup/options'
import { DEMO_STORE } from '@/lib/dashboard/demoData'
import { platformById } from '@/lib/onboarding/platforms'
import { getWorkspace, setDemoData, setSetup, upsertConnection } from '@/lib/onboarding/workspace'

const DAY = 24 * 60 * 60 * 1000

/**
 * "Use demo store": a demo Shopify connection, the default setup, and the dashboard's labeled
 * sample data, all in this browser. Nothing is sent anywhere.
 */
export function startDemoStore() {
  const ws = getWorkspace()
  const now = new Date()
  if (!ws.connections.some((c) => c.platform === 'shopify' && c.status === 'connected')) {
    upsertConnection({
      platform: 'shopify',
      status: 'connected',
      displayName: DEMO_STORE.name,
      reads: platformById('shopify')?.reads ?? [],
      connectedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + 180 * DAY).toISOString(),
      demo: true,
    })
  }
  if (!ws.setup?.startedAt) {
    setSetup({ ...(ws.setup ?? defaultSetup()), startedAt: now.toISOString() })
  }
  setDemoData(true)
}
