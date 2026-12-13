// ABOUTME: The words and marks Fleet Hunt's phone screen shows: tile names, action names, what a tile of an opponent's grid
// ABOUTME: is known to hold, and each round's news, private and public. Built from one captain's view, never the full state.
import type { PlayerId } from '../types'
import type { Action, Intel, PlayerView, Quarter, RoundSummary, Sighting, Tile } from './rules'

export const QUARTER_NAMES: Record<Quarter, string> = { nw: 'north-west', ne: 'north-east', sw: 'south-west', se: 'south-east' }

/** Rounds a mark stays on an opponent's grid. It is drawn faded in its last round, because the ship has had time to move. */
export const MARK_ROUNDS = 2

/** "Row 3, column 4", counting from 1 at the top left of the full grid. */
export function tileName(tile: Tile): string {
  return `Row ${tile.row + 1}, column ${tile.col + 1}`
}

export function agoText(rounds: number): string {
  if (rounds <= 0) return 'this round'
  return rounds === 1 ? 'last round' : `${rounds} rounds ago`
}

export function hpText(hp: number): string {
  return `${hp} HP`
}

/** An action in a few words: "Wide net on KaliBear", "Move 2 steps", "Hold". No action is a hold. */
export function actionText(action: Action | null, names: Record<PlayerId, string>): string {
  if (!action || action.type === 'hold') return 'Hold'
  if (action.type === 'move') return `Move ${action.path.length} ${action.path.length === 1 ? 'step' : 'steps'}`
  return `${action.type === 'precision' ? 'Precision' : 'Wide net'} on ${names[action.target] ?? 'Player'}`
}

/** hit: a precision shot found the ship on this tile. area: a wide net over this tile found it somewhere under the net. miss: nothing here. */
export interface TileMark {
  kind: 'hit' | 'area' | 'miss'
  /** Rounds since the shot. */
  age: number
}

function tileKey(tile: Tile): string {
  return `${tile.row},${tile.col}`
}

const MARK_RANK: Record<TileMark['kind'], number> = { hit: 3, area: 2, miss: 1 }

/**
 * What this captain's own recent shots say about each tile of one opponent's grid, by "row,col". The newest shot wins
 * a tile; between shots of the same round, a hit beats an area and an area beats a miss.
 */
export function tileMarks(intel: Intel, round: number): Map<string, TileMark> {
  const marks = new Map<string, TileMark>()
  for (const shot of intel.shots) {
    const age = round - shot.round
    if (age > MARK_ROUNDS) continue
    const kind: TileMark['kind'] = !shot.hit ? 'miss' : shot.shot === 'precision' ? 'hit' : 'area'
    for (const tile of shot.tiles) {
      const before = marks.get(tileKey(tile))
      if (!before || age < before.age || (age === before.age && MARK_RANK[kind] > MARK_RANK[before.kind])) marks.set(tileKey(tile), { kind, age })
    }
  }
  return marks
}

export function markAt(marks: Map<string, TileMark>, tile: Tile): TileMark | undefined {
  return marks.get(tileKey(tile))
}

/** The latest quarter this opponent was seen in, while it is recent enough to draw. */
export function recentSighting(intel: Intel, round: number): Sighting | null {
  const recent = intel.sightings.filter((sighting) => round - sighting.round <= MARK_ROUNDS)
  return recent.length > 0 ? recent.reduce((latest, sighting) => (sighting.round >= latest.round ? sighting : latest)) : null
}

/** What a mark means, for a tile's spoken label: "miss 2 rounds ago". */
export function markText(mark: TileMark): string {
  const what = mark.kind === 'hit' ? 'hit here' : mark.kind === 'area' ? 'hit somewhere in this net' : 'miss'
  return `${what} ${agoText(mark.age)}`
}

function nameList(names: string[]): string {
  return names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}

/** Who hit this captain in a round and from where, or null when nobody did. */
export function hitsOnMe(view: PlayerView, round: number, names: Record<PlayerId, string>): { who: string; damage: number; from: string } | null {
  const hits = view.hitsTaken.filter((hit) => hit.round === round)
  if (hits.length === 0) return null
  const quarters = hits.map((hit) => {
    const seen = view.intel[hit.by]?.sightings.find((sighting) => sighting.round === round && sighting.source === 'hit')
    return seen ? QUARTER_NAMES[seen.quarter] : 'unknown'
  })
  return {
    who: nameList(hits.map((hit) => names[hit.by] ?? 'Player')),
    damage: hits.reduce((sum, hit) => sum + hit.damage, 0),
    from: hits.length === 1 ? `From their ${quarters[0]} quarter` : `From quarters: ${quarters.join(', ')}`,
  }
}

/** How this captain's own action went in a round: what it was, and for a shot whether it found the ship. */
export function myActionResult(view: PlayerView, round: number, names: Record<PlayerId, string>): { did: string; result?: string } {
  const action = view.myAction
  const did = actionText(action, names)
  if (!action) return { did, result: 'No action in time' }
  if (action.type !== 'precision' && action.type !== 'wide-net') return { did }
  const report = view.intel[action.target]?.shots.find((shot) => shot.round === round)
  if (!report) return { did }
  if (!report.hit) return { did, result: 'Miss' }
  return { did, result: action.type === 'precision' ? 'Hit: 2 damage' : 'Hit: 1 damage, somewhere under the net' }
}

/** A round's public news, one line each, in the order it happened: hit points lost, sinkings, the flare, the ring, the storm. */
export function roundNews(summary: RoundSummary, view: PlayerView, names: Record<PlayerId, string>): string[] {
  const name = (player: PlayerId) => (player === view.me ? 'You' : (names[player] ?? 'Player'))
  const lines: string[] = []
  for (const player of view.players) {
    const lost = summary.hpLost[player]
    if (!lost) continue
    lines.push(summary.sunk.includes(player) ? `${name(player)} lost ${hpText(lost)} and sank` : `${name(player)} lost ${hpText(lost)}`)
  }
  if (lines.length === 0) lines.push('No ship lost any HP')
  if (summary.flare) {
    const who = summary.flare.player === view.me ? 'you are' : `${name(summary.flare.player)} is`
    lines.push(`Flare: ${who} in the ${QUARTER_NAMES[summary.flare.quarter]} quarter`)
  }
  if (summary.shrunkTo) lines.push(`The ring closed: every grid is ${summary.shrunkTo}x${summary.shrunkTo}. No more wide nets`)
  if (summary.storm) lines.push('Storm: every ship afloat loses 1 HP each round')
  return lines
}
