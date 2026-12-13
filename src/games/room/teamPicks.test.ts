// ABOUTME: Tests for a room's two teams before a team game: reading picks, newcomers and leavers, the random split and shuffle,
// ABOUTME: moving a player across, the messages when teams don't fit the game's sizes, and who left a roster.
import { describe, expect, it } from 'vitest'
import { seededRandom } from '../../engine/seededRandom'
import { leftSinceRoster, movedAcross, pickedTeams, placeUnassigned, rosterTeamOf, shuffledTeams, teamsProblem, type TeamPicks } from './teamPicks'

const people = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`)
const SIZES = { min: 2, max: 5 }
const TEAM_NAMES = ['Pencils', 'Crayons'] as const
const NAMES = { p1: 'Ana', p2: 'Bo', p3: 'Cy', p4: 'Di', p5: 'Eli' }
const problem = (picks: TeamPicks, inRoom: string[]) => teamsProblem(pickedTeams(picks, inRoom), SIZES, TEAM_NAMES, NAMES)

describe('reading the picks', () => {
  it('lists each team in room order, with people who have no team yet', () => {
    expect(pickedTeams({ p3: 0, p1: 0, p2: 1 }, people(4))).toEqual({ teams: [['p1', 'p3'], ['p2']], unassigned: ['p4'] })
  })

  it('leaves out someone who left the room, and a newcomer starts with no team', () => {
    const picks: TeamPicks = { p1: 0, p2: 1, p3: 0, p4: 1 }
    expect(pickedTeams(picks, ['p1', 'p2', 'p4', 'p5'])).toEqual({ teams: [['p1'], ['p2', 'p4']], unassigned: ['p5'] })
  })

  it('reads a garbled pick as no team', () => {
    expect(pickedTeams({ p1: 2 } as unknown as TeamPicks, ['p1']).unassigned).toEqual(['p1'])
  })
})

describe('the random split', () => {
  it('splits everyone once into two even teams, the first team taking the extra player', () => {
    for (const count of [4, 5, 6, 7, 10]) {
      const { teams, unassigned } = pickedTeams(shuffledTeams(people(count), seededRandom(`split-${count}`)), people(count))
      expect(unassigned).toEqual([])
      expect(teams.map((team) => team.length)).toEqual([Math.ceil(count / 2), Math.floor(count / 2)])
      expect([...teams[0], ...teams[1]].sort()).toEqual(people(count).sort())
    }
  })

  it('gives the same teams for the same seed and other teams when shuffled again', () => {
    const first = shuffledTeams(people(8), seededRandom('a'))
    expect(shuffledTeams(people(8), seededRandom('a'))).toEqual(first)
    const seeds = ['b', 'c', 'd', 'e', 'f']
    expect(seeds.some((seed) => JSON.stringify(shuffledTeams(people(8), seededRandom(seed))) !== JSON.stringify(first))).toBe(true)
  })

  it('puts a newcomer on the smaller team and leaves everyone else where they were', () => {
    const picks: TeamPicks = { p1: 0, p2: 0, p3: 0, p4: 1, p5: 1 }
    expect(placeUnassigned(picks, [...people(5), 'late'], seededRandom('n'))).toEqual({ ...picks, late: 1 })
  })

  it('puts a newcomer on the first team when the teams are level', () => {
    expect(placeUnassigned({ p1: 0, p2: 1 }, ['p1', 'p2', 'late'], seededRandom('n')).late).toBe(0)
  })

  it('drops someone who left, and evens the teams out with the next newcomers', () => {
    const picks: TeamPicks = { p1: 0, p2: 0, p3: 1, p4: 1 }
    const placed = placeUnassigned(picks, ['p1', 'p2', 'p3', 'x', 'y'], seededRandom('n'))
    expect(Object.keys(placed).sort()).toEqual(['p1', 'p2', 'p3', 'x', 'y'])
    const { teams } = pickedTeams(placed, ['p1', 'p2', 'p3', 'x', 'y'])
    expect(teams.map((team) => team.length)).toEqual([3, 2])
    expect(placed).toMatchObject({ p1: 0, p2: 0, p3: 1 })
  })
})

describe('moving a player', () => {
  it('moves them to the other team and back', () => {
    const picks: TeamPicks = { p1: 0, p2: 1 }
    expect(movedAcross(picks, 'p1')).toEqual({ p1: 1, p2: 1 })
    expect(movedAcross(movedAcross(picks, 'p1'), 'p1')).toEqual(picks)
    expect(picks).toEqual({ p1: 0, p2: 1 })
  })
})

describe('whether the teams can play', () => {
  it('accepts teams within the sizes, uneven ones too', () => {
    expect(problem({ p1: 0, p2: 0, p3: 0, p4: 1, p5: 1 }, people(5))).toBeNull()
  })

  it('names the team that is too small', () => {
    expect(problem({ p1: 0, p2: 0, p3: 0, p4: 1 }, people(4))).toBe('Crayons needs at least 2 players.')
    expect(problem({ p1: 1, p2: 1, p3: 1, p4: 1 }, people(4))).toBe('Pencils needs at least 2 players.')
  })

  it('names the team that is too big', () => {
    const picks = Object.fromEntries(people(8).map((id, i) => [id, i < 6 ? 0 : 1])) as TeamPicks
    expect(problem(picks, people(8))).toBe('Pencils can have at most 5 players.')
  })

  it('says who still needs a team, before anything about sizes', () => {
    expect(problem({ p1: 0, p2: 0, p3: 1 }, people(4))).toBe('Di needs a team.')
    expect(problem({ p1: 0 }, people(4))).toBe('3 players still need a team.')
  })

  it('stops being playable when a leaver takes a team under the smallest size', () => {
    const picks: TeamPicks = { p1: 0, p2: 0, p3: 1, p4: 1 }
    expect(problem(picks, people(4))).toBeNull()
    expect(problem(picks, people(3))).toBe('Crayons needs at least 2 players.')
  })
})

describe('the roster', () => {
  const roster: [string[], string[]] = [['p1', 'p2'], ['bot-casual-1', 'bot-casual-2']]

  it('finds a player on either team, and nobody for a newcomer', () => {
    expect(rosterTeamOf(roster, 'p2')).toBe(0)
    expect(rosterTeamOf(roster, 'bot-casual-1')).toBe(1)
    expect(rosterTeamOf(roster, 'late')).toBeNull()
  })

  it('lists people who left since it went up, never bots', () => {
    expect(leftSinceRoster(roster, ['p1', 'p2', 'late'])).toEqual([])
    expect(leftSinceRoster(roster, ['p1'])).toEqual(['p2'])
  })
})
