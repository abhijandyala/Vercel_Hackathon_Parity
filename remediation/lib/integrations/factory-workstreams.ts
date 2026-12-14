/**
 * Starts a Factory Workstream through the Sessions API (docs.factory.com/api-reference/sessions.md,
 * "Start a workstream", read 2026-12-13): `POST https://api.factory.ai/api/v0/sessions/workstreams`
 * with `Authorization: Bearer <Factory API key>` and `{ target: { kind: 'environment', environmentId },
 * title, brief }`. The orchestrator runs at High autonomy and starts its own agents.
 * Auth: FACTORY_API_KEY. Target: FACTORY_WORKSTREAM_ENVIRONMENT_ID.
 */
import { failFromResponse, requireEnv } from './env'

export const FACTORY_API = 'https://api.factory.ai'

export type StartedWorkstream = { sessionId: string; url: string }

export async function startWorkstream(title: string, brief: string, fetchImpl: typeof fetch = fetch): Promise<StartedWorkstream> {
  const res = await fetchImpl(`${FACTORY_API}/api/v0/sessions/workstreams`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${requireEnv('FACTORY_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      target: { kind: 'environment', environmentId: requireEnv('FACTORY_WORKSTREAM_ENVIRONMENT_ID') },
      title,
      brief,
    }),
    signal: AbortSignal.timeout(30_000),
  })
  if (!res.ok) await failFromResponse('factory-workstreams', res)
  // 201 { sessionId, computerId, messageId }
  const body = (await res.json()) as { sessionId?: unknown }
  const sessionId = typeof body.sessionId === 'string' ? body.sessionId : ''
  if (!sessionId) throw new Error('factory-workstreams: the response named no session id')
  return { sessionId, url: `https://app.factory.ai/sessions/${sessionId}` }
}
