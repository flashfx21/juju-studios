// ABOUTME: How Fleet Hunt bots play: each picks its placement and its action from one captain's phone view only, never the full
// ABOUTME: state, so a bot knows exactly what a player would. Four crude captains for the simulator. Pure, so tests can seed them.
import type { PlayerId } from '../types'
import { BOATS } from './boats'
import {
  GRID_SIZE,
  isOpen,
  MAX_SHRINKS,
  openTiles,
  pathTo,
  pushedIn,
  quarterOf,
  reachableTiles,
  sameTile,
  SHOT_DAMAGE,
  shotsAvailable,
  SHRINK_EVERY,
  shrinksDuringRound,
  stepsBetween,
  wideNetTiles,
  type Action,
  type PlayerView,
  type Tile,
} from './rules'

/**
 * searcher: fires at random, wide nets while it can. hunter: aims every shot at where its intel says a ship could be by the time shots land.
 * runner: a hunter that moves away the round after it is hit or shown by a flare. dodger: never fires, moves every round.
 * All four step off a ring that is about to close.
 */
export type BotKind = 'searcher' | 'hunter' | 'runner' | 'dodger'
export const BOT_KINDS: readonly BotKind[] = ['searcher', 'hunter', 'runner', 'dodger']

/** How likely the hunter thinks a ship is to stay where it is for a round, instead of moving. */
const STAY_CHANCE = 0.5

function pick<T>(items: readonly T[], random: () => number): T {
  return items[Math.floor(random() * items.length)]
}

/** One number per tile, for looking tiles up quickly. */
function tileKey(tile: Tile): number {
  return tile.row * GRID_SIZE + tile.col
}

function includesTile(tiles: readonly Tile[], tile: Tile): boolean {
  return tiles.some((other) => sameTile(other, tile))
}

/** Every open tile a ship on one of these tiles could be on after a move of up to `move` steps, staying put included. */
function spread(tiles: readonly Tile[], move: number, shrinks: number): Tile[] {
  return openTiles(shrinks).filter((tile) => tiles.some((from) => stepsBetween(from, tile) <= move))
}

/** Any tile of their own grid: bots place at random. */
export function botPlacement(view: PlayerView, random: () => number): Tile {
  return pick(openTiles(view.shrinks), random)
}

/**
 * Every tile an opponent's ship could be on right now, worked out from this captain's intel alone: round by round the ship
 * may have moved, each of the captain's shots rules tiles in (a hit) or out (a miss), a sighting narrows it to a quarter,
 * and a closing ring pushes it in.
 */
export function possibleTiles(view: PlayerView, opponent: PlayerId): Tile[] {
  const { move } = BOATS[view.ships[opponent].boat]
  const { shots, sightings } = view.intel[opponent]
  const finishedRounds = view.phase === 'choosing' ? view.round - 1 : view.round
  let possible = openTiles(0)
  for (let round = 1; round <= finishedRounds; round++) {
    const shrinks = shrinksDuringRound(round)
    possible = spread(possible, move, shrinks)
    for (const shot of shots) {
      if (shot.round === round) possible = possible.filter((tile) => includesTile(shot.tiles, tile) === shot.hit)
    }
    for (const sighting of sightings) {
      if (sighting.round === round) possible = possible.filter((tile) => quarterOf(tile) === sighting.quarter)
    }
    if (shrinksDuringRound(round + 1) > shrinks) {
      const pushed: Tile[] = []
      for (const tile of possible.map((from) => pushedIn(from, shrinks + 1))) {
        if (!includesTile(pushed, tile)) pushed.push(tile)
      }
      possible = pushed
    }
  }
  return possible
}

function opponentsAfloat(view: PlayerView): PlayerId[] {
  return view.players.filter((player) => player !== view.me && view.ships[player].sunkInRound === null)
}

/** A ring closes at the end of the round being chosen. */
function ringClosesThisRound(view: PlayerView): boolean {
  return view.round % SHRINK_EVERY === 0 && view.shrinks < MAX_SHRINKS
}

/** Where the ship can move to without ending the round on a closing tile. */
function safeMoves(view: PlayerView): Tile[] {
  const { move } = BOATS[view.ships[view.me].boat]
  const afterRound = ringClosesThisRound(view) ? view.shrinks + 1 : view.shrinks
  return reachableTiles(view.myTile!, move, view.shrinks).filter((tile) => isOpen(tile, afterRound))
}

function moveTo(view: PlayerView, to: Tile): Action {
  return { type: 'move', path: pathTo(view.myTile!, to) }
}

/** A move off a ring that closes at the end of this round, or null when the ship is already safe. */
function leaveClosingRing(view: PlayerView, random: () => number): Action | null {
  if (!ringClosesThisRound(view) || isOpen(view.myTile!, view.shrinks + 1)) return null
  const safe = safeMoves(view)
  return safe.length > 0 ? moveTo(view, pick(safe, random)) : null
}

/** A move of 2 in a straight line, which is what takes a ship out of a wide net centered on it. Null with nowhere to go. */
function runAway(view: PlayerView, random: () => number): Action | null {
  const from = view.myTile!
  const clear = safeMoves(view).filter((tile) => Math.max(Math.abs(tile.row - from.row), Math.abs(tile.col - from.col)) >= 2)
  return clear.length > 0 ? moveTo(view, pick(clear, random)) : null
}

/** Hit last round, or shown to everyone by last round's flare. */
function wasLocated(view: PlayerView): boolean {
  const lastRound = view.round - 1
  return (
    view.hitsTaken.some((hit) => hit.round === lastRound) ||
    view.summaries.some((summary) => summary.round === lastRound && summary.flare?.player === view.me)
  )
}

/** A shot at a random tile of a random opponent's grid: a wide net while the boat can fire one, a precision shot after. */
function searchAtRandom(view: PlayerView, random: () => number): Action {
  const targets = opponentsAfloat(view)
  if (targets.length === 0) return { type: 'hold' }
  const target = pick(targets, random)
  const tile = pick(openTiles(view.shrinks), random)
  const hasWideNet = shotsAvailable(view.ships[view.me].boat, view.shrinks).includes('wide-net')
  return hasWideNet ? { type: 'wide-net', target, center: tile } : { type: 'precision', target, tile }
}

/**
 * The shot expected to do the most damage. For each opponent the hunter weighs every tile: the ship either stayed where it
 * could be, or moved to anywhere within its reach (a leading shot). Damage past the ship's last hit point doesn't count.
 */
function huntingShot(view: PlayerView, random: () => number): Action {
  const tiles = openTiles(view.shrinks)
  let best: Action[] = []
  let bestDamage = 0
  const consider = (action: Action, damage: number) => {
    if (damage > bestDamage + 1e-9) best = []
    if (damage >= bestDamage - 1e-9) {
      best.push(action)
      bestDamage = Math.max(bestDamage, damage)
    }
  }
  for (const target of opponentsAfloat(view)) {
    const ship = view.ships[target]
    const possible = possibleTiles(view, target)
    const lead = spread(possible, BOATS[ship.boat].move, view.shrinks)
    const chances = new Map<number, number>()
    for (const tile of possible) chances.set(tileKey(tile), STAY_CHANCE / possible.length)
    for (const tile of lead) chances.set(tileKey(tile), (chances.get(tileKey(tile)) ?? 0) + (1 - STAY_CHANCE) / lead.length)
    const chance = (tile: Tile) => chances.get(tileKey(tile)) ?? 0
    for (const shot of shotsAvailable(view.ships[view.me].boat, view.shrinks)) {
      const damage = Math.min(SHOT_DAMAGE[shot], ship.hp)
      for (const tile of tiles) {
        if (shot === 'precision') consider({ type: 'precision', target, tile }, damage * chance(tile))
        else consider({ type: 'wide-net', target, center: tile }, damage * wideNetTiles(tile, view.shrinks).reduce((sum, t) => sum + chance(t), 0))
      }
    }
  }
  return best.length > 0 ? pick(best, random) : { type: 'hold' }
}

/** One bot's action for the round being chosen. */
export function botAction(kind: BotKind, view: PlayerView, random: () => number): Action {
  const leave = leaveClosingRing(view, random)
  if (leave) return leave
  if (kind === 'dodger') return runAway(view, random) ?? moveTo(view, pick(safeMoves(view), random))
  if (kind === 'runner' && wasLocated(view)) {
    const run = runAway(view, random)
    if (run) return run
  }
  return kind === 'searcher' ? searchAtRandom(view, random) : huntingShot(view, random)
}
