// ABOUTME: Tests for the words and marks on Fleet Hunt's phone screen: tile and action names, what recent shots say about a tile,
// ABOUTME: the latest sighting, and each round's private and public news. Views come from games played by the real rules.
import { describe, expect, it } from 'vitest'
import { seededRandom } from '../../engine/seededRandom'
import type { RulesContext } from '../types'
import { actionText, agoText, hitsOnMe, markAt, markText, myActionResult, recentSighting, roundNews, tileMarks, tileName } from './format'
import { DEFAULT_SETTINGS, playerView, rules, type Action, type FleetHuntState, type Tile } from './rules'

const NAMES = { ana: 'Ana', bo: 'Bo', cy: 'Cy' }

function at(): RulesContext {
  return { now: 0, random: seededRandom('words') }
}

function tile(row: number, col: number): Tile {
  return { row, col }
}

/** A three-captain game in round 1: Ana in the north-west, Bo in the north-east, Cy in the south-west. */
function game(): FleetHuntState {
  let state = rules.setup(['ana', 'bo', 'cy'], DEFAULT_SETTINGS, at())
  for (const [player, where] of Object.entries({ ana: tile(2, 2), bo: tile(1, 4), cy: tile(4, 1) })) {
    state = rules.onInput(state, player, { type: 'place', tile: where }, at())
  }
  return state
}

/** Plays a round to its summary; everyone not listed holds. */
function play(state: FleetHuntState, actions: Record<string, Action> = {}): FleetHuntState {
  for (const [player, action] of Object.entries(actions)) state = rules.onInput(state, player, { type: 'act', action }, at())
  return state.phase === 'choosing' ? rules.onTimer(state, at()) : state
}

const next = (state: FleetHuntState) => rules.onTimer(state, at())

describe('names', () => {
  it('names tiles from 1, rounds ago in words, and actions in a few words', () => {
    expect(tileName(tile(2, 3))).toBe('Row 3, column 4')
    expect([agoText(0), agoText(1), agoText(2)]).toEqual(['this round', 'last round', '2 rounds ago'])
    expect(actionText({ type: 'hold' }, NAMES)).toBe('Hold')
    expect(actionText(null, NAMES)).toBe('Hold')
    expect(actionText({ type: 'move', path: [tile(2, 3)] }, NAMES)).toBe('Move 1 step')
    expect(actionText({ type: 'move', path: [tile(2, 3), tile(2, 4)] }, NAMES)).toBe('Move 2 steps')
    expect(actionText({ type: 'precision', target: 'bo', tile: tile(0, 0) }, NAMES)).toBe('Precision on Bo')
    expect(actionText({ type: 'wide-net', target: 'cy', center: tile(0, 0) }, NAMES)).toBe('Wide net on Cy')
  })
})

describe('marks on an opponent grid', () => {
  it('marks a wide net hit as an area, a precision hit as a hit and anything else as a miss, with its age', () => {
    let state = next(play(game(), { ana: { type: 'wide-net', target: 'bo', center: tile(1, 4) } }))
    let marks = tileMarks(playerView(state, 'ana').intel.bo, state.round)
    expect(markAt(marks, tile(0, 3))).toEqual({ kind: 'area', age: 1 })
    expect(markAt(marks, tile(3, 3))).toBeUndefined()
    expect(markText(markAt(marks, tile(0, 3))!)).toBe('hit somewhere in this net last round')

    state = next(play(state, { ana: { type: 'precision', target: 'bo', tile: tile(0, 3) } }))
    marks = tileMarks(playerView(state, 'ana').intel.bo, state.round)
    expect(markAt(marks, tile(0, 3))).toEqual({ kind: 'miss', age: 1 })
    expect(markAt(marks, tile(1, 4))).toEqual({ kind: 'area', age: 2 })
    expect(markText(markAt(marks, tile(0, 3))!)).toBe('miss last round')

    state = next(play(state, { ana: { type: 'precision', target: 'bo', tile: tile(1, 4) } }))
    marks = tileMarks(playerView(state, 'ana').intel.bo, state.round)
    expect(markAt(marks, tile(1, 4))).toEqual({ kind: 'hit', age: 1 })
    expect(markAt(marks, tile(0, 3))).toEqual({ kind: 'miss', age: 2 })
    expect(markText(markAt(marks, tile(1, 4))!)).toBe('hit here last round')
  })

  it('drops a mark once it is more than 2 rounds old', () => {
    let state = next(play(game(), { ana: { type: 'precision', target: 'bo', tile: tile(0, 0) } }))
    state = next(play(next(play(state))))
    expect(state.round).toBe(4)
    expect(tileMarks(playerView(state, 'ana').intel.bo, state.round).size).toBe(0)
  })

  it('keeps the latest quarter a ship was seen in, for 2 rounds', () => {
    let state = next(play(game(), { bo: { type: 'wide-net', target: 'ana', center: tile(2, 2) } }))
    expect(recentSighting(playerView(state, 'ana').intel.bo, state.round)).toEqual({ round: 1, quarter: 'ne', shrinks: 0, source: 'hit' })
    expect(recentSighting(playerView(state, 'ana').intel.cy, state.round)).toBeNull()
    state = next(play(next(play(state))))
    expect(recentSighting(playerView(state, 'ana').intel.bo, state.round)).toBeNull()
  })
})

describe("a round's news", () => {
  it('says who hit you, how hard and from which quarters', () => {
    const state = play(game(), { bo: { type: 'wide-net', target: 'ana', center: tile(2, 2) }, cy: { type: 'precision', target: 'ana', tile: tile(2, 2) } })
    expect(hitsOnMe(playerView(state, 'ana'), 1, NAMES)).toEqual({ who: 'Bo and Cy', damage: 3, from: 'From quarters: north-east, south-west' })
    expect(hitsOnMe(playerView(state, 'bo'), 1, NAMES)).toBeNull()
    const one = play(game(), { bo: { type: 'wide-net', target: 'ana', center: tile(2, 2) } })
    expect(hitsOnMe(playerView(one, 'ana'), 1, NAMES)).toEqual({ who: 'Bo', damage: 1, from: 'From their north-east quarter' })
  })

  it('says what your own action did', () => {
    const hit = play(game(), { ana: { type: 'wide-net', target: 'bo', center: tile(1, 4) } })
    expect(myActionResult(playerView(hit, 'ana'), 1, NAMES)).toEqual({ did: 'Wide net on Bo', result: 'Hit: 1 damage, somewhere under the net' })
    const exact = play(game(), { ana: { type: 'precision', target: 'bo', tile: tile(1, 4) } })
    expect(myActionResult(playerView(exact, 'ana'), 1, NAMES)).toEqual({ did: 'Precision on Bo', result: 'Hit: 2 damage' })
    const miss = play(game(), { ana: { type: 'precision', target: 'bo', tile: tile(0, 0) } })
    expect(myActionResult(playerView(miss, 'ana'), 1, NAMES)).toEqual({ did: 'Precision on Bo', result: 'Miss' })
    const moved = play(game(), { ana: { type: 'move', path: [tile(2, 3)] } })
    expect(myActionResult(playerView(moved, 'ana'), 1, NAMES)).toEqual({ did: 'Move 1 step' })
    expect(myActionResult(playerView(play(game()), 'ana'), 1, NAMES)).toEqual({ did: 'Hold', result: 'No action in time' })
  })

  it('lists what everyone saw, and never who fired', () => {
    const state = play(game(), { bo: { type: 'wide-net', target: 'ana', center: tile(2, 2) }, cy: { type: 'precision', target: 'ana', tile: tile(2, 2) } })
    const view = playerView(state, 'bo')
    expect(roundNews(view.summaries[0], view, NAMES)).toEqual(['Ana lost 3 HP and sank'])
    expect(roundNews(view.summaries[0], playerView(state, 'ana'), NAMES)).toEqual(['You lost 3 HP and sank'])
    const quiet = playerView(play(game()), 'ana')
    expect(roundNews(quiet.summaries[0], quiet, NAMES)).toEqual(['No ship lost any HP'])
  })

  it('reports the flare, the ring closing and the storm', () => {
    let state = next(play(game(), { bo: { type: 'wide-net', target: 'ana', center: tile(2, 2) }, cy: { type: 'precision', target: 'ana', tile: tile(2, 2) } }))
    state = play(next(play(state)))
    const view = playerView(state, 'ana')
    const news = roundNews(view.summaries[2], view, NAMES)
    expect(news[0]).toBe('No ship lost any HP')
    expect(news[1]).toMatch(/^Flare: (Bo is in the north-east|Cy is in the south-west) quarter$/)
    expect(news[2]).toBe('The ring closed: every grid is 4x4. No more wide nets')
    while (state.round < 9 || state.phase === 'choosing') state = state.phase === 'summary' ? next(state) : play(state)
    const stormy = playerView(state, 'bo')
    expect(roundNews(stormy.summaries[8], stormy, NAMES)).toContain('Storm: every ship afloat loses 1 HP each round')
    expect(roundNews(stormy.summaries[8], stormy, NAMES)).toContain('You lost 1 HP')
  })
})
