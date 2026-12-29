// ABOUTME: Zero In's sample screens for the admin Screens page: games played by the real rules with seeded guesses,
// ABOUTME: stopped at each moment worth checking. Tapping through a sample carries on with the real rules.
import { useState, type ComponentType } from 'react'
import { seededRandom } from '../../engine/seededRandom'
import { SAMPLE_ME, SAMPLE_NAMES, sampleContext, samplePlayerIds, useSampleLooks } from '../room/samplePlayers'
import { TvFrame } from '../room/TvFrame'
import type { ScreenSample } from '../screenSamples'
import type { PlayerId } from '../types'
import { PhoneScreen } from './PhoneScreen'
import { botGuess, privateView, publicState, stateForPhone } from './roomViews'
import { currentRound, DEFAULT_SETTINGS, rules, type ZeroInSettings, type ZeroInState } from './rules'
import { TvScreen } from './TvScreen'
import { zeroInRoundLabel, zeroInStatus } from './tvText'
import { manifest } from './manifest'

const PLAYERS = samplePlayerIds()
const SETTINGS: ZeroInSettings = { ...DEFAULT_SETTINGS, rounds: 5 }
/** Seconds on the clock in the guessing samples. */
const SECONDS_LEFT = 24
/** Seconds on the clock in the sample that is nearly out of time. */
const LOW_SECONDS = 5

const lock = (state: ZeroInState, player: PlayerId, value: number) => rules.onInput(state, player, { type: 'lock', value }, sampleContext())
const tick = (state: ZeroInState) => rules.onTimer(state, sampleContext())

/** A seeded guess at the question on screen: every other player is sharp, the rest are looser. */
function seededGuess(state: ZeroInState, player: PlayerId, random: () => number): number {
  const round = currentRound(state)
  return botGuess(round.question, round.final, PLAYERS.indexOf(player) % 2 === 0 ? 'sharp' : 'casual', random)
}

interface RoundPlan {
  /** Players who never guess this round. */
  skip?: PlayerId[]
  /** Guesses chosen for the moment, by player. Everyone else's is seeded. */
  chosen?: Record<PlayerId, number>
}

/** Everyone not skipped locks in a guess; with someone skipped, the timer ends the round. */
function playRound(state: ZeroInState, random: () => number, { skip = [], chosen = {} }: RoundPlan = {}): ZeroInState {
  let next = state
  for (const player of PLAYERS) {
    if (!skip.includes(player)) next = lock(next, player, chosen[player] ?? seededGuess(state, player, random))
  }
  return next.phase === 'guessing' ? tick(next) : next
}

/** One seeded five-round game, stopped at each moment the samples show. */
function moments() {
  const random = seededRandom('zero-in-samples')
  let state = rules.setup(PLAYERS, SETTINGS, { now: 0, random })
  const firstReveal = playRound(state, random)
  // Round 2: Juju hits the answer exactly.
  state = tick(firstReveal)
  const exactReveal = playRound(state, random, { chosen: { [SAMPLE_ME]: currentRound(state).question.answer } })
  // Round 3: two players are in before Juju types a guess; Juju and two more then lock in.
  let guessing = tick(exactReveal)
  for (const player of PLAYERS.slice(1, 3)) guessing = lock(guessing, player, seededGuess(guessing, player, random))
  const mine = seededGuess(guessing, SAMPLE_ME, random)
  const typed = rules.onInput(guessing, SAMPLE_ME, { type: 'draft', value: mine }, sampleContext())
  let locked = lock(typed, SAMPLE_ME, mine)
  for (const player of PLAYERS.slice(3, 5)) locked = lock(locked, player, seededGuess(locked, player, random))
  // Juju runs out of time in one telling of the round; in the one the game carries on from, Angie does.
  const missedReveal = playRound(guessing, random, { skip: [SAMPLE_ME] })
  const reveal = playRound(guessing, random, { skip: ['angie'] })
  const beforeFinal = playRound(tick(reveal), random)
  // The final round: Juju stays under the answer and RubyRed goes over it, so the reveal has both.
  const finalGuessing = tick(beforeFinal)
  const { answer } = currentRound(finalGuessing).question
  const finalReveal = playRound(finalGuessing, random, { chosen: { [SAMPLE_ME]: Math.floor(answer * 0.9), rubyred: Math.ceil(answer * 1.2) + 1 } })
  // Everyone who guesses goes over, each a little further than the last, and Angie never guesses.
  const over = Object.fromEntries(PLAYERS.map((player, i) => [player, answer + Math.ceil(answer * 0.05 * (i + 1))]))
  const everyoneBust = playRound(finalGuessing, random, { skip: ['angie'], chosen: over })
  return { firstReveal, exactReveal, guessing, typed, locked, missedReveal, reveal, beforeFinal, finalGuessing, finalReveal, everyoneBust, final: tick(finalReveal) }
}

/**
 * A second seeded game that ends in ties: Juju and KaliBear are both 1 off every round (under in the final round),
 * which shares 1st unless someone is exact, and GeeGee and JMohawk share a seeded guess every round.
 */
function tiedFinal(): ZeroInState {
  const random = seededRandom('zero-in-samples-ties')
  let state = rules.setup(PLAYERS, SETTINGS, { now: 0, random })
  while (state.phase !== 'over') {
    const round = currentRound(state)
    const close = round.final ? round.question.answer - 1 : round.question.answer + 1
    const shared = seededGuess(state, 'geegee', random)
    state = tick(playRound(state, random, { chosen: { [SAMPLE_ME]: close, kalibear: close, geegee: shared, jmohawk: shared } }))
  }
  return state
}

function phone(start: ZeroInState, secondsLeft: number): ComponentType {
  return function Phone() {
    const [state, setState] = useState(start)
    const apply = (input: Parameters<typeof rules.onInput>[2]) => setState((s) => rules.onInput(s, SAMPLE_ME, input, sampleContext()))
    // What a phone in a room is given: the masked game with only its own guess put back.
    const mine = stateForPhone(publicState(state), privateView(state, SAMPLE_ME), SAMPLE_ME)
    return (
      <PhoneScreen
        state={mine}
        player={SAMPLE_ME}
        names={SAMPLE_NAMES}
        isHost
        secondsLeft={state.phase === 'guessing' ? secondsLeft : null}
        onDraft={(value) => apply(value === null ? { type: 'clear' } : { type: 'draft', value })}
        onLock={(value) => apply({ type: 'lock', value })}
        onUnlock={() => apply({ type: 'unlock' })}
        onNext={() => setState(tick)}
        summaryAction={
          <button type="button" className="phone-button" data-testid="room-play-again" onClick={() => setState(start)}>
            Play again
          </button>
        }
      />
    )
  }
}

function tv(start: ZeroInState, secondsLeft: number): ComponentType {
  return function Tv() {
    const looks = useSampleLooks()
    const state = publicState(start)
    return (
      <TvFrame title={manifest.title} aside={zeroInRoundLabel(state)} status={zeroInStatus(state)}>
        <TvScreen state={state} looks={looks} secondsLeft={state.phase === 'guessing' ? secondsLeft : null} />
      </TvFrame>
    )
  }
}

const game = moments()

function sample(id: string, name: string, state: ZeroInState, secondsLeft = SECONDS_LEFT): ScreenSample {
  return { id, name, Phone: phone(state, secondsLeft), Tv: tv(state, secondsLeft) }
}

export const SAMPLES: ScreenSample[] = [
  sample('guessing', 'Guessing, nothing typed (round 3 of 5), 2 of 7 locked in', game.guessing),
  sample('guessing-typed', 'Guessing, a guess typed but not locked in', game.typed),
  sample('guessing-low', 'Guessing, 5 seconds left', game.guessing, LOW_SECONDS),
  sample('guessing-locked', 'Guessing, locked in and waiting, 5 of 7', game.locked),
  sample('reveal-first', 'Round result, round 1', game.firstReveal),
  sample('reveal-exact', 'Round result, round 2, Juju on the mark', game.exactReveal),
  sample('reveal', 'Round result, round 3, one player without a guess', game.reveal),
  sample('reveal-missed', 'Round result, round 3, Juju without a guess', game.missedReveal),
  sample('reveal-before-final', 'Round result, round 4, the final round is next', game.beforeFinal),
  sample('final-round', 'Final round: the warning, then the question', game.finalGuessing),
  sample('final-round-reveal', 'Final round result, Juju safe and RubyRed bust', game.finalReveal),
  sample('final-round-all-bust', 'Final round result, everybody bust', game.everyoneBust),
  sample('final', 'Final standings', game.final),
  sample('final-ties', 'Final standings with ties, 1st included', tiedFinal()),
]
