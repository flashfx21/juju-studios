// ABOUTME: Sketch Showdown teams in a room, and how a bot team plays: bots can't draw, so they always make a team of their own,
// ABOUTME: and with no bots the people play on the teams the room picked (2 or 3 people get a bot team). A bot team solves at a moment set by its skill.
import type { BotSkill } from '../room/bots'
import { botFor, botIds, shuffledBotOrder } from '../room/bots'
import { pickedTeams, teamsProblem, type TeamPicks, type TeamSizes } from '../room/teamPicks'
import type { PlayerId } from '../types'
import { MAX_TEAM_SIZE, MIN_TEAM_SIZE } from './rules'
import { TEAM_LOOKS } from './teams'

export const TEAM_SIZES: TeamSizes = { min: MIN_TEAM_SIZE, max: MAX_TEAM_SIZE }

export type TeamSplit = { teams: [PlayerId[], PlayerId[]] } | { problem: string }

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/** People against bots when there are bots; otherwise the people split at random, the bigger half first. */
export function splitTeams(players: readonly PlayerId[], random: () => number): TeamSplit {
  const bots = players.filter((id) => botFor(id))
  const people = shuffled(
    players.filter((id) => !botFor(id)),
    random,
  )
  if (bots.length > 0) {
    if (bots.length < MIN_TEAM_SIZE) return { problem: `Bots play as their own team, so pick ${MIN_TEAM_SIZE} or more bots, or none.` }
    if (people.length < MIN_TEAM_SIZE) return { problem: `Playing the bots needs at least ${MIN_TEAM_SIZE} people.` }
    if (people.length > MAX_TEAM_SIZE) return { problem: `Playing the bots allows at most ${MAX_TEAM_SIZE} people. Pick no bots to split into two teams.` }
    return { teams: [people, bots] }
  }
  if (people.length < MIN_TEAM_SIZE * 2) return { problem: `Two teams need at least ${MIN_TEAM_SIZE * 2} people, or add bots.` }
  if (people.length > MAX_TEAM_SIZE * 2) return { problem: `Two teams allow at most ${MAX_TEAM_SIZE * 2} people.` }
  const half = Math.ceil(people.length / 2)
  return { teams: [people.slice(0, half), people.slice(half)] }
}

/**
 * The players to start with: as chosen, except that too few people for two teams (and no bots) get a casual bot team,
 * so 2 or 3 people can still play.
 */
export function withBotTeam(players: readonly PlayerId[], random: () => number): PlayerId[] {
  const people = players.filter((id) => !botFor(id))
  if (people.length !== players.length || people.length < MIN_TEAM_SIZE || people.length >= MIN_TEAM_SIZE * 2) return [...players]
  return [...players, ...botIds(MIN_TEAM_SIZE, 'casual', shuffledBotOrder('casual', random))]
}

/** How a bot team does in one race: whether it gets the clue, and how far through the race (0 to 1) it does. */
export interface BotRacePlan {
  solves: boolean
  share: number
}

/** Sharp bot teams solve more often and sooner. */
export function botRacePlan(skill: BotSkill, random: () => number): BotRacePlan {
  const [chance, earliest, latest] = skill === 'sharp' ? [0.75, 0.25, 0.65] : [0.5, 0.45, 0.9]
  const solves = random() < chance
  return { solves, share: earliest + (latest - earliest) * random() }
}

/** Why nobody picks a team once the host chooses bots, in the waiting room's words. */
export const BOT_TEAM_NOTE = "Bots can't draw, so they play as their own team: everyone here plays the bots. With no bots, teams can be picked."

/** Why nobody picks a team while too few people are in the room. */
export const FEW_PEOPLE_NOTE = `Fewer than ${MIN_TEAM_SIZE * 2} people play a team of bots (2 bots join 2 or 3 people). Teams can be picked with ${MIN_TEAM_SIZE * 2} or more people.`

/**
 * People against bots: the host chose bots, or there are too few people for two teams (2 or 3 get a bot team).
 * Nobody picks a team then.
 */
export function playsBots(people: readonly PlayerId[], bots: readonly PlayerId[]): boolean {
  return bots.length > 0 || people.length < MIN_TEAM_SIZE * 2
}

/**
 * The two teams to show on the roster. Against bots, or with more people than two teams hold, the split and its messages
 * are splitTeams' own; otherwise the teams are the room's picks, refused with a reason while they don't fit the game.
 */
export function lineUp(
  people: readonly PlayerId[],
  bots: readonly PlayerId[],
  picks: TeamPicks,
  names: Readonly<Record<PlayerId, string>>,
  random: () => number,
): TeamSplit {
  if (playsBots(people, bots) || people.length > MAX_TEAM_SIZE * 2) return splitTeams(withBotTeam([...people, ...bots], random), random)
  const picked = pickedTeams(picks, people)
  const problem = teamsProblem(picked, TEAM_SIZES, [TEAM_LOOKS[0].name, TEAM_LOOKS[1].name], names)
  return problem ? { problem } : { teams: picked.teams }
}
