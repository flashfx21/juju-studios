// ABOUTME: Two teams in a room before a team game starts: who is on which from the room's picks, placing people at random,
// ABOUTME: moving a player across, and whether the teams fit the game's sizes (with the message shown when they don't).
import type { PlayerId } from '../types'
import { botFor } from './bots'

export type TeamIndex = 0 | 1
export const TEAM_INDEXES: readonly TeamIndex[] = [0, 1]

/** Each player's team, by player id. Someone with no entry has no team yet. */
export type TeamPicks = Readonly<Record<PlayerId, TeamIndex>>

export type TwoTeams = [PlayerId[], PlayerId[]]

/** How a team shows on screen: its name, its color with the text color on it, and a badge shape so color is never the only signal. */
export interface TeamLook {
  name: string
  color: string
  ink: string
  badge: string
}

/** The fewest and most players a game allows on one team. */
export interface TeamSizes {
  min: number
  max: number
}

export interface PickedTeams {
  teams: TwoTeams
  /** People in the room with no team yet. */
  unassigned: PlayerId[]
}

/** Who is on each team, in the order of `people`. Picks for anyone not in `people` are left out: they are no longer in the room. */
export function pickedTeams(picks: TeamPicks, people: readonly PlayerId[]): PickedTeams {
  const teams: TwoTeams = [[], []]
  const unassigned: PlayerId[] = []
  for (const id of people) {
    const team = picks[id]
    if (team === 0 || team === 1) teams[team].push(id)
    else unassigned.push(id)
  }
  return { teams, unassigned }
}

/**
 * Everyone with no team joins the smaller team (the first team when level), taken in a random order.
 * People who have a team keep it; picks for anyone who left are dropped.
 */
export function placeUnassigned(picks: TeamPicks, people: readonly PlayerId[], random: () => number): Record<PlayerId, TeamIndex> {
  const { teams, unassigned } = pickedTeams(picks, people)
  const waiting = [...unassigned]
  for (let i = waiting.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[waiting[i], waiting[j]] = [waiting[j], waiting[i]]
  }
  for (const id of waiting) teams[teams[1].length < teams[0].length ? 1 : 0].push(id)
  const placed: Record<PlayerId, TeamIndex> = {}
  for (const team of TEAM_INDEXES) for (const id of teams[team]) placed[id] = team
  return placed
}

/** Everyone split at random into two teams as even as they can be, the first team taking the extra player. */
export function shuffledTeams(people: readonly PlayerId[], random: () => number): Record<PlayerId, TeamIndex> {
  return placeUnassigned({}, people, random)
}

/** The picks with one player moved to the other team. */
export function movedAcross(picks: TeamPicks, player: PlayerId): Record<PlayerId, TeamIndex> {
  return { ...picks, [player]: picks[player] === 0 ? 1 : 0 }
}

/** Why these teams can't play, in words for the waiting room, or null when they can. */
export function teamsProblem(
  { teams, unassigned }: PickedTeams,
  sizes: TeamSizes,
  teamNames: readonly [string, string],
  playerNames: Readonly<Record<PlayerId, string>>,
): string | null {
  if (unassigned.length === 1) return `${playerNames[unassigned[0]] ?? 'One player'} needs a team.`
  if (unassigned.length > 1) return `${unassigned.length} players still need a team.`
  for (const team of TEAM_INDEXES) {
    if (teams[team].length < sizes.min) return `${teamNames[team]} needs at least ${sizes.min} players.`
  }
  for (const team of TEAM_INDEXES) {
    if (teams[team].length > sizes.max) return `${teamNames[team]} can have at most ${sizes.max} players.`
  }
  return null
}

/** The team a player is on in a roster, or null when they are on neither. */
export function rosterTeamOf(roster: readonly [readonly PlayerId[], readonly PlayerId[]], player: PlayerId): TeamIndex | null {
  if (roster[0].includes(player)) return 0
  return roster[1].includes(player) ? 1 : null
}

/** People on the roster who have left the room since it went up. Bots never leave. */
export function leftSinceRoster(roster: readonly [readonly PlayerId[], readonly PlayerId[]], people: readonly PlayerId[]): PlayerId[] {
  return [...roster[0], ...roster[1]].filter((id) => !botFor(id) && !people.includes(id))
}
