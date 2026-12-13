import type { NextConfig } from 'next'
import { withWorkflow } from 'workflow/next'

const nextConfig: NextConfig = {
  // Keep `next dev` from writing managed blocks into AGENTS.md (docs: next-config-js/agentRules, agentUpgrade).
  agentRules: false,
  experimental: { agentUpgrade: false },
}

export default withWorkflow(nextConfig)
