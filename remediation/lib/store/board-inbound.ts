/**
 * Who may feed events in through the Board. A `parity-event@1` block is only trusted when its
 * message's verified author (`message.by.actor`) is listed for the owner the event claims:
 * `PARITY_BOARD_ACTORS_P1` / `PARITY_BOARD_ACTORS_P2`, comma-separated actor ids as the Board
 * reports them (e.g. `vercel:user:u_abc`, `vercel:project:prj_x:production+checker`).
 * With neither set, the Board is not an inbound transport at all (HTTP is the primary path).
 */
export type BoardWriterCheck = 'allowed' | 'board_inbound_disabled' | 'actor_not_allowed'

const list = (value: string | undefined) =>
  (value ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

export function checkBoardWriter(
  actor: string | undefined,
  owner: unknown,
  env: Record<string, string | undefined> = process.env,
): BoardWriterCheck {
  const p1 = list(env.PARITY_BOARD_ACTORS_P1)
  const p2 = list(env.PARITY_BOARD_ACTORS_P2)
  if (p1.length === 0 && p2.length === 0) return 'board_inbound_disabled'
  const allowed = owner === 1 ? p1 : owner === 2 ? p2 : []
  return actor && allowed.includes(actor) ? 'allowed' : 'actor_not_allowed'
}
