// ABOUTME: Tests for Fleet Hunt's simulator: games played by bots always end, the same seed gives the same numbers,
// ABOUTME: and the win shares add up. Kept to a few dozen games so `npm test` stays quick; the big runs are `npm run sim:fleet-hunt`.
import { describe, expect, it } from 'vitest'
import { seededRandom } from '../../engine/seededRandom'
import type { BotKind } from './bots'
import { lastPossibleRound } from './rules'
import { minutesAtNormalPace, playGame, simulate } from './sim'

describe('playGame', () => {
  it('ends every game by the last possible round with a full finishing order, at 2 to 8 players', () => {
    const kinds: BotKind[] = ['hunter', 'runner', 'searcher', 'dodger']
    for (let players = 2; players <= 8; players++) {
      const bots = Array.from({ length: players }, (_, seat) => kinds[seat % kinds.length])
      for (let seed = 0; seed < 4; seed++) {
        const result = playGame(bots, seededRandom(`end-${players}-${seed}`))
        expect(result.rounds).toBeGreaterThanOrEqual(1)
        expect(result.rounds).toBeLessThanOrEqual(lastPossibleRound())
        expect(result.order.flat()).toHaveLength(players)
        expect(result.winners.length).toBeGreaterThanOrEqual(1)
      }
    }
  })

  it('ends even when nobody ever fires: the rings and the storm sink the dodgers', () => {
    const result = playGame(['dodger', 'dodger', 'dodger'], seededRandom('calm'))
    expect(result.stormed).toBe(true)
    expect(result.rounds).toBe(lastPossibleRound())
    expect(result.winners).toEqual([0, 1, 2])
  })
})

describe('simulate', () => {
  it('gives the same numbers for the same options, and different games for another seed', () => {
    const options = { games: 12, bots: ['hunter', 'runner', 'searcher'] as BotKind[], seed: 'again' }
    expect(simulate(options)).toEqual(simulate(options))
    expect(simulate({ ...options, seed: 'other' })).not.toEqual(simulate(options))
  })

  it('hands out exactly one win a game, split when it is shared', () => {
    const stats = simulate({ games: 12, bots: ['hunter', 'hunter', 'searcher'], seed: 'share' })
    expect(stats.winRate.hunter! * 2 + stats.winRate.searcher!).toBeCloseTo(1)
    expect(stats.rounds.median).toBeLessThanOrEqual(stats.rounds.p90)
    expect(stats.rounds.p90).toBeLessThanOrEqual(stats.rounds.max)
  })
})

describe('minutesAtNormalPace', () => {
  it('counts placement, then 20 s a round and the summary allowance', () => {
    expect(minutesAtNormalPace(9)).toBe(5)
  })
})
