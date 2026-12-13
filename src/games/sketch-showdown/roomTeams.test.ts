// ABOUTME: Tests for Sketch Showdown room teams: bots always form their own team, people split evenly at random otherwise,
// ABOUTME: sizes the game can't play are refused with a reason, 2 or 3 people get a bot team, and bot teams solve more often and sooner when sharp.
import { describe, expect, it } from 'vitest'
import { seededRandom } from '../../engine/seededRandom'
import { botFor } from '../room/bots'
import { botRacePlan, lineUp, playsBots, splitTeams, withBotTeam } from './roomTeams'

const people = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`)

describe('Sketch Showdown room teams', () => {
  it('puts the people against the bots', () => {
    const split = splitTeams(['p1', 'p2', 'bot-casual-1', 'bot-casual-2'], seededRandom('a'))
    expect(split).toEqual({ teams: [expect.arrayContaining(['p1', 'p2']), ['bot-casual-1', 'bot-casual-2']] })
  })

  it('refuses a single bot, and too few or too many people for a bot game', () => {
    expect('problem' in splitTeams(['p1', 'p2', 'p3', 'bot-sharp-1'], Math.random)).toBe(true)
    expect('problem' in splitTeams(['p1', 'bot-sharp-1', 'bot-sharp-2'], Math.random)).toBe(true)
    expect('problem' in splitTeams([...people(6), 'bot-sharp-1', 'bot-sharp-2'], Math.random)).toBe(true)
  })

  it('splits people into two teams, the bigger half first, everyone once', () => {
    const split = splitTeams(people(5), seededRandom('b'))
    if (!('teams' in split)) throw new Error(split.problem)
    expect(split.teams.map((team) => team.length)).toEqual([3, 2])
    expect([...split.teams[0], ...split.teams[1]].sort()).toEqual(people(5))
  })

  it('refuses fewer than 4 or more than 10 people without bots', () => {
    expect('problem' in splitTeams(people(3), Math.random)).toBe(true)
    expect('problem' in splitTeams(people(11), Math.random)).toBe(true)
  })

  it('gives 2 or 3 people with no bots a team of 2 casual bots, and leaves other line-ups alone', () => {
    for (const count of [2, 3]) {
      const players = withBotTeam(people(count), seededRandom('c'))
      const bots = players.filter((id) => botFor(id))
      expect(bots).toHaveLength(2)
      expect(bots.every((id) => botFor(id)!.skill === 'casual')).toBe(true)
      expect('teams' in splitTeams(players, seededRandom('d'))).toBe(true)
    }
    expect(withBotTeam(people(1), Math.random)).toEqual(people(1))
    expect(withBotTeam(people(4), Math.random)).toEqual(people(4))
    expect(withBotTeam(['p1', 'p2', 'bot-sharp-1'], Math.random)).toEqual(['p1', 'p2', 'bot-sharp-1'])
  })

  it('sharp bot teams solve more often and sooner than casual ones', () => {
    const plans = (skill: 'sharp' | 'casual') => {
      const random = seededRandom(skill)
      return Array.from({ length: 400 }, () => botRacePlan(skill, random))
    }
    const solved = (list: ReturnType<typeof plans>) => list.filter((plan) => plan.solves).length
    const meanShare = (list: ReturnType<typeof plans>) => list.reduce((sum, plan) => sum + plan.share, 0) / list.length
    expect(solved(plans('sharp'))).toBeGreaterThan(solved(plans('casual')))
    expect(meanShare(plans('sharp'))).toBeLessThan(meanShare(plans('casual')))
    for (const plan of plans('casual')) expect(plan.share > 0 && plan.share < 1).toBe(true)
  })
})

describe('Sketch Showdown line-up for the roster', () => {
  const names = { p1: 'Ana', p2: 'Bo', p3: 'Cy', p4: 'Di', p5: 'Eli', p6: 'Flo' }

  it('uses the picks when there are no bots and enough people', () => {
    expect(lineUp(people(5), [], { p1: 1, p2: 0, p3: 1, p4: 0, p5: 1 }, names, Math.random)).toEqual({ teams: [['p2', 'p4'], ['p1', 'p3', 'p5']] })
  })

  it('refuses picks that leave a team too small, or someone without a team', () => {
    expect(lineUp(people(4), [], { p1: 0, p2: 0, p3: 0, p4: 1 }, names, Math.random)).toEqual({ problem: 'Crayons needs at least 2 players.' })
    expect(lineUp(people(4), [], { p1: 0, p2: 0, p3: 1 }, names, Math.random)).toEqual({ problem: 'Di needs a team.' })
  })

  it('ignores the picks against bots: the people are one team and the bots the other', () => {
    const bots = ['bot-sharp-1', 'bot-sharp-2']
    expect(playsBots(people(4), bots)).toBe(true)
    const split = lineUp(people(4), bots, { p1: 0, p2: 0, p3: 1, p4: 1 }, names, seededRandom('e'))
    expect(split).toEqual({ teams: [expect.arrayContaining(people(4)), bots] })
  })

  it('keeps the bot game messages', () => {
    expect(lineUp(people(4), ['bot-sharp-1'], {}, names, Math.random)).toEqual(splitTeams([...people(4), 'bot-sharp-1'], Math.random))
    expect(lineUp(people(6), ['bot-sharp-1', 'bot-sharp-2'], {}, names, Math.random)).toEqual({
      problem: 'Playing the bots allows at most 5 people. Pick no bots to split into two teams.',
    })
  })

  it('gives 2 or 3 people a bot team whatever the picks, and refuses 1 person or more than 10', () => {
    expect(playsBots(people(3), [])).toBe(true)
    const split = lineUp(people(3), [], {}, names, seededRandom('f'))
    if (!('teams' in split)) throw new Error(split.problem)
    expect(split.teams[0].sort()).toEqual(people(3))
    expect(split.teams[1].every((id) => botFor(id))).toBe(true)
    expect(lineUp(people(1), [], {}, names, Math.random)).toEqual({ problem: 'Two teams need at least 4 people, or add bots.' })
    expect(lineUp(people(11), [], {}, names, Math.random)).toEqual({ problem: 'Two teams allow at most 10 people.' })
    expect(playsBots(people(4), [])).toBe(false)
  })
})
