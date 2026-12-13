import { describe, expect, it } from 'vitest'
import { checkBoardWriter } from './board-inbound'

const env = { PARITY_BOARD_ACTORS_P1: 'vercel:user:u_p1', PARITY_BOARD_ACTORS_P2: ' vercel:user:u_p2 , vercel:project:prj_x:production+checker ' }

describe('checkBoardWriter', () => {
  it('ignores the Board entirely when no actors are configured', () => {
    expect(checkBoardWriter('vercel:user:u_p2', 2, {})).toBe('board_inbound_disabled')
  })

  it('accepts a listed actor only for the owner it is listed under', () => {
    expect(checkBoardWriter('vercel:user:u_p2', 2, env)).toBe('allowed')
    expect(checkBoardWriter('vercel:project:prj_x:production+checker', 2, env)).toBe('allowed')
    expect(checkBoardWriter('vercel:user:u_p2', 1, env)).toBe('actor_not_allowed') // P2 cannot write a decision
    expect(checkBoardWriter('vercel:user:u_p1', 1, env)).toBe('allowed')
  })

  it('rejects unknown actors, a missing actor and owner 3', () => {
    expect(checkBoardWriter('vercel:user:u_stranger', 2, env)).toBe('actor_not_allowed')
    expect(checkBoardWriter(undefined, 2, env)).toBe('actor_not_allowed')
    expect(checkBoardWriter('vercel:user:u_p1', 3, env)).toBe('actor_not_allowed')
  })
})
