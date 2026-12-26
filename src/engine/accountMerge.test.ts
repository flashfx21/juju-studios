// ABOUTME: Tests for planning an account merge: what moves, what stays, and the points that go with it.
// ABOUTME: Run with `npm test`.
import { describe, expect, it } from 'vitest'
import { planMerge } from './accountMerge'
import { NO_RESETS } from './leaderboard'

const game = (id: string, at: number, players: Record<string, number>) => ({
  id,
  game: 'dibs',
  at,
  players: Object.fromEntries(Object.entries(players).map(([uid, points], i) => [uid, { place: i + 1, points }])),
})
const change = (id: string, uid: string, points: number, at: number) => ({ id, uid, points, at, reason: 'test' })

describe('planMerge', () => {
  const games = [game('g1', 100, { spare: 40, bo: 30 }), game('g2', 200, { keep: 40, bo: 30 }), game('g3', 300, { spare: 20, keep: 10 }), game('g4', 400, { spare: 10 })]
  const changes = [change('a1', 'spare', 15, 150), change('a2', 'keep', 5, 150), change('a3', 'spare', -5, 350)]

  it("moves the spare's games and score changes, and adds up their points", () => {
    expect(planMerge(games, changes, NO_RESETS, 'spare', 'keep')).toEqual({ games: ['g1', 'g4'], shared: ['g3'], adjustments: ['a1', 'a3'], points: 40 + 10 + 15 - 5 })
  })

  it("lists a game both accounts played apart, with none of the spare's points from it", () => {
    expect(planMerge(games, changes, NO_RESETS, 'spare', 'keep').shared).toEqual(['g3'])
  })

  it("leaves what was wiped by the spare's own reset or a new season", () => {
    const own = planMerge(games, changes, { everyone: 0, players: { spare: 320 } }, 'spare', 'keep')
    expect(own).toEqual({ games: ['g4'], shared: [], adjustments: ['a3'], points: 5 })
    const season = planMerge(games, changes, { everyone: 360, players: {} }, 'spare', 'keep')
    expect(season).toEqual({ games: ['g4'], shared: [], adjustments: [], points: 10 })
  })

  it('moves nothing for an account with no games', () => {
    expect(planMerge(games, changes, NO_RESETS, 'nobody', 'keep')).toEqual({ games: [], shared: [], adjustments: [], points: 0 })
  })
})
