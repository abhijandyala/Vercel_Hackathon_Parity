/**
 * POST /api/mcp: Parity's optional MCP server (Streamable HTTP, stateless, JSON responses).
 * Auth: `Authorization: Bearer <PARITY_DEVACCESS_TOKEN>`; unset token denies everything.
 * Tools: parity_get_case, parity_list_evidence, parity_request_proposal (starts nothing).
 * GET/DELETE answer 405: no server-initiated stream, no sessions. See lib/devaccess/mcp.ts.
 */
import { handlePost, methodNotAllowed } from '@/lib/devaccess/mcp'
import { liveDeps } from '@/lib/devaccess/tools'

export async function POST(request: Request) {
  return handlePost(request, await liveDeps())
}

export const GET = methodNotAllowed
export const DELETE = methodNotAllowed
