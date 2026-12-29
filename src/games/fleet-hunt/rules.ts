// ABOUTME: Fleet Hunt rules, Frigate only: one hidden ship each on a grid of your own; every round each captain secretly moves or fires,
// ABOUTME: moves resolve before shots, the grids shrink and hits stay private. Pure logic, no screens, with the filters for phones and the TV.

import { DEFAULT_PACE, PACES, type Pace } from '../../engine/pace'
import type { FinishingOrder, GameRules, PlayerId, RulesContext } from '../types'
import { BASELINE_BOAT, BOATS, type BoatId, type ShotType } from './boats'
import { manifest } from './manifest'
import { PACE_SECONDS } from './paceSeconds'

export { PACES, type Pace }
export { PACE_SECONDS }

export type BoatChoice = 'frigate-only' | 'full-roster'
export const BOAT_CHOICES: readonly BoatChoice[] = ['frigate-only', 'full-roster']

export interface FleetHuntSettings {
  pace: Pace
  boats: BoatChoice
}

export const DEFAULT_SETTINGS: FleetHuntSettings = { pace: DEFAULT_PACE, boats: 'frigate-only' }

/** Every grid starts this many tiles wide and tall. */
export const GRID_SIZE = 6
/** The outer ring of every grid closes at the end of every round that is a multiple of this. */
export const SHRINK_EVERY = 3
/** Rings that can close: 6x6 to 4x4, and there the grids stay. */
export const MAX_SHRINKS = 1
/** The ghosts' flare goes up at the end of every round that is a multiple of this. */
export const FLARE_EVERY = 3
export const SHOT_DAMAGE: Record<ShotType, number> = { precision: 2, 'wide-net': 1 }
/** Damage to a ship caught on a closing tile. */
export const SHRINK_DAMAGE = 1
/** The shots a captain can still choose once every grid is at its final size. Wide shots stop there. */
export const SHOTS_ON_FINAL_GRID: readonly ShotType[] = ['precision']
/** The storm breaks at the end of this round and never lifts. */
export const STORM_STARTS_ROUND = 9
/** Damage to every ship afloat at the end of every round of the storm, so no ship can outlast it. */
export const STORM_DAMAGE = 1
/** Seconds to place a ship before the game places it at random. */
export const PLACEMENT_SECONDS = 30

/** One square of a grid. Rows and columns count from 0 at the top left of the full grid, closed tiles included. */
export interface Tile {
  row: number
  col: number
}

/** A quarter of the open grid: north or south half, west or east half. */
export type Quarter = 'nw' | 'ne' | 'sw' | 'se'

export function sameTile(a: Tile, b: Tile): boolean {
  return a.row === b.row && a.col === b.col
}

/** How wide and tall the open grid is once this many rings have closed. */
export function openSize(shrinks: number): number {
  return GRID_SIZE - 2 * shrinks
}

/** Rings closed while this round is played. */
export function shrinksDuringRound(round: number): number {
  return Math.min(MAX_SHRINKS, Math.floor((round - 1) / SHRINK_EVERY))
}

function isTile(value: unknown): value is Tile {
  if (typeof value !== 'object' || value === null) return false
  const { row, col } = value as Tile
  return Number.isInteger(row) && Number.isInteger(col)
}

export function isOpen(tile: Tile, shrinks: number): boolean {
  const last = GRID_SIZE - 1 - shrinks
  return tile.row >= shrinks && tile.row <= last && tile.col >= shrinks && tile.col <= last
}

/** Every open tile, row by row. */
export function openTiles(shrinks: number): Tile[] {
  const tiles: Tile[] = []
  for (let row = shrinks; row < GRID_SIZE - shrinks; row++) {
    for (let col = shrinks; col < GRID_SIZE - shrinks; col++) tiles.push({ row, col })
  }
  return tiles
}

/** Which quarter of the open grid a tile is in (3x3 blocks on 6x6, 2x2 blocks on 4x4). The ring closes evenly, so the middle never moves. */
export function quarterOf(tile: Tile): Quarter {
  const middle = GRID_SIZE / 2
  return `${tile.row < middle ? 'n' : 's'}${tile.col < middle ? 'w' : 'e'}` as Quarter
}

export function quarterTiles(quarter: Quarter, shrinks: number): Tile[] {
  return openTiles(shrinks).filter((tile) => quarterOf(tile) === quarter)
}

/** The tiles a wide net covers: the 3x3 around its center, without the tiles outside the open grid. */
export function wideNetTiles(center: Tile, shrinks: number): Tile[] {
  const tiles: Tile[] = []
  for (let row = center.row - 1; row <= center.row + 1; row++) {
    for (let col = center.col - 1; col <= center.col + 1; col++) {
      if (isOpen({ row, col }, shrinks)) tiles.push({ row, col })
    }
  }
  return tiles
}

/** Orthogonal steps between two tiles. */
export function stepsBetween(a: Tile, b: Tile): number {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col)
}

/** The open tiles a ship can end a Move on: up to `move` orthogonal steps away, not counting where it is. */
export function reachableTiles(from: Tile, move: number, shrinks: number): Tile[] {
  return openTiles(shrinks).filter((tile) => !sameTile(tile, from) && stepsBetween(from, tile) <= move)
}

/** The steps of a Move from one open tile to another: along the column first, then along the row. */
export function pathTo(from: Tile, to: Tile): Tile[] {
  const path: Tile[] = []
  let { row, col } = from
  while (row !== to.row) path.push({ row: (row += Math.sign(to.row - row)), col })
  while (col !== to.col) path.push({ row, col: (col += Math.sign(to.col - col)) })
  return path
}

/** Where a ship on a closing tile is pushed: the nearest tile that stays open. */
export function pushedIn(tile: Tile, shrinks: number): Tile {
  const clamp = (n: number) => Math.max(shrinks, Math.min(GRID_SIZE - 1 - shrinks, n))
  return { row: clamp(tile.row), col: clamp(tile.col) }
}

/** One captain's secret choice for a round. A move lists each tile it steps onto, in order. */
export type Action =
  | { type: 'hold' }
  | { type: 'move'; path: Tile[] }
  | { type: 'precision'; target: PlayerId; tile: Tile }
  | { type: 'wide-net'; target: PlayerId; center: Tile }

export interface Ship {
  boat: BoatId
  /** Secret. Null until the ship is placed. */
  tile: Tile | null
  hp: number
  /** The round the ship sank in and the hit points it began that round with, which rank ships sunk together. */
  sunk: { round: number; hpAtRoundStart: number } | null
}

/** One of your own shots at an opponent: the tiles it covered and whether their ship was among them. */
export interface ShotReport {
  round: number
  shot: ShotType
  tiles: Tile[]
  hit: boolean
}

/** A quarter an opponent was seen in: from being hit by them, or from the ghosts' flare. `shrinks` is the grid it was a quarter of. */
export interface Sighting {
  round: number
  quarter: Quarter
  shrinks: number
  source: 'hit' | 'flare'
}

/** Everything one captain has learned about one opponent. */
export interface Intel {
  shots: ShotReport[]
  sightings: Sighting[]
}

/** A hit on your own ship. The attacker's quarter is in your intel on them. */
export interface HitTaken {
  round: number
  by: PlayerId
  damage: number
}

/** What everyone may know about a finished round. Never who shot whom. */
export interface RoundSummary {
  round: number
  /** Hit points lost this round, for every ship that lost any, whatever the cause. */
  hpLost: Record<PlayerId, number>
  sunk: PlayerId[]
  /** The ghosts' flare: one surviving captain's quarter, shown to everyone. */
  flare: { player: PlayerId; quarter: Quarter; shrinks: number } | null
  /** The open grid's size after a ring closed this round, or null. */
  shrunkTo: number | null
  /** The storm hit every ship afloat. */
  storm: boolean
}

/**
 * placement: everyone puts their ship on their own grid. choosing: every captain afloat picks one action in secret.
 * summary: the round has resolved and waits for the host's Next. over: one ship or none is left.
 */
export type Phase = 'placement' | 'choosing' | 'summary' | 'over'

export interface FleetHuntState {
  players: readonly PlayerId[]
  settings: FleetHuntSettings
  phase: Phase
  /** 0 during placement, then 1 for the first round. */
  round: number
  /** When the phase began, in milliseconds, for the clock. */
  phaseStartedAt: number
  /** Rings closed so far, on every grid. */
  shrinks: number
  ships: Record<PlayerId, Ship>
  /** Secret: this round's choices so far. A captain afloat with none by the timer holds. */
  actions: Record<PlayerId, Action>
  /** Secret: by captain, what they have learned about each opponent. */
  intel: Record<PlayerId, Record<PlayerId, Intel>>
  /** Secret: by captain, the hits their own ship has taken. */
  hitsTaken: Record<PlayerId, HitTaken[]>
  summaries: RoundSummary[]
}

export type FleetHuntInput = { type: 'place'; tile: Tile } | { type: 'act'; action: Action }

export function isAfloat(ship: Ship): boolean {
  return ship.sunk === null
}

/** Captains whose ship is afloat, in seat order. */
export function afloat(state: Pick<FleetHuntState, 'players' | 'ships'>): PlayerId[] {
  return state.players.filter((player) => isAfloat(state.ships[player]))
}

/** Seconds the current phase lasts before the engine's timer moves it on, or null while it waits for the host's Next. */
export function phaseSeconds(state: FleetHuntState): number | null {
  if (state.phase === 'placement') return PLACEMENT_SECONDS
  if (state.phase === 'choosing') return PACE_SECONDS[state.settings.pace]
  return null
}

/** The latest round a game can reach: the storm takes a hit point from every ship every round, the sturdiest boat included. No boat regains hit points. */
export function lastPossibleRound(): number {
  const sturdiest = Math.max(...Object.values(BOATS).map((boat) => boat.hp))
  return STORM_STARTS_ROUND - 1 + Math.ceil(sturdiest / STORM_DAMAGE)
}

/** The shots a boat can fire on the grid as it is: all of its own until the last ring has closed, then only the ones allowed on the final grid. */
export function shotsAvailable(boat: BoatId, shrinks: number): ShotType[] {
  return BOATS[boat].shots.filter((shot) => shrinks < MAX_SHRINKS || SHOTS_ON_FINAL_GRID.includes(shot))
}

/** Whether a captain may lock this action in: their ship afloat, the shot one their boat can fire on this grid, tiles open, the target another ship afloat. */
export function isValidAction(state: FleetHuntState, player: PlayerId, action: Action): boolean {
  const ship = state.ships[player]
  if (!ship || !isAfloat(ship) || !ship.tile || typeof action !== 'object' || action === null) return false
  const boat = BOATS[ship.boat]
  switch (action.type) {
    case 'hold':
      return true
    case 'move': {
      if (!Array.isArray(action.path) || action.path.length < 1 || action.path.length > boat.move) return false
      let from = ship.tile
      for (const step of action.path) {
        if (!isTile(step) || !isOpen(step, state.shrinks) || stepsBetween(from, step) !== 1) return false
        from = step
      }
      return true
    }
    case 'precision':
    case 'wide-net': {
      const aim = action.type === 'precision' ? action.tile : action.center
      const target = state.ships[action.target]
      if (!shotsAvailable(ship.boat, state.shrinks).includes(action.type) || action.target === player || !target || !isAfloat(target)) return false
      return isTile(aim) && isOpen(aim, state.shrinks)
    }
    default:
      return false
  }
}

function startRound(state: FleetHuntState, round: number, now: number): FleetHuntState {
  return { ...state, phase: 'choosing', round, actions: {}, phaseStartedAt: now }
}

/** A round being resolved: a private copy of everything a round can change, worked through step by step. */
interface Resolution {
  round: number
  players: readonly PlayerId[]
  actions: Record<PlayerId, Action>
  shrinks: number
  ships: Record<PlayerId, Ship>
  intel: Record<PlayerId, Record<PlayerId, Intel>>
  hitsTaken: Record<PlayerId, HitTaken[]>
  /** Hit points of every ship afloat as the round began. */
  hpAtRoundStart: Record<PlayerId, number>
  /** Damage waiting to be applied together. */
  damage: { victim: PlayerId; by: PlayerId; amount: number }[]
  flare: RoundSummary['flare']
  shrunkTo: number | null
  storm: boolean
}

function beginResolution(state: FleetHuntState): Resolution {
  const copyIntel = (intel: Intel): Intel => ({ shots: [...intel.shots], sightings: [...intel.sightings] })
  const mapValues = <T>(record: Record<PlayerId, T>, change: (value: T) => T) =>
    Object.fromEntries(Object.entries(record).map(([id, value]) => [id, change(value)]))
  return {
    round: state.round,
    players: state.players,
    actions: state.actions,
    shrinks: state.shrinks,
    ships: mapValues(state.ships, (ship) => ({ ...ship })),
    intel: mapValues(state.intel, (byOpponent) => mapValues(byOpponent, copyIntel)),
    hitsTaken: mapValues(state.hitsTaken, (hits) => [...hits]),
    hpAtRoundStart: Object.fromEntries(afloat(state).map((player) => [player, state.ships[player].hp])),
    damage: [],
    flare: null,
    shrunkTo: null,
    storm: false,
  }
}

function loseHp(resolution: Resolution, player: PlayerId, amount: number): void {
  const ship = resolution.ships[player]
  ship.hp = Math.max(0, ship.hp - amount)
  if (ship.hp === 0 && !ship.sunk) ship.sunk = { round: resolution.round, hpAtRoundStart: resolution.hpAtRoundStart[player] }
}

/** Step 1: instant defensive abilities. No boat has one yet, so nothing happens here. */
function raiseDefenses(): void {}

/** Step 2: all moves. Each ship ends on the last tile of its path. */
function moveShips(resolution: Resolution): void {
  for (const player of afloat(resolution)) {
    const action = resolution.actions[player]
    if (action?.type === 'move') resolution.ships[player].tile = action.path[action.path.length - 1]
  }
}

/**
 * Step 3: all shots, at once, against where the ships are after the moves. The attacker's intel gets the report; a hit also
 * queues the damage and tells the victim who fired and from which quarter of their own grid. A miss tells the victim nothing.
 */
function fireShots(resolution: Resolution): void {
  for (const attacker of afloat(resolution)) {
    const action = resolution.actions[attacker]
    if (action?.type !== 'precision' && action?.type !== 'wide-net') continue
    const tiles = action.type === 'precision' ? [action.tile] : wideNetTiles(action.center, resolution.shrinks)
    const victim = action.target
    const hit = tiles.some((tile) => sameTile(tile, resolution.ships[victim].tile!))
    resolution.intel[attacker][victim].shots.push({ round: resolution.round, shot: action.type, tiles, hit })
    if (!hit) continue
    const amount = SHOT_DAMAGE[action.type]
    resolution.damage.push({ victim, by: attacker, amount })
    resolution.hitsTaken[victim].push({ round: resolution.round, by: attacker, damage: amount })
    const quarter = quarterOf(resolution.ships[attacker].tile!)
    resolution.intel[victim][attacker].sightings.push({ round: resolution.round, quarter, shrinks: resolution.shrinks, source: 'hit' })
  }
}

/** Step 4: all damage together. Ships at 0 hit points sink, several in one round if it comes to that. */
function applyDamage(resolution: Resolution): void {
  for (const { victim, amount } of resolution.damage) loseHp(resolution, victim, amount)
}

/**
 * Step 5: public reveals. Once any ship has sunk, the ghosts' flare shows one surviving captain's quarter to everyone
 * every few rounds. The captain is drawn at random, so no ghost can aim it.
 */
function revealPublicly(resolution: Resolution, random: () => number): void {
  const survivors = afloat(resolution)
  const hasGhosts = survivors.length < resolution.players.length
  if (resolution.round % FLARE_EVERY !== 0 || !hasGhosts) return
  const player = survivors[Math.floor(random() * survivors.length)]
  const quarter = quarterOf(resolution.ships[player].tile!)
  resolution.flare = { player, quarter, shrinks: resolution.shrinks }
  for (const viewer of resolution.players) {
    if (viewer === player) continue
    resolution.intel[viewer][player].sightings.push({ round: resolution.round, quarter, shrinks: resolution.shrinks, source: 'flare' })
  }
}

/**
 * Step 6: the shrink and the storm. The outer ring of every grid closes; a ship on it takes damage and is pushed to the
 * nearest open tile. Late in the game the storm breaks: from then on every ship afloat takes damage at the end of every
 * round, so nobody can win by waiting and every game ends.
 */
function shrinkGrids(resolution: Resolution): void {
  if (resolution.round >= STORM_STARTS_ROUND) {
    resolution.storm = true
    for (const player of afloat(resolution)) loseHp(resolution, player, STORM_DAMAGE)
  }
  if (resolution.round % SHRINK_EVERY !== 0 || resolution.shrinks >= MAX_SHRINKS) return
  resolution.shrinks += 1
  resolution.shrunkTo = openSize(resolution.shrinks)
  for (const player of afloat(resolution)) {
    const ship = resolution.ships[player]
    if (isOpen(ship.tile!, resolution.shrinks)) continue
    ship.tile = pushedIn(ship.tile!, resolution.shrinks)
    loseHp(resolution, player, SHRINK_DAMAGE)
  }
}

/** Step 7: the round summary, with only what everyone may know. */
function summarize(resolution: Resolution): RoundSummary {
  const started = Object.keys(resolution.hpAtRoundStart)
  const hpLost: Record<PlayerId, number> = {}
  for (const player of started) {
    const lost = resolution.hpAtRoundStart[player] - resolution.ships[player].hp
    if (lost > 0) hpLost[player] = lost
  }
  return {
    round: resolution.round,
    hpLost,
    sunk: started.filter((player) => !isAfloat(resolution.ships[player])),
    flare: resolution.flare,
    shrunkTo: resolution.shrunkTo,
    storm: resolution.storm,
  }
}

/** Plays out the round in the fixed order. The reveals and the shrink are skipped once one ship or none is left. */
function resolveRound(state: FleetHuntState, ctx: RulesContext): FleetHuntState {
  const resolution = beginResolution(state)
  raiseDefenses()
  moveShips(resolution)
  fireShots(resolution)
  applyDamage(resolution)
  if (afloat(resolution).length > 1) {
    revealPublicly(resolution, ctx.random)
    shrinkGrids(resolution)
  }
  return {
    ...state,
    phase: 'summary',
    phaseStartedAt: ctx.now,
    shrinks: resolution.shrinks,
    ships: resolution.ships,
    intel: resolution.intel,
    hitsTaken: resolution.hitsTaken,
    summaries: [...state.summaries, summarize(resolution)],
  }
}

export const rules: GameRules<FleetHuntState, FleetHuntSettings, FleetHuntInput> = {
  /** Every ship is a Frigate, so there is no boat pick: the game opens on placement. */
  setup(players, settings, ctx) {
    if (players.length < manifest.players.min) {
      throw new Error(`${manifest.title} needs at least ${manifest.players.min} players.`)
    }
    if (settings.boats !== 'frigate-only') throw new Error(`${manifest.title} only has the Frigate so far.`)
    const forEachPlayer = <T>(value: (player: PlayerId) => T) => Object.fromEntries(players.map((player) => [player, value(player)]))
    return {
      players,
      settings,
      phase: 'placement',
      round: 0,
      phaseStartedAt: ctx.now,
      shrinks: 0,
      ships: forEachPlayer(() => ({ boat: BASELINE_BOAT, tile: null, hp: BOATS[BASELINE_BOAT].hp, sunk: null })),
      actions: {},
      intel: forEachPlayer((player) =>
        Object.fromEntries(players.filter((other) => other !== player).map((other) => [other, { shots: [], sightings: [] }])),
      ),
      hitsTaken: forEachPlayer(() => []),
      summaries: [],
    }
  },

  /**
   * placement: a ship can be put down and moved until the last captain places theirs, which starts round 1.
   * choosing: an action can be swapped for another until the last captain afloat locks one in, which resolves the round.
   * Anything invalid, or sent at the wrong time, is ignored.
   */
  onInput(state, player, input, ctx) {
    if (!state.players.includes(player) || typeof input !== 'object' || input === null) return state
    if (state.phase === 'placement' && input.type === 'place') {
      if (!isTile(input.tile) || !isOpen(input.tile, state.shrinks)) return state
      const tile = { row: input.tile.row, col: input.tile.col }
      const ships = { ...state.ships, [player]: { ...state.ships[player], tile } }
      const placed = { ...state, ships }
      return state.players.every((id) => ships[id].tile) ? startRound(placed, 1, ctx.now) : placed
    }
    if (state.phase === 'choosing' && input.type === 'act') {
      if (!isValidAction(state, player, input.action)) return state
      const chosen = { ...state, actions: { ...state.actions, [player]: input.action } }
      return afloat(state).every((id) => id in chosen.actions) ? resolveRound(chosen, ctx) : chosen
    }
    return state
  },

  /**
   * placement: time's up, ships not placed go on a random tile. choosing: time's up, captains without an action hold.
   * summary: the host's Next starts the next round, or ends the game when one ship or none is left.
   */
  onTimer(state, ctx) {
    if (state.phase === 'placement') {
      const tiles = openTiles(state.shrinks)
      const ships = { ...state.ships }
      for (const player of state.players) {
        if (!ships[player].tile) ships[player] = { ...ships[player], tile: tiles[Math.floor(ctx.random() * tiles.length)] }
      }
      return startRound({ ...state, ships }, 1, ctx.now)
    }
    if (state.phase === 'choosing') return resolveRound(state, ctx)
    if (state.phase === 'summary') {
      if (afloat(state).length <= 1) return { ...state, phase: 'over', phaseStartedAt: ctx.now }
      return startRound(state, state.round + 1, ctx.now)
    }
    return state
  },

  isOver(state) {
    return state.phase === 'over'
  },

  /**
   * Ships afloat first (the last one afloat wins; in a game stopped early, more hit points rank higher), then the sunk in
   * reverse order of sinking. Ships sunk in the same round rank by the hit points they began that round with; equal means a tie.
   */
  finishingOrder(state): FinishingOrder {
    const key = (player: PlayerId): [number, number] => {
      const ship = state.ships[player]
      return ship.sunk ? [ship.sunk.round, ship.sunk.hpAtRoundStart] : [Infinity, ship.hp]
    }
    const sorted = [...state.players].sort((a, b) => {
      const [ka, kb] = [key(a), key(b)]
      return ka[0] === kb[0] ? kb[1] - ka[1] : kb[0] - ka[0]
    })
    const order: FinishingOrder = []
    for (const player of sorted) {
      const last = order.at(-1)
      const [round, hp] = key(player)
      if (last && key(last[0])[0] === round && key(last[0])[1] === hp) last.push(player)
      else order.push([player])
    }
    return order
  },
}

/** What everyone may know about a ship: its boat and hit points, never where it is. */
export interface PublicShip {
  boat: BoatId
  hp: number
  sunkInRound: number | null
}

/** What the TV may show right now: hit points, sinkings, shrinks, flares and who is ready. Never a position or who shot whom. */
export interface TvView {
  phase: Phase
  round: number
  phaseStartedAt: number
  pace: Pace
  shrinks: number
  players: readonly PlayerId[]
  ships: Record<PlayerId, PublicShip>
  /** Who has placed their ship (placement) or locked in an action (choosing). Not what they chose. */
  ready: PlayerId[]
  summaries: RoundSummary[]
  /** First place to last once the game is over; null before. */
  finishingOrder: FinishingOrder | null
}

/** What one captain's phone may know right now: the TV's view plus their own ship, action, intel and hits taken. */
export interface PlayerView extends TvView {
  me: PlayerId
  myTile: Tile | null
  /** This captain's own action for the round: the one locked in while choosing, the one that was played once the round has resolved. */
  myAction: Action | null
  /** By opponent: this captain's own shots at them and the quarters they have been seen in. */
  intel: Record<PlayerId, Intel>
  hitsTaken: HitTaken[]
}

/** Filters the state for the TV, which everyone in the room is watching. */
export function tvView(state: FleetHuntState): TvView {
  const ready =
    state.phase === 'placement'
      ? state.players.filter((player) => state.ships[player].tile)
      : state.phase === 'choosing'
        ? state.players.filter((player) => player in state.actions)
        : []
  return {
    phase: state.phase,
    round: state.round,
    phaseStartedAt: state.phaseStartedAt,
    pace: state.settings.pace,
    shrinks: state.shrinks,
    players: state.players,
    ships: Object.fromEntries(
      state.players.map((player) => {
        const { boat, hp, sunk } = state.ships[player]
        return [player, { boat, hp, sunkInRound: sunk ? sunk.round : null }]
      }),
    ),
    ready,
    summaries: state.summaries,
    finishingOrder: state.phase === 'over' ? rules.finishingOrder(state) : null,
  }
}

/**
 * Filters the state for one captain's phone, so a secret is never sent where it must not appear. A sunk captain keeps
 * what they knew and watches the public game: a ghost sees no more than the TV does.
 */
export function playerView(state: FleetHuntState, player: PlayerId): PlayerView {
  return {
    ...tvView(state),
    me: player,
    myTile: state.ships[player].tile,
    myAction: state.actions[player] ?? null,
    intel: state.intel[player],
    hitsTaken: state.hitsTaken[player],
  }
}
