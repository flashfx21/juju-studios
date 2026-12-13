// ABOUTME: Fleet Hunt's sample screens for the admin Screens page: short games played by the real rules with scripted moves,
// ABOUTME: stopped at each moment worth checking. Tapping through a sample carries on with the real rules.
import { useState, type ComponentType } from 'react'
import { seededRandom } from '../../engine/seededRandom'
import { SAMPLE_ME, SAMPLE_NAMES, sampleContext } from '../room/samplePlayers'
import type { ScreenSample } from '../screenSamples'
import type { PlayerId, RulesContext } from '../types'
import { PhoneScreen, type Choice } from './PhoneScreen'
import { DEFAULT_SETTINGS, playerView, rules, type Action, type FleetHuntState, type Tile } from './rules'

/** Seconds on the clock in the placement and choosing samples. */
const SECONDS_LEFT = 14

const KALI = 'kalibear'
const RUBY = 'rubyred'
const SAD = 'sadrique'
const GEE = 'geegee'

function seeded(): RulesContext {
  return { now: 0, random: seededRandom('fleet-hunt-samples') }
}

const tile = (row: number, col: number): Tile => ({ row, col })
const precision = (target: PlayerId, row: number, col: number): Action => ({ type: 'precision', target, tile: tile(row, col) })
const wideNet = (target: PlayerId, row: number, col: number): Action => ({ type: 'wide-net', target, center: tile(row, col) })

/** A game with only the ships listed placed; the players are the keys, in order. */
function place(players: PlayerId[], tiles: Record<PlayerId, Tile>): FleetHuntState {
  let state = rules.setup(players, DEFAULT_SETTINGS, seeded())
  for (const [player, where] of Object.entries(tiles)) state = rules.onInput(state, player, { type: 'place', tile: where }, seeded())
  return state
}

function lockIn(state: FleetHuntState, actions: Record<PlayerId, Action>): FleetHuntState {
  for (const [player, action] of Object.entries(actions)) state = rules.onInput(state, player, { type: 'act', action }, seeded())
  return state
}

/** Plays a round to its summary: the actions given are locked in and everyone else holds. */
function play(state: FleetHuntState, actions: Record<PlayerId, Action> = {}): FleetHuntState {
  const locked = lockIn(state, actions)
  return locked.phase === 'choosing' ? rules.onTimer(locked, seeded()) : locked
}

const next = (state: FleetHuntState) => rules.onTimer(state, seeded())

/** Rounds in which nobody acts, up to the summary of `lastRound`. */
function drift(state: FleetHuntState, lastRound: number): FleetHuntState {
  while (state.round < lastRound || state.phase === 'choosing') state = state.phase === 'summary' ? next(state) : play(state)
  return state
}

const FIVE: Record<PlayerId, Tile> = { [SAMPLE_ME]: tile(2, 2), [KALI]: tile(1, 4), [RUBY]: tile(4, 1), [SAD]: tile(3, 5), [GEE]: tile(0, 0) }

const SIX: Record<PlayerId, Tile> = { ...FIVE, jmohawk: tile(5, 3) }

/** A five-captain game: Juju nets KaliBear, takes two hits, GeeGee sinks, the ring closes, and Juju fights on with 1 HP. */
function mainGame() {
  const players = Object.keys(FIVE)
  const placement = place(players, { [KALI]: FIVE[KALI], [RUBY]: FIVE[RUBY] })
  const roundOne = place(players, FIVE)
  const netHit = play(roundOne, { [SAMPLE_ME]: wideNet(KALI, 1, 4), [RUBY]: precision(GEE, 0, 0) })
  const hit = play(next(netHit), { [SAMPLE_ME]: precision(KALI, 0, 3), [KALI]: wideNet(SAMPLE_ME, 2, 1), [RUBY]: wideNet(SAMPLE_ME, 3, 2), [SAD]: wideNet(GEE, 0, 0) })
  const roundThree = next(hit)
  const waiting = lockIn(roundThree, { [SAMPLE_ME]: wideNet(KALI, 1, 4), [KALI]: { type: 'hold' }, [SAD]: { type: 'hold' } })
  const ring = play(roundThree, { [SAMPLE_ME]: wideNet(KALI, 1, 4) })
  const sunk = play(roundThree, { [SAMPLE_ME]: wideNet(KALI, 1, 4), [KALI]: wideNet(SAMPLE_ME, 2, 2) })
  return { placement, roundOne, netHit, hit, roundThree, waiting, ring, finalGrid: next(ring), sunk, watching: next(sunk) }
}

/** Two precision shots at RubyRed: a miss, then a hit. */
function precisionGame() {
  let state = place(Object.keys(FIVE), FIVE)
  state = next(play(state, { [SAMPLE_ME]: precision(RUBY, 4, 2) }))
  return next(play(state, { [SAMPLE_ME]: precision(RUBY, 4, 1) }))
}

const THREE: Record<PlayerId, Tile> = { [SAMPLE_ME]: tile(2, 2), [KALI]: tile(1, 4), [RUBY]: tile(4, 1) }

/** Three captains who mostly wait: the storm breaks in round 9 and sinks whoever is left in round 11. */
function stormGame() {
  let state = play(place(Object.keys(THREE), THREE), { [SAMPLE_ME]: wideNet(KALI, 1, 4) })
  state = next(drift(state, 8))
  const storm = play(state, { [SAMPLE_ME]: precision(RUBY, 3, 3) })
  return { storm, shared: next(drift(storm, 11)) }
}

/** Juju sinks both opponents by round 3. */
function winningGame() {
  let state = play(place(Object.keys(THREE), THREE), { [SAMPLE_ME]: precision(KALI, 1, 4), [RUBY]: wideNet(KALI, 1, 4) })
  state = play(next(state), { [SAMPLE_ME]: precision(RUBY, 4, 1) })
  return next(play(next(state), { [SAMPLE_ME]: wideNet(RUBY, 4, 1) }))
}

function phone(start: FleetHuntState, startChoice?: Choice): ComponentType {
  return function Phone() {
    const [state, setState] = useState(start)
    const timed = state.phase === 'placement' || state.phase === 'choosing'
    return (
      <PhoneScreen
        view={playerView(state, SAMPLE_ME)}
        names={SAMPLE_NAMES}
        isHost
        secondsLeft={timed ? SECONDS_LEFT : null}
        onPlace={(where) => setState((s) => rules.onInput(s, SAMPLE_ME, { type: 'place', tile: where }, sampleContext()))}
        onAct={(action) => setState((s) => rules.onInput(s, SAMPLE_ME, { type: 'act', action }, sampleContext()))}
        onNext={() => setState((s) => rules.onTimer(s, sampleContext()))}
        startChoice={startChoice}
      />
    )
  }
}

const main = mainGame()
const storm = stormGame()

function sample(id: string, name: string, state: FleetHuntState, startChoice?: Choice): ScreenSample {
  return { id, name, Phone: phone(state, startChoice) }
}

export const SAMPLES: ScreenSample[] = [
  sample('placement', 'Placing your ship, 2 of 5 placed', main.placement),
  sample('choosing', 'Round 1, nothing picked', main.roundOne),
  sample('choosing-six', 'Round 1 with six captains: two rows of ships', place(Object.keys(SIX), SIX), { action: 'wide-net', path: [], target: 'jmohawk', aim: null }),
  sample('move', 'Move, one step of two tapped', main.roundOne, { action: 'move', path: [tile(2, 3)], target: null, aim: null }),
  sample('aim-wide', 'Aiming a wide net: a fading hit area, a fresh miss, a known quarter', main.roundThree, { action: 'wide-net', path: [], target: KALI, aim: tile(1, 3) }),
  sample('aim-precision', 'Aiming a precision shot: an exact hit and a fading miss', precisionGame(), { action: 'precision', path: [], target: RUBY, aim: tile(3, 1) }),
  sample('locked', 'Locked in and waiting, 3 of 4 in', main.waiting),
  sample('summary-hit', 'Round result: hit by two captains, one ship sinks', main.hit),
  sample('summary-net', 'Round result: your wide net hit', main.netHit),
  sample('ring', 'Round result: the ring closes and the flare goes up', main.ring),
  sample('final-grid', 'The 4x4 grid: Wide net is off', main.finalGrid, { action: 'precision', path: [], target: KALI, aim: null }),
  sample('storm', 'Round result: the storm breaks', storm.storm),
  sample('sunk', 'Round result: your ship sank', main.sunk),
  sample('watching', 'Sunk and watching', main.watching),
  sample('over-win', 'Game over: you win', winningGame()),
  sample('over-shared', 'Game over: a shared win', storm.shared),
]
