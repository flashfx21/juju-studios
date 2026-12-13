// ABOUTME: Tests for Fleet Hunt bots: what a captain can work out about a hidden ship from its own view, how the hunter aims,
// ABOUTME: when the runner runs, and that every bot steps off a closing ring. Seeded, so each run checks the same games.
import { describe, expect, it } from 'vitest'
import { seededRandom } from '../../engine/seededRandom'
import type { RulesContext } from '../types'
import { botAction, botPlacement, BOT_KINDS, possibleTiles, type BotKind } from './bots'
import { afloat, DEFAULT_SETTINGS, isOpen, isValidAction, openTiles, playerView, rules, sameTile, wideNetTiles, type Action, type FleetHuntState, type Tile } from './rules'

function at(seed = 'bots'): RulesContext {
  return { now: 0, random: seededRandom(seed) }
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

/** Plays one round (everyone not listed holds) and moves on to the next round's choices. */
function playRound(state: FleetHuntState, actions: Record<string, Action> = {}, seed = 'bots'): FleetHuntState {
  for (const [player, action] of Object.entries(actions)) state = rules.onInput(state, player, { type: 'act', action }, at())
  if (state.phase === 'choosing') state = rules.onTimer(state, at(seed))
  return rules.onTimer(state, at())
}

function atRound(state: FleetHuntState, round: number): FleetHuntState {
  while (state.round < round) state = playRound(state)
  return state
}

function endsOn(action: Action): Tile {
  if (action.type !== 'move') throw new Error(`Expected a move, got ${action.type}`)
  return action.path[action.path.length - 1]
}

describe('placement', () => {
  it('puts the ship on a tile of the grid, the same one for the same seed', () => {
    const view = playerView(rules.setup(['ana', 'bo'], DEFAULT_SETTINGS, at()), 'ana')
    const random = seededRandom('place')
    for (let i = 0; i < 50; i++) expect(isOpen(botPlacement(view, random), 0)).toBe(true)
    expect(botPlacement(view, seededRandom('same'))).toEqual(botPlacement(view, seededRandom('same')))
  })
})

describe('what a captain can work out', () => {
  const tiles = { ana: tile(5, 5), bo: tile(2, 2) }

  it('starts with the whole grid', () => {
    expect(possibleTiles(playerView(game(tiles), 'ana'), 'bo')).toHaveLength(36)
  })

  it("narrows to the net's tiles after a wide net hit, and rules them out after a miss", () => {
    const hit = playRound(game(tiles), { ana: { type: 'wide-net', target: 'bo', center: tile(2, 2) } })
    expect(possibleTiles(playerView(hit, 'ana'), 'bo')).toEqual(wideNetTiles(tile(2, 2), 0))
    const miss = playRound(game(tiles), { ana: { type: 'wide-net', target: 'bo', center: tile(4, 4) } })
    expect(possibleTiles(playerView(miss, 'ana'), 'bo')).toHaveLength(27)
  })

  it('lets the ship move again each round after', () => {
    let state = playRound(game(tiles), { ana: { type: 'precision', target: 'bo', tile: tile(2, 2) } })
    expect(possibleTiles(playerView(state, 'ana'), 'bo')).toEqual([tile(2, 2)])
    state = playRound(state)
    expect(possibleTiles(playerView(state, 'ana'), 'bo')).toHaveLength(13)
  })

  it('narrows to a quarter when the opponent gives itself away with a hit, and pushes the tiles in when a ring closes', () => {
    let state = playRound(game(tiles), { bo: { type: 'precision', target: 'ana', tile: tile(5, 5) } })
    expect(possibleTiles(playerView(state, 'ana'), 'bo')).toHaveLength(9)
    state = atRound(playRound(game(tiles)), 3)
    state = playRound(state, { bo: { type: 'wide-net', target: 'ana', center: tile(5, 5) } })
    expect(state.shrinks).toBe(1)
    expect(possibleTiles(playerView(state, 'ana'), 'bo')).toEqual([tile(1, 1), tile(1, 2), tile(2, 1), tile(2, 2)])
  })

  it('never rules out the tile a ship is really on, whatever the bots do', () => {
    const kinds: BotKind[] = ['hunter', 'runner', 'searcher', 'dodger', 'hunter']
    for (let seed = 0; seed < 25; seed++) {
      const ctx = at(`truth-${seed}`)
      const players = kinds.map((kind, seat) => `${kind}-${seat}`)
      let state = rules.onTimer(rules.setup(players, DEFAULT_SETTINGS, ctx), ctx)
      while (!rules.isOver(state)) {
        for (const player of afloat(state)) {
          const view = playerView(state, player)
          for (const opponent of afloat(state).filter((other) => other !== player)) {
            const where = state.ships[opponent].tile!
            expect(possibleTiles(view, opponent).some((possible) => sameTile(possible, where))).toBe(true)
          }
          const action = botAction(kinds[players.indexOf(player)], view, ctx.random)
          expect(isValidAction(state, player, action)).toBe(true)
          state = rules.onInput(state, player, { type: 'act', action }, ctx)
        }
        state = rules.onTimer(state, ctx)
      }
    }
  })
})

describe('the hunter', () => {
  it('follows a wide net hit with a net over the same tiles, on the ship it found rather than one it knows nothing about', () => {
    const start = game({ ana: tile(5, 5), bo: tile(2, 2), cy: tile(0, 4) })
    const state = playRound(start, { ana: { type: 'wide-net', target: 'bo', center: tile(2, 2) } })
    for (let seed = 0; seed < 10; seed++) {
      expect(botAction('hunter', playerView(state, 'ana'), seededRandom(`aim-${seed}`))).toEqual({ type: 'wide-net', target: 'bo', center: tile(2, 2) })
    }
  })

  it('leads a ship it has pinned to one tile with a net that covers where it could move to', () => {
    const start = game({ ana: tile(5, 5), bo: tile(0, 0) })
    const state = playRound(start, { ana: { type: 'precision', target: 'bo', tile: tile(0, 0) } })
    expect(state.ships.bo.hp).toBe(1)
    const shot = botAction('hunter', playerView(state, 'ana'), seededRandom('lead'))
    expect(shot).toEqual({ type: 'wide-net', target: 'bo', center: tile(1, 1) })
  })

  it('fires precision shots on the 4x4 grid, where there is no wide net, into the quarter it saw the ship in', () => {
    let state = atRound(game({ ana: tile(2, 2), bo: tile(3, 3) }), 4)
    state = playRound(state, { bo: { type: 'precision', target: 'ana', tile: tile(2, 2) } })
    expect(state.shrinks).toBe(1)
    for (let seed = 0; seed < 20; seed++) {
      const shot = botAction('hunter', playerView(state, 'ana'), seededRandom(`sure-${seed}`))
      expect(shot).toMatchObject({ type: 'precision', target: 'bo' })
      if (shot.type === 'precision') expect([tile(3, 3), tile(3, 4), tile(4, 3), tile(4, 4)]).toContainEqual(shot.tile)
    }
  })

  it('never aims at a sunk ship', () => {
    let state = game({ ana: tile(5, 5), bo: tile(2, 2), cy: tile(3, 3) })
    state = { ...state, ships: { ...state.ships, bo: { ...state.ships.bo, hp: 2 } } }
    state = playRound(state, { ana: { type: 'precision', target: 'bo', tile: tile(2, 2) } })
    for (let seed = 0; seed < 20; seed++) {
      const shot = botAction('hunter', playerView(state, 'ana'), seededRandom(`left-${seed}`))
      expect(shot).toMatchObject({ target: 'cy' })
    }
  })
})

describe('the runner', () => {
  const tiles = { ana: tile(2, 2), bo: tile(5, 5) }

  it('moves 2 in a straight line the round after it is hit, which clears a net centered on it', () => {
    const state = playRound(game(tiles), { bo: { type: 'wide-net', target: 'ana', center: tile(2, 2) } })
    for (let seed = 0; seed < 20; seed++) {
      const to = endsOn(botAction('runner', playerView(state, 'ana'), seededRandom(`run-${seed}`)))
      expect([tile(0, 2), tile(4, 2), tile(2, 0), tile(2, 4)]).toContainEqual(to)
    }
  })

  it('shoots like the hunter while nobody has found it', () => {
    const state = playRound(game(tiles), { ana: { type: 'wide-net', target: 'bo', center: tile(4, 4) } })
    const view = playerView(state, 'ana')
    expect(botAction('runner', view, seededRandom('calm'))).toEqual(botAction('hunter', view, seededRandom('calm')))
    expect(botAction('runner', view, seededRandom('calm')).type).toBe('wide-net')
  })

  it("runs the round after the ghosts' flare shows it", () => {
    const three = { ana: tile(2, 2), bo: tile(3, 3), cy: tile(2, 3) }
    let ran = 0
    for (let seed = 0; seed < 12; seed++) {
      let state = game(three)
      state = { ...state, ships: { ...state.ships, cy: { ...state.ships.cy, hp: 2 } } }
      state = playRound(state, { bo: { type: 'precision', target: 'cy', tile: tile(2, 3) } })
      state = playRound(playRound(state), {}, `flare-${seed}`)
      const shown = state.summaries[2].flare!.player
      const action = botAction('runner', playerView(state, 'ana'), seededRandom('seen'))
      expect(action.type === 'move').toBe(shown === 'ana')
      if (shown === 'ana') ran++
    }
    expect(ran).toBeGreaterThan(0)
    expect(ran).toBeLessThan(12)
  })

  it('never runs onto a ring that closes this round', () => {
    let state = atRound(game({ ana: tile(2, 2), bo: tile(5, 5) }), 2)
    state = playRound(state, { bo: { type: 'wide-net', target: 'ana', center: tile(2, 2) } })
    expect(state.round).toBe(3)
    for (let seed = 0; seed < 20; seed++) {
      const to = endsOn(botAction('runner', playerView(state, 'ana'), seededRandom(`edge-${seed}`)))
      expect([tile(4, 2), tile(2, 4)]).toContainEqual(to)
    }
  })

})

describe('every bot', () => {
  it('steps off a ring that closes this round, onto a tile that stays open', () => {
    const state = atRound(game({ ana: tile(0, 0), bo: tile(2, 5), cy: tile(2, 2) }), 3)
    for (const kind of BOT_KINDS) {
      for (const player of ['ana', 'bo']) {
        for (let seed = 0; seed < 10; seed++) {
          const to = endsOn(botAction(kind, playerView(state, player), seededRandom(`ring-${seed}`)))
          expect(isOpen(to, 1)).toBe(true)
        }
      }
    }
    expect(botAction('hunter', playerView(state, 'cy'), seededRandom('safe')).type).not.toBe('move')
    expect(botAction('hunter', playerView(atRound(game({ ana: tile(0, 0), bo: tile(2, 5) }), 2), 'ana'), seededRandom('early')).type).not.toBe('move')
  })

  it('chooses the same action from the same view and seed', () => {
    const state = playRound(game({ ana: tile(1, 4), bo: tile(2, 2), cy: tile(4, 0) }), { bo: { type: 'wide-net', target: 'ana', center: tile(1, 4) } })
    for (const kind of BOT_KINDS) {
      const view = playerView(state, 'ana')
      expect(botAction(kind, view, seededRandom('twice'))).toEqual(botAction(kind, view, seededRandom('twice')))
    }
  })
})

describe('the searcher and the dodger', () => {
  it('fires wide nets at random tiles of ships still afloat', () => {
    let state = game({ ana: tile(5, 5), bo: tile(2, 2), cy: tile(3, 3) })
    state = { ...state, ships: { ...state.ships, bo: { ...state.ships.bo, hp: 2 } } }
    state = playRound(state, { ana: { type: 'precision', target: 'bo', tile: tile(2, 2) } })
    const random = seededRandom('search')
    const centers = new Set<string>()
    for (let i = 0; i < 60; i++) {
      const shot = botAction('searcher', playerView(state, 'ana'), random)
      expect(shot).toMatchObject({ type: 'wide-net', target: 'cy' })
      if (shot.type === 'wide-net') centers.add(JSON.stringify(shot.center))
    }
    expect(centers.size).toBeGreaterThan(openTiles(0).length / 3)
  })

  it('searches with precision shots once the grid is 4x4', () => {
    const state = atRound(game({ ana: tile(2, 2), bo: tile(3, 3) }), 4)
    const random = seededRandom('late')
    for (let i = 0; i < 30; i++) {
      const shot = botAction('searcher', playerView(state, 'ana'), random)
      expect(shot).toMatchObject({ type: 'precision', target: 'bo' })
      expect(isValidAction(state, 'ana', shot)).toBe(true)
    }
  })

  it('moves every round and never fires', () => {
    const state = game({ ana: tile(0, 0), bo: tile(2, 2) })
    const random = seededRandom('dodge')
    for (let i = 0; i < 30; i++) expect(botAction('dodger', playerView(state, 'ana'), random).type).toBe('move')
    const small = atRound(game({ ana: tile(2, 2), bo: tile(3, 3) }), 7)
    expect(botAction('dodger', playerView(small, 'ana'), random).type).toBe('move')
  })
})
