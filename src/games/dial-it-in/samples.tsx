// ABOUTME: Dial It In's sample screens for the admin Screens page: games played by the real rules with seeded guesses,
// ABOUTME: stopped at each moment worth checking. Tapping through a sample carries on with the real rules.
import { useState, type ComponentType } from 'react'
import { seededRandom } from '../../engine/seededRandom'
import { SAMPLE_ME, SAMPLE_NAMES, sampleContext, samplePlayerIds, useSampleLooks } from '../room/samplePlayers'
import { PhoneClock } from '../room/PhoneClock'
import { TvFrame } from '../room/TvFrame'
import type { ScreenSample } from '../screenSamples'
import type { PlayerId } from '../types'
import { PhoneScreen } from './PhoneScreen'
import { botDialGuess, privateView, publicState, stateForPhone } from './roomViews'
import { currentRound, guessersFor, rules, type DialItInState, type DialRange } from './rules'
import { TvScreen } from './TvScreen'
import { dialItInRoundLabel, dialItInStatus } from './tvText'
import './Together.css'
import { manifest } from './manifest'

const PLAYERS = samplePlayerIds()
/** Seconds on the clock in the guessing samples. */
const SECONDS_LEFT = 24
/** Seconds on the clock in the sample that is nearly out of time. */
const LOW_SECONDS = 5

/** The round with its card picked: the clue giver takes the first of the two when they haven't picked yet. */
function picked(state: DialItInState): DialItInState {
  const round = currentRound(state)
  return state.phase === 'guessing' && round.card === null ? rules.onInput(state, round.clueGiver, { type: 'choose', option: 0 }, sampleContext()) : state
}

const guess = (state: DialItInState, player: PlayerId, value: number) => rules.onInput(picked(state), player, { type: 'guess', value }, sampleContext())
const tick = (state: DialItInState) => rules.onTimer(state, sampleContext())

/** A seeded guess at the round's target: every other player reads the clue sharply, the rest loosely. */
function seededGuess(state: DialItInState, player: PlayerId, random: () => number): number {
  const skill = PLAYERS.indexOf(player) % 2 === 0 ? 'sharp' : 'casual'
  return botDialGuess(currentRound(state).target, state.range, skill, random)
}

/** Every guesser but `skip` who hasn't guessed yet locks in a seeded guess; with someone skipped, the timer ends the round. */
function playRound(state: DialItInState, random: () => number, skip?: PlayerId): DialItInState {
  let next = state
  for (const player of guessersFor(state, currentRound(state))) {
    if (player !== skip) next = guess(next, player, seededGuess(state, player, random))
  }
  return next.phase === 'guessing' ? tick(next) : next
}

/** One seeded game where everyone gives the clue once, stopped at each moment the samples show. */
function moments(range: DialRange) {
  const random = seededRandom(`dial-it-in-samples-${range}`)
  let state = rules.setup(PLAYERS, { range, turnsEach: 1 }, { now: 0, random })
  // Round 1: Juju gives the clue. First the two cards to pick from, then two guessers are in.
  const choosing = state
  let giving = state
  for (const player of PLAYERS.slice(1, 3)) giving = guess(giving, player, seededGuess(giving, player, random))
  const firstReveal = playRound(giving, random)
  // Round 2: KaliBear is still picking a card.
  const waitingForCard = tick(firstReveal)
  const secondReveal = playRound(waitingForCard, random)
  // Round 3: RubyRed gives the clue. Two guessers are in before Juju, then Juju and one more.
  let guessing = picked(tick(secondReveal))
  for (const player of PLAYERS.slice(3, 5)) guessing = guess(guessing, player, seededGuess(guessing, player, random))
  let locked = guess(guessing, SAMPLE_ME, seededGuess(guessing, SAMPLE_ME, random))
  locked = guess(locked, 'jmohawk', seededGuess(locked, 'jmohawk', random))
  // Angie never guesses this round.
  const reveal = playRound(guessing, random, 'angie')
  // Round 4: Juju runs out of time.
  const missedReveal = playRound(tick(reveal), random, SAMPLE_ME)
  state = tick(missedReveal)
  while (state.roundIndex < state.rounds.length - 1) state = tick(playRound(state, random))
  const lastReveal = playRound(state, random)
  return { choosing, waitingForCard, giving, firstReveal, secondReveal, guessing, locked, reveal, missedReveal, lastReveal, final: tick(lastReveal) }
}

/** How many scoring steps from the target each guesser lands, round by round, in the game that ends in ties. */
const TIE_STEPS: Record<PlayerId, number>[] = [
  { kalibear: 0, rubyred: 2, sadrique: 2, geegee: 4, jmohawk: 6, angie: 3 },
  { juju: 0, rubyred: 0, sadrique: 0, geegee: 2, jmohawk: 4, angie: 3 },
]

/** The guess that many scoring steps from the round's target, toward the middle of the dial so it stays on it. */
function stepsAway(state: DialItInState, steps: number): number {
  const { target } = currentRound(state)
  const distance = steps * (state.range / 50)
  return target > state.range / 2 ? target - distance : target + distance
}

/** A two-round game (Juju and KaliBear give the clues) with guesses placed so the standings end in ties. */
function tiedMoments() {
  const random = seededRandom('dial-it-in-samples-ties')
  let state = rules.setup(PLAYERS, { range: 100, clueGivers: PLAYERS.slice(0, 2) }, { now: 0, random })
  let lastReveal = state
  for (const steps of TIE_STEPS) {
    for (const [player, away] of Object.entries(steps)) state = guess(state, player, stepsAway(state, away))
    lastReveal = state
    state = tick(state)
  }
  return { lastReveal, final: state }
}

function phone(start: DialItInState, secondsLeft: number): ComponentType {
  return function Phone() {
    const [state, setState] = useState(start)
    // What a phone in a room is given: the masked game with only its own secrets put back.
    const mine = stateForPhone(publicState(state), privateView(state, SAMPLE_ME), SAMPLE_ME)
    const lastRound = state.roundIndex === state.rounds.length - 1
    return (
      <PhoneScreen
        state={mine}
        player={SAMPLE_ME}
        names={SAMPLE_NAMES}
        onGuess={(value) => setState((s) => guess(s, SAMPLE_ME, value))}
        onChoose={(option) => setState((s) => rules.onInput(s, SAMPLE_ME, { type: 'choose', option }, sampleContext()))}
        onUnlock={() => setState((s) => rules.onInput(s, SAMPLE_ME, { type: 'unlock' }, sampleContext()))}
        guessingNote={
          <p className="diit-clock">
            <PhoneClock secondsLeft={secondsLeft} testId="diit-clock" />
          </p>
        }
        revealAction={
          <button type="button" className="phone-button" data-testid="diit-next" onClick={() => setState(tick)}>
            {lastRound ? 'Final standings' : 'Next round'}
          </button>
        }
        summaryAction={
          <button type="button" className="phone-button" data-testid="room-play-again" onClick={() => setState(start)}>
            Play again
          </button>
        }
      />
    )
  }
}

function tv(start: DialItInState, secondsLeft: number): ComponentType {
  return function Tv() {
    const looks = useSampleLooks()
    const state = publicState(start)
    return (
      <TvFrame title={manifest.title} aside={dialItInRoundLabel(state)} status={dialItInStatus(state)}>
        <TvScreen state={state} looks={looks} secondsLeft={state.phase === 'guessing' ? secondsLeft : null} />
      </TvFrame>
    )
  }
}

const full = moments(100)
const short = moments(50)
const tied = tiedMoments()

function sample(id: string, name: string, state: DialItInState, secondsLeft = SECONDS_LEFT): ScreenSample {
  return { id, name, Phone: phone(state, secondsLeft), Tv: tv(state, secondsLeft) }
}

export const SAMPLES: ScreenSample[] = [
  sample('choosing', 'Giving the clue: picking one of two cards (round 1 of 7)', full.choosing),
  sample('waiting-for-card', 'Guessing, while the clue giver picks a card (round 2 of 7)', full.waitingForCard),
  sample('giving', 'Giving the clue (round 1 of 7), 2 of 6 locked in', full.giving),
  sample('reveal-first', 'Round result, round 1, Juju gave the clue', full.firstReveal),
  sample('guessing', 'Guessing, not locked in (round 3 of 7), 2 of 6 locked in', full.guessing),
  sample('guessing-low', 'Guessing, 5 seconds left', full.guessing, LOW_SECONDS),
  sample('guessing-locked', 'Guessing, locked in and waiting, 4 of 6', full.locked),
  sample('reveal', 'Round result, round 3, one player without a guess', full.reveal),
  sample('reveal-missed', 'Round result, round 4, Juju without a guess', full.missedReveal),
  sample('reveal-last', 'Round result, last round', full.lastReveal),
  sample('final', 'Final standings', full.final),
  sample('reveal-bullseyes', 'Round result, three bullseyes (two clue givers, round 2 of 2)', tied.lastReveal),
  sample('final-ties', 'Final standings with ties', tied.final),
  sample('short-giving', '1 to 50: giving the clue', short.giving),
  sample('short-guessing', '1 to 50: guessing, not locked in', short.guessing),
  sample('short-reveal', '1 to 50: round result, round 3', short.reveal),
  sample('short-final', '1 to 50: final standings', short.final),
]
