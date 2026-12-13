// ABOUTME: Tests for the Fleet Hunt rules: placement, moves before shots, both shots, the shrinking grid and the storm, ghosts' flares,
// ABOUTME: ties and the finishing order, and the hard rule that no phone or TV gets a position, an action or who shot whom. Run with `npm test`.
import { describe, expect, it } from 'vitest'
import { seededRandom } from '../../engine/seededRandom'
import type { RulesContext } from '../types'
import { BOATS } from './boats'
import { manifest } from './manifest'
import {
  afloat,
  BOAT_CHOICES,
  DEFAULT_SETTINGS,
  isOpen,
  isValidAction,
  lastPossibleRound,
  MAX_SHRINKS,
  openTiles,
  PACE_SECONDS,
  PACES,
  pathTo,
  phaseSeconds,
  PLACEMENT_SECONDS,
  playerView,
  pushedIn,
  quarterOf,
  quarterTiles,
  reachableTiles,
  rules,
  shotsAvailable,
  SHOTS_ON_FINAL_GRID,
  STORM_STARTS_ROUND,
  tvView,
  wideNetTiles,
  type Action,
  type FleetHuntState,
  type Tile,
} from './rules'

const START = 1_000_000

function at(seed = 'fleet', now = START): RulesContext {
  return { now, random: seededRandom(seed) }
}

function tile(row: number, col: number): Tile {
  return { row, col }
}

/** A game in round 1 with every ship on the tile given; the players are the keys, in order. */
function game(tiles: Record<string, Tile>): FleetHuntState {
  let state = rules.setup(Object.keys(tiles), DEFAULT_SETTINGS, at())
  for (const [player, where] of Object.entries(tiles)) state = rules.onInput(state, player, { type: 'place', tile: where }, at())
  return state
}

function act(state: FleetHuntState, player: string, action: Action): FleetHuntState {
  return rules.onInput(state, player, { type: 'act', action }, at())
}

/** Plays one round: the actions given are locked in, everyone else holds when the timer runs out. Ends on the summary. */
function playRound(state: FleetHuntState, actions: Record<string, Action> = {}, seed = 'fleet'): FleetHuntState {
  for (const [player, action] of Object.entries(actions)) state = act(state, player, action)
  return state.phase === 'choosing' ? rules.onTimer(state, at(seed)) : state
}

/** The host's Next. */
function next(state: FleetHuntState): FleetHuntState {
  return rules.onTimer(state, at())
}

/** Plays whole rounds in which everyone holds, stopping on the summary of the last one. */
function holdThrough(state: FleetHuntState, lastRound: number): FleetHuntState {
  while (state.round < lastRound || state.phase === 'choosing') {
    state = state.phase === 'summary' ? next(state) : playRound(state)
  }
  return state
}

function withHp(state: FleetHuntState, hp: Record<string, number>): FleetHuntState {
  const ships = { ...state.ships }
  for (const [player, value] of Object.entries(hp)) ships[player] = { ...ships[player], hp: value }
  return { ...state, ships }
}

const precision = (target: string, row: number, col: number): Action => ({ type: 'precision', target, tile: tile(row, col) })
const wideNet = (target: string, row: number, col: number): Action => ({ type: 'wide-net', target, center: tile(row, col) })
const move = (...path: Tile[]): Action => ({ type: 'move', path })

/** True if the tile appears anywhere in the data, so no field can leak it. */
function showsTile(data: unknown, where: Tile): boolean {
  return JSON.stringify(data).includes(JSON.stringify(where))
}

describe('manifest', () => {
  it('offers the settings the rules use', () => {
    const setting = (id: string) => manifest.settings.find((s) => s.id === id)
    expect(setting('pace')?.options).toEqual(PACES)
    expect(setting('pace')?.default).toBe(DEFAULT_SETTINGS.pace)
    expect(setting('boats')?.options).toEqual(BOAT_CHOICES)
    expect(setting('boats')?.default).toBe(DEFAULT_SETTINGS.boats)
    expect(PACE_SECONDS).toEqual({ quick: 15, normal: 20, relaxed: 30 })
  })
})

describe('the grid', () => {
  it('is 6x6, then 4x4', () => {
    expect(MAX_SHRINKS).toBe(1)
    expect(openTiles(0)).toHaveLength(36)
    expect(openTiles(1)).toHaveLength(16)
    expect(openTiles(1)[0]).toEqual(tile(1, 1))
    expect(isOpen(tile(0, 3), 0)).toBe(true)
    expect(isOpen(tile(0, 3), 1)).toBe(false)
    expect(isOpen(tile(6, 0), 0)).toBe(false)
  })

  it('splits into quarters: 3x3 blocks on 6x6, 2x2 blocks on 4x4', () => {
    expect(quarterOf(tile(2, 2))).toBe('nw')
    expect(quarterOf(tile(2, 3))).toBe('ne')
    expect(quarterOf(tile(3, 2))).toBe('sw')
    expect(quarterOf(tile(5, 5))).toBe('se')
    expect(quarterTiles('nw', 0)).toHaveLength(9)
    expect(quarterTiles('se', 1)).toEqual([tile(3, 3), tile(3, 4), tile(4, 3), tile(4, 4)])
  })

  it('clips a wide net at the edges of the open grid', () => {
    expect(wideNetTiles(tile(2, 2), 0)).toHaveLength(9)
    expect(wideNetTiles(tile(0, 0), 0)).toEqual([tile(0, 0), tile(0, 1), tile(1, 0), tile(1, 1)])
    expect(wideNetTiles(tile(0, 3), 0)).toHaveLength(6)
    expect(wideNetTiles(tile(1, 1), 1)).toEqual([tile(1, 1), tile(1, 2), tile(2, 1), tile(2, 2)])
    expect(wideNetTiles(tile(2, 2), 1)).toHaveLength(9)
  })

  it('pushes a ship on a closing tile to the nearest open tile, keeping it in its quarter', () => {
    expect(pushedIn(tile(0, 0), 1)).toEqual(tile(1, 1))
    expect(pushedIn(tile(0, 3), 1)).toEqual(tile(1, 3))
    expect(pushedIn(tile(5, 4), 1)).toEqual(tile(4, 4))
    expect(pushedIn(tile(2, 3), 1)).toEqual(tile(2, 3))
    for (const where of openTiles(0)) expect(quarterOf(pushedIn(where, 1))).toBe(quarterOf(where))
  })

  it('lists where a ship can move and the steps to get there', () => {
    expect(reachableTiles(tile(2, 2), 2, 0)).toHaveLength(12)
    expect(reachableTiles(tile(0, 0), 2, 0)).toHaveLength(5)
    expect(reachableTiles(tile(1, 1), 2, 1)).toHaveLength(5)
    expect(pathTo(tile(2, 2), tile(3, 3))).toEqual([tile(3, 2), tile(3, 3)])
    expect(pathTo(tile(2, 2), tile(2, 0))).toEqual([tile(2, 1), tile(2, 0)])
  })
})

describe('setup and placement', () => {
  it('needs 2 players and only has the Frigate', () => {
    expect(() => rules.setup(['ana'], DEFAULT_SETTINGS, at())).toThrow()
    expect(() => rules.setup(['ana', 'bo'], { ...DEFAULT_SETTINGS, boats: 'full-roster' }, at())).toThrow()
    const state = rules.setup(['ana', 'bo'], DEFAULT_SETTINGS, at())
    expect(state.phase).toBe('placement')
    expect(state.ships.ana).toEqual({ boat: 'frigate', tile: null, hp: BOATS.frigate.hp, sunk: null })
    expect(phaseSeconds(state)).toBe(PLACEMENT_SECONDS)
  })

  it('lets each captain place on any tile of their own grid, and move the ship until the last one is down', () => {
    let state = rules.setup(['ana', 'bo', 'cy'], DEFAULT_SETTINGS, at())
    state = rules.onInput(state, 'ana', { type: 'place', tile: tile(0, 0) }, at())
    state = rules.onInput(state, 'ana', { type: 'place', tile: tile(5, 5) }, at())
    state = rules.onInput(state, 'bo', { type: 'place', tile: tile(5, 5) }, at())
    expect(state.phase).toBe('placement')
    expect(tvView(state).ready).toEqual(['ana', 'bo'])
    expect(rules.onInput(state, 'cy', { type: 'place', tile: tile(6, 0) }, at())).toBe(state)
    expect(rules.onInput(state, 'cy', { type: 'place', tile: tile(1.5, 0) }, at())).toBe(state)
    expect(rules.onInput(state, 'zed', { type: 'place', tile: tile(1, 1) }, at())).toBe(state)
    state = rules.onInput(state, 'cy', { type: 'place', tile: tile(3, 2) }, at('fleet', START + 5000))
    expect(state.phase).toBe('choosing')
    expect(state.round).toBe(1)
    expect(state.phaseStartedAt).toBe(START + 5000)
    expect(state.ships.ana.tile).toEqual(tile(5, 5))
    expect(state.ships.bo.tile).toEqual(tile(5, 5))
    expect(phaseSeconds(state)).toBe(PACE_SECONDS.normal)
    expect(rules.onInput(state, 'ana', { type: 'place', tile: tile(0, 0) }, at())).toBe(state)
  })

  it('places the ships still missing at random when time runs out, the same way for the same seed', () => {
    let state = rules.setup(['ana', 'bo', 'cy'], DEFAULT_SETTINGS, at())
    state = rules.onInput(state, 'ana', { type: 'place', tile: tile(4, 1) }, at())
    const started = rules.onTimer(state, at('late'))
    expect(started.phase).toBe('choosing')
    expect(started.ships.ana.tile).toEqual(tile(4, 1))
    for (const player of ['bo', 'cy']) expect(isOpen(started.ships[player].tile!, 0)).toBe(true)
    expect(rules.onTimer(state, at('late')).ships).toEqual(started.ships)
  })
})

describe('a round', () => {
  it('resolves once every captain afloat has locked in, and an action can be swapped until then', () => {
    let state = game({ ana: tile(0, 0), bo: tile(2, 2), cy: tile(5, 5) })
    state = act(state, 'ana', precision('bo', 0, 0))
    state = act(state, 'ana', precision('bo', 2, 2))
    state = act(state, 'bo', { type: 'hold' })
    expect(state.phase).toBe('choosing')
    expect(tvView(state).ready).toEqual(['ana', 'bo'])
    state = act(state, 'cy', { type: 'hold' })
    expect(state.phase).toBe('summary')
    expect(state.ships.bo.hp).toBe(1)
    expect(phaseSeconds(state)).toBeNull()
    expect(act(state, 'ana', { type: 'hold' })).toBe(state)
  })

  it('holds for a captain with no action when time runs out: the ship stays put and fires nothing', () => {
    let state = game({ ana: tile(0, 0), bo: tile(2, 2) })
    state = playRound(state, { ana: wideNet('bo', 5, 5) })
    expect(state.phase).toBe('summary')
    expect(state.ships.bo.tile).toEqual(tile(2, 2))
    expect(state.ships.ana.hp).toBe(3)
    expect(state.intel.bo.ana.shots).toEqual([])
  })

  it('moves up to 2 orthogonal steps, turns allowed, and refuses anything else', () => {
    const state = game({ ana: tile(2, 2), bo: tile(0, 0) })
    expect(playRound(state, { ana: move(tile(2, 3)) }).ships.ana.tile).toEqual(tile(2, 3))
    expect(playRound(state, { ana: move(tile(2, 3), tile(2, 4)) }).ships.ana.tile).toEqual(tile(2, 4))
    expect(playRound(state, { ana: move(tile(2, 3), tile(3, 3)) }).ships.ana.tile).toEqual(tile(3, 3))
    expect(isValidAction(state, 'ana', move(tile(3, 3)))).toBe(false)
    expect(isValidAction(state, 'ana', move(tile(2, 3), tile(2, 4), tile(2, 5)))).toBe(false)
    expect(isValidAction(state, 'ana', move(tile(2, 4)))).toBe(false)
    expect(isValidAction(state, 'ana', move())).toBe(false)
    expect(isValidAction(state, 'bo', move(tile(-1, 0)))).toBe(false)
    expect(act(state, 'ana', move(tile(3, 3)))).toBe(state)
  })

  it('refuses a shot at yourself, at nobody, at a sunk ship or off the grid, and anything that is not an action', () => {
    let state = game({ ana: tile(2, 2), bo: tile(0, 0), cy: tile(4, 4) })
    expect(isValidAction(state, 'ana', precision('ana', 1, 1))).toBe(false)
    expect(isValidAction(state, 'ana', wideNet('zed', 1, 1))).toBe(false)
    expect(isValidAction(state, 'ana', precision('bo', 6, 1))).toBe(false)
    expect(isValidAction(state, 'ana', { type: 'ram' } as unknown as Action)).toBe(false)
    expect(isValidAction(state, 'ana', null as unknown as Action)).toBe(false)
    state = next(playRound(withHp(state, { cy: 2 }), { ana: precision('cy', 4, 4) }))
    expect(afloat(state)).toEqual(['ana', 'bo'])
    expect(isValidAction(state, 'ana', precision('cy', 4, 4))).toBe(false)
    expect(isValidAction(state, 'cy', { type: 'hold' })).toBe(false)
    expect(act(act(state, 'ana', { type: 'hold' }), 'bo', { type: 'hold' }).phase).toBe('summary')
  })

  it('resolves moves before shots: a shot lands where the ship ends up, not where it was', () => {
    const state = game({ ana: tile(0, 0), bo: tile(2, 2) })
    const led = playRound(state, { ana: precision('bo', 2, 4), bo: move(tile(2, 3), tile(2, 4)) })
    expect(led.ships.bo.hp).toBe(1)
    const behind = playRound(state, { ana: precision('bo', 2, 2), bo: move(tile(2, 3), tile(2, 4)) })
    expect(behind.ships.bo.hp).toBe(3)
  })

  it('misses a ship that moves 2 out of a wide net, and hits one that stays, moves 1 or turns inside it', () => {
    const state = game({ ana: tile(0, 0), bo: tile(2, 2) })
    const net = wideNet('bo', 2, 2)
    expect(playRound(state, { ana: net, bo: move(tile(2, 3), tile(2, 4)) }).ships.bo.hp).toBe(3)
    expect(playRound(state, { ana: net, bo: move(tile(1, 2), tile(0, 2)) }).ships.bo.hp).toBe(3)
    expect(playRound(state, { ana: net }).ships.bo.hp).toBe(2)
    expect(playRound(state, { ana: net, bo: move(tile(2, 3)) }).ships.bo.hp).toBe(2)
    expect(playRound(state, { ana: net, bo: move(tile(2, 3), tile(3, 3)) }).ships.bo.hp).toBe(2)
  })

  it('deals 2 with a precision hit and 1 with a wide net', () => {
    const state = game({ ana: tile(0, 0), bo: tile(4, 1) })
    expect(playRound(state, { ana: precision('bo', 4, 1) }).ships.bo.hp).toBe(1)
    expect(playRound(state, { ana: precision('bo', 4, 2) }).ships.bo.hp).toBe(3)
    expect(playRound(state, { ana: wideNet('bo', 5, 0) }).ships.bo.hp).toBe(2)
    expect(playRound(state, { ana: wideNet('bo', 2, 1) }).ships.bo.hp).toBe(3)
  })

  it('applies every shot on the same victim, all at once', () => {
    const state = game({ ana: tile(1, 1), bo: tile(0, 0), cy: tile(5, 5), di: tile(3, 3) })
    const nets = playRound(state, { bo: wideNet('ana', 1, 1), cy: wideNet('ana', 2, 2) })
    expect(nets.ships.ana.hp).toBe(1)
    const sunk = playRound(state, { bo: wideNet('ana', 1, 1), cy: precision('ana', 1, 1), di: wideNet('ana', 0, 0) })
    expect(sunk.ships.ana.hp).toBe(0)
    expect(sunk.ships.ana.sunk).toEqual({ round: 1, hpAtRoundStart: 3 })
    expect(sunk.summaries[0]).toEqual({ round: 1, hpLost: { ana: 3 }, sunk: ['ana'], flare: null, shrunkTo: null, storm: false })
  })

  it('lets a ship move back onto a tile that was missed earlier, where a later shot hits it', () => {
    let state = game({ ana: tile(0, 0), bo: tile(2, 2) })
    state = next(playRound(state, { ana: precision('bo', 2, 3) }))
    expect(state.intel.ana.bo.shots[0].hit).toBe(false)
    state = next(playRound(state, { bo: move(tile(2, 3)) }))
    expect(state.ships.bo.tile).toEqual(tile(2, 3))
    state = playRound(state, { ana: precision('bo', 2, 3) })
    expect(state.ships.bo.hp).toBe(1)
  })
})

describe('what a shot tells whom', () => {
  const tiles = { ana: tile(0, 5), bo: tile(4, 1), cy: tile(3, 3) }

  it('tells the attacker the exact tile of a precision hit, and the victim who fired and from which quarter', () => {
    const state = playRound(game(tiles), { ana: precision('bo', 4, 1) })
    expect(playerView(state, 'ana').intel.bo).toEqual({ shots: [{ round: 1, shot: 'precision', tiles: [tile(4, 1)], hit: true }], sightings: [] })
    const victim = playerView(state, 'bo')
    expect(victim.hitsTaken).toEqual([{ round: 1, by: 'ana', damage: 2 }])
    expect(victim.intel.ana).toEqual({ shots: [], sightings: [{ round: 1, quarter: 'ne', shrinks: 0, source: 'hit' }] })
    expect(showsTile(victim, tiles.ana)).toBe(false)
  })

  it('tells the attacker only "somewhere in that 3x3" for a wide net hit', () => {
    const state = playRound(game(tiles), { ana: wideNet('bo', 5, 0) })
    const report = playerView(state, 'ana').intel.bo.shots[0]
    expect(report).toEqual({ round: 1, shot: 'wide-net', tiles: [tile(4, 0), tile(4, 1), tile(5, 0), tile(5, 1)], hit: true })
    expect(playerView(state, 'ana').intel.bo.sightings).toEqual([])
    expect(playerView(state, 'bo').hitsTaken).toEqual([{ round: 1, by: 'ana', damage: 1 }])
    expect(playerView(state, 'bo').intel.ana.sightings).toEqual([{ round: 1, quarter: 'ne', shrinks: 0, source: 'hit' }])
  })

  it('marks a miss for the attacker with its round, and tells the victim and the TV nothing at all', () => {
    const missed = playRound(game(tiles), { ana: precision('bo', 2, 2) })
    const quiet = playRound(game(tiles))
    expect(playerView(missed, 'ana').intel.bo.shots).toEqual([{ round: 1, shot: 'precision', tiles: [tile(2, 2)], hit: false }])
    expect(playerView(missed, 'bo')).toEqual(playerView(quiet, 'bo'))
    expect(playerView(missed, 'cy')).toEqual(playerView(quiet, 'cy'))
    expect(tvView(missed)).toEqual(tvView(quiet))
  })

  it('tells nobody else anything but the hit points lost', () => {
    const hit = playRound(game(tiles), { ana: precision('bo', 4, 1) })
    const bystander = playerView(hit, 'cy')
    expect(bystander.intel).toEqual({ ana: { shots: [], sightings: [] }, bo: { shots: [], sightings: [] } })
    expect(bystander.hitsTaken).toEqual([])
    expect(bystander.ships.bo.hp).toBe(1)
    expect(bystander.summaries).toEqual([{ round: 1, hpLost: { bo: 2 }, sunk: [], flare: null, shrunkTo: null, storm: false }])
    expect(showsTile(bystander, tiles.ana)).toBe(false)
    expect(showsTile(bystander, tiles.bo)).toBe(false)
    expect(JSON.stringify(bystander)).not.toContain('"by"')
    expect(JSON.stringify(bystander)).not.toContain('precision')
  })

  it('still tells a sunk ship the quarter of whoever sank it', () => {
    const state = playRound(withHp(game(tiles), { bo: 2 }), { ana: precision('bo', 4, 1) })
    expect(state.ships.bo.sunk).toEqual({ round: 1, hpAtRoundStart: 2 })
    expect(playerView(state, 'bo').intel.ana.sightings).toEqual([{ round: 1, quarter: 'ne', shrinks: 0, source: 'hit' }])
    expect(playerView(state, 'bo').hitsTaken).toEqual([{ round: 1, by: 'ana', damage: 2 }])
  })
})

describe('what each screen may know', () => {
  const tiles = { ana: tile(0, 5), bo: tile(4, 1), cy: tile(3, 3), di: tile(1, 2) }
  const players = Object.keys(tiles) as (keyof typeof tiles)[]
  /** Every captain's secret choice for the round, on tiles no ship and no other action uses. */
  const actions: Record<string, Action> = {
    ana: precision('bo', 5, 2),
    bo: wideNet('cy', 2, 0),
    cy: move(tile(3, 4), tile(2, 4)),
  }
  const actionTiles: Record<string, Tile[]> = { ana: [tile(5, 2)], bo: [tile(2, 0)], cy: [tile(3, 4), tile(2, 4)] }

  /** The moments a secret could slip out: placement, mid-choice, and the summaries of a quiet round and a bloody one. */
  function moments(): FleetHuntState[] {
    let placing = rules.setup(players, DEFAULT_SETTINGS, at())
    for (const player of ['ana', 'bo', 'cy'] as const) placing = rules.onInput(placing, player, { type: 'place', tile: tiles[player] }, at())
    let choosing = game(tiles)
    for (const [player, action] of Object.entries(actions)) choosing = act(choosing, player, action)
    const quiet = playRound(choosing)
    const bloody = playRound(next(quiet), { ana: precision('bo', 4, 1), bo: wideNet('di', 1, 1), di: precision('ana', 0, 5) })
    return [placing, choosing, quiet, bloody]
  }

  it("never sends another ship's position to a phone", () => {
    for (const state of moments()) {
      for (const viewer of players) {
        const view = playerView(state, viewer)
        expect(view.myTile).toEqual(state.ships[viewer].tile)
        for (const other of players.filter((player) => player !== viewer)) {
          const where = state.ships[other].tile
          const knowsFromOwnHit = view.intel[other].shots.some((shot) => shot.hit)
          if (where && !knowsFromOwnHit) expect(showsTile(view, where)).toBe(false)
        }
      }
    }
  })

  it("never sends another captain's action to a phone before or after the round resolves", () => {
    const [, choosing, quiet] = moments()
    for (const state of [choosing, quiet]) {
      for (const viewer of players) {
        const text = JSON.stringify(playerView(state, viewer))
        for (const [other, used] of Object.entries(actionTiles)) {
          if (other === viewer) continue
          for (const where of used) expect(text).not.toContain(JSON.stringify(where))
        }
        if (!(viewer in actions)) expect(text).not.toMatch(/precision|wide-net|"move"|"target"|"path"/)
      }
    }
    expect(playerView(choosing, 'ana').myAction).toEqual(actions.ana)
    expect(playerView(choosing, 'di').myAction).toBeNull()
    expect(playerView(quiet, 'ana').myAction).toEqual(actions.ana)
    expect(playerView(quiet, 'di').myAction).toBeNull()
    expect(playerView(choosing, 'di').ready).toEqual(['ana', 'bo', 'cy'])
  })

  it('never tells a phone who shot anyone but its own captain', () => {
    const bloody = moments()[3]
    expect(playerView(bloody, 'bo').hitsTaken).toEqual([{ round: 2, by: 'ana', damage: 2 }])
    expect(playerView(bloody, 'cy').hitsTaken).toEqual([])
    expect(JSON.stringify(playerView(bloody, 'cy'))).not.toContain('"by"')
    expect(JSON.stringify(playerView(bloody, 'cy'))).not.toContain('"sightings":[{')
    expect(JSON.stringify(playerView(bloody, 'di'))).toContain('"by":"bo"')
    expect(JSON.stringify(playerView(bloody, 'di'))).not.toContain('"by":"ana"')
    expect(JSON.stringify(playerView(bloody, 'bo'))).not.toContain('"by":"di"')
  })

  it('never puts a position, an action or who shot whom on the TV', () => {
    for (const state of moments()) {
      const text = JSON.stringify(tvView(state))
      expect(text).not.toMatch(/"row"|"col"|"tile"|"by"|"target"|"path"|precision|wide-net|"shots"|"sightings"|"intel"|"actions"/)
    }
    const bloody = tvView(moments()[3])
    expect(bloody.summaries[1]).toEqual({ round: 2, hpLost: { ana: 2, bo: 2, di: 1 }, sunk: [], flare: null, shrunkTo: null, storm: false })
    expect(bloody.ships.bo).toEqual({ boat: 'frigate', hp: 1, sunkInRound: null })
    expect(tvView(moments()[1]).ready).toEqual(['ana', 'bo', 'cy'])
  })

  it('shows a ghost no more than the TV, plus what it already knew', () => {
    let state = playRound(withHp(game(tiles), { di: 2 }), { ana: precision('di', 1, 2) })
    state = playRound(next(state), { ana: precision('bo', 4, 1) })
    const ghost = playerView(state, 'di')
    expect(ghost.ships.di.sunkInRound).toBe(1)
    expect(showsTile(ghost, tiles.ana)).toBe(false)
    expect(showsTile(ghost, tiles.bo)).toBe(false)
    expect(showsTile(ghost, tiles.cy)).toBe(false)
    expect(ghost.hitsTaken).toEqual([{ round: 1, by: 'ana', damage: 2 }])
    expect(JSON.stringify(ghost)).not.toContain('"round":2,"by"')
  })
})

describe('the shrinking grid', () => {
  it('closes the outer ring after round 3: a ship on it takes 1 damage and is pushed in', () => {
    const state = holdThrough(game({ ana: tile(0, 0), bo: tile(0, 3), cy: tile(2, 4) }), 3)
    expect(state.shrinks).toBe(1)
    expect(state.ships.ana).toMatchObject({ tile: tile(1, 1), hp: 2 })
    expect(state.ships.bo).toMatchObject({ tile: tile(1, 3), hp: 2 })
    expect(state.ships.cy).toMatchObject({ tile: tile(2, 4), hp: 3 })
    expect(state.summaries.map((summary) => summary.shrunkTo)).toEqual([null, null, 4])
    expect(state.summaries[2].hpLost).toEqual({ ana: 1, bo: 1 })
    expect(tvView(state).shrinks).toBe(1)
  })

  it('refuses a move onto a closed tile and a shot at one', () => {
    const state = next(holdThrough(game({ ana: tile(1, 1), bo: tile(4, 4) }), 3))
    expect(state.round).toBe(4)
    expect(isValidAction(state, 'ana', move(tile(0, 1)))).toBe(false)
    expect(isValidAction(state, 'ana', move(tile(1, 2), tile(0, 2)))).toBe(false)
    expect(isValidAction(state, 'ana', move(tile(1, 2)))).toBe(true)
    expect(isValidAction(state, 'ana', precision('bo', 5, 5))).toBe(false)
    expect(isValidAction(state, 'ana', precision('bo', 4, 4))).toBe(true)
  })

  it('takes the wide net away once the grid is 4x4: only precision shots, moves and holding are left', () => {
    const early = next(holdThrough(game({ ana: tile(1, 1), bo: tile(4, 4) }), 2))
    expect(early.round).toBe(3)
    expect(shotsAvailable('frigate', early.shrinks)).toEqual(['precision', 'wide-net'])
    expect(isValidAction(early, 'ana', wideNet('bo', 4, 4))).toBe(true)
    const late = next(playRound(early))
    expect(late.round).toBe(4)
    expect(SHOTS_ON_FINAL_GRID).toEqual(['precision'])
    expect(shotsAvailable('frigate', late.shrinks)).toEqual(['precision'])
    expect(isValidAction(late, 'ana', wideNet('bo', 4, 4))).toBe(false)
    expect(act(late, 'ana', wideNet('bo', 4, 4))).toBe(late)
    const shot = playRound(late, { ana: precision('bo', 4, 4) })
    expect(shot.ships.bo.hp).toBe(1)
    expect(shot.intel.bo.ana.sightings).toEqual([{ round: 4, quarter: 'nw', shrinks: 1, source: 'hit' }])
  })

  it('stays 4x4 from then on: no second ring closes', () => {
    const state = holdThrough(game({ ana: tile(1, 1), bo: tile(3, 2) }), 8)
    expect(state.shrinks).toBe(1)
    expect(state.ships.ana).toMatchObject({ tile: tile(1, 1), hp: 3 })
    expect(state.summaries.map((summary) => summary.shrunkTo)).toEqual([null, null, 4, null, null, null, null, null])
    expect(state.summaries.some((summary) => summary.storm)).toBe(false)
  })

  it('sinks a ship that the closing ring takes its last hit point from, in that round', () => {
    const state = holdThrough(withHp(game({ ana: tile(0, 0), bo: tile(2, 2), cy: tile(3, 3) }), { ana: 1 }), 3)
    expect(state.ships.ana.sunk).toEqual({ round: 3, hpAtRoundStart: 1 })
    expect(state.summaries[2].sunk).toEqual(['ana'])
  })

  it('leaves the last ship afloat alone: no ring closes on a game that is already won', () => {
    let state = next(holdThrough(withHp(game({ ana: tile(0, 0), bo: tile(2, 2) }), { ana: 1, bo: 2 }), 2))
    state = playRound(state, { ana: precision('bo', 2, 2) })
    expect(afloat(state)).toEqual(['ana'])
    expect(state.ships.ana).toMatchObject({ tile: tile(0, 0), hp: 1 })
    expect(state.shrinks).toBe(0)
    expect(state.summaries[2].shrunkTo).toBeNull()
  })

  it('breaks the storm at the end of round 9, and from then on every ship afloat takes 1 damage every round', () => {
    expect(STORM_STARTS_ROUND).toBe(9)
    let state = holdThrough(game({ ana: tile(2, 2), bo: tile(3, 3), cy: tile(0, 0), di: tile(1, 2) }), 9)
    expect(state.summaries[8]).toEqual({ round: 9, hpLost: { ana: 1, bo: 1, cy: 1, di: 1 }, sunk: [], flare: null, shrunkTo: null, storm: true })
    expect(state.ships.cy.hp).toBe(1)
    state = playRound(next(state))
    expect(state.summaries[9]).toEqual({ round: 10, hpLost: { ana: 1, bo: 1, cy: 1, di: 1 }, sunk: ['cy'], flare: null, shrunkTo: null, storm: true })
    expect(state.ships.cy.sunk).toEqual({ round: 10, hpAtRoundStart: 1 })
    state = playRound(next(state))
    expect(state.summaries[10].storm).toBe(true)
    expect(afloat(state)).toEqual([])
    expect(rules.finishingOrder(next(state))).toEqual([['ana', 'bo', 'di'], ['cy']])
  })

  it('leaves no way to outlast the storm: a full-strength ship that only ever moves sinks with the rest', () => {
    let state = holdThrough(game({ ana: tile(2, 2), bo: tile(3, 3) }), 8)
    for (const to of [tile(2, 3), tile(2, 2), tile(2, 3)]) {
      state = playRound(next(state), { ana: move(to) })
      expect(state.summaries.at(-1)!.storm).toBe(true)
    }
    expect(state.round).toBe(11)
    expect(state.ships.ana.sunk).toEqual({ round: 11, hpAtRoundStart: 1 })
  })

  it('spares the last ship afloat: the storm does not touch a game that is already won', () => {
    let state = next(holdThrough(game({ ana: tile(2, 2), bo: tile(3, 3) }), 9))
    state = playRound(withHp(state, { ana: 1 }), { ana: precision('bo', 3, 3) })
    expect(afloat(state)).toEqual(['ana'])
    expect(state.ships.ana.hp).toBe(1)
    expect(state.summaries.at(-1)!.storm).toBe(false)
  })

  it('always ends: even when nobody ever acts, the storm finishes the game by the last possible round', () => {
    expect(lastPossibleRound()).toBe(11)
    for (const count of [2, 3, 5, 8]) {
      for (let seed = 0; seed < 10; seed++) {
        const players = ['ana', 'bo', 'cy', 'di', 'ed', 'fy', 'gus', 'hal'].slice(0, count)
        let state = rules.onTimer(rules.setup(players, DEFAULT_SETTINGS, at()), at(`drift-${seed}`))
        while (!rules.isOver(state)) {
          expect(state.round).toBeLessThanOrEqual(lastPossibleRound())
          state = rules.onTimer(state, at())
        }
        expect(afloat(state).length).toBeLessThanOrEqual(1)
      }
    }
  })
})

describe("the ghosts' flare", () => {
  const tiles = { ana: tile(2, 1), bo: tile(3, 4), cy: tile(2, 3), di: tile(4, 2) }

  /** Round 3's summary of a game in which di sank in round 1 and nobody did anything after. */
  function afterRoundThree(seed: string): FleetHuntState {
    let state = playRound(withHp(game(tiles), { di: 2 }), { ana: precision('di', 4, 2) })
    state = next(playRound(next(state)))
    return playRound(state, {}, seed)
  }

  it('does not go up while every ship is afloat', () => {
    const state = holdThrough(game(tiles), 3)
    expect(state.summaries.map((summary) => summary.flare)).toEqual([null, null, null])
  })

  it('shows one surviving captain, drawn at random, to everyone every 3 rounds', () => {
    const shown = new Set<string>()
    for (let seed = 0; seed < 40; seed++) {
      const state = afterRoundThree(`flare-${seed}`)
      const flare = state.summaries[2].flare!
      expect(state.summaries.slice(0, 2).map((summary) => summary.flare)).toEqual([null, null])
      expect(['ana', 'bo', 'cy']).toContain(flare.player)
      expect(flare).toEqual({ player: flare.player, quarter: quarterOf(tiles[flare.player as keyof typeof tiles]), shrinks: 0 })
      shown.add(flare.player)
      const sighting = { round: 3, quarter: flare.quarter, shrinks: 0, source: 'flare' }
      for (const viewer of Object.keys(tiles).filter((player) => player !== flare.player)) {
        expect(playerView(state, viewer).intel[flare.player].sightings).toContainEqual(sighting)
      }
      expect(tvView(state).summaries[2].flare).toEqual(flare)
      expect(showsTile(tvView(state), tiles[flare.player as keyof typeof tiles])).toBe(false)
    }
    expect([...shown].sort()).toEqual(['ana', 'bo', 'cy'])
  })

  it('is the same for the same seed', () => {
    expect(afterRoundThree('again').summaries).toEqual(afterRoundThree('again').summaries)
  })
})

describe('ties and the finishing order', () => {
  it('ends on the summary of the round that leaves one ship, then the host moves to game over', () => {
    let state = playRound(withHp(game({ ana: tile(0, 0), bo: tile(2, 2) }), { bo: 2 }), { ana: precision('bo', 2, 2) })
    expect(state.phase).toBe('summary')
    expect(tvView(state).finishingOrder).toBeNull()
    expect(rules.isOver(state)).toBe(false)
    state = next(state)
    expect(state.phase).toBe('over')
    expect(rules.isOver(state)).toBe(true)
    expect(rules.finishingOrder(state)).toEqual([['ana'], ['bo']])
    expect(tvView(state).finishingOrder).toEqual([['ana'], ['bo']])
    expect(playerView(state, 'bo').finishingOrder).toEqual([['ana'], ['bo']])
    expect(next(state)).toBe(state)
    expect(phaseSeconds(state)).toBeNull()
  })

  it('gives the win to the ship with the most hit points at the start of the round when the last ships sink together', () => {
    const start = withHp(game({ ana: tile(0, 0), bo: tile(2, 2) }), { ana: 2, bo: 1 })
    const state = next(playRound(start, { ana: precision('bo', 2, 2), bo: precision('ana', 0, 0) }))
    expect(afloat(state)).toEqual([])
    expect(rules.isOver(state)).toBe(true)
    expect(rules.finishingOrder(state)).toEqual([['ana'], ['bo']])
  })

  it('shares the win when they began that round level', () => {
    const start = withHp(game({ ana: tile(0, 0), bo: tile(2, 2), cy: tile(4, 4) }), { ana: 2, bo: 2, cy: 1 })
    let state = playRound(start, { ana: wideNet('cy', 4, 4), bo: wideNet('cy', 3, 3) })
    state = playRound(next(state), { ana: precision('bo', 2, 2), bo: precision('ana', 0, 0) })
    expect(rules.finishingOrder(next(state))).toEqual([['ana', 'bo'], ['cy']])
  })

  it('ranks the last ship afloat first, then the sunk in reverse order of sinking, same-round sinkings by hit points', () => {
    const tiles = { ana: tile(0, 0), bo: tile(2, 2), cy: tile(4, 4), di: tile(5, 0), ed: tile(1, 4) }
    let state = withHp(game(tiles), { cy: 2, di: 1, ed: 2 })
    state = playRound(state, { ana: precision('ed', 1, 4) })
    state = playRound(next(state), { ana: precision('cy', 4, 4), bo: wideNet('di', 5, 0) })
    state = playRound(next(state), { ana: precision('bo', 2, 2) })
    state = playRound(next(state), { ana: wideNet('bo', 2, 2) })
    expect(rules.finishingOrder(next(state))).toEqual([['ana'], ['bo'], ['cy'], ['di'], ['ed']])
  })

  it('ties ships that sink in the same round from the same hit points', () => {
    const tiles = { ana: tile(0, 0), bo: tile(2, 2), cy: tile(4, 4) }
    const state = playRound(withHp(game(tiles), { bo: 1, cy: 1 }), { ana: wideNet('bo', 2, 2), bo: wideNet('cy', 4, 4) })
    expect(rules.finishingOrder(next(state))).toEqual([['ana'], ['bo', 'cy']])
  })

  it('ranks ships still afloat by hit points if the game is stopped early', () => {
    const state = playRound(game({ ana: tile(0, 0), bo: tile(2, 2), cy: tile(4, 4) }), { ana: wideNet('bo', 2, 2) })
    expect(rules.finishingOrder(state)).toEqual([['ana', 'cy'], ['bo']])
  })
})
