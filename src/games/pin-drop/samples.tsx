// ABOUTME: Pin Drop's sample screens for the admin Screens page: one game played by the real rules with seeded pins,
// ABOUTME: stopped at each moment worth checking. Tapping through a sample carries on with the real rules.
import { useState, type ComponentType } from 'react'
import { seededRandom } from '../../engine/seededRandom'
import { SAMPLE_ME, sampleContext, samplePlayerIds, useSampleLooks } from '../room/samplePlayers'
import { TvFrame } from '../room/TvFrame'
import type { ScreenSample } from '../screenSamples'
import type { PlayerId } from '../types'
import { botGuess } from './bots'
import { PhoneScreen } from './PhoneScreen'
import { RoundPhoto } from './Pieces'
import { publicState } from './roomViews'
import { currentRound, DEFAULT_SETTINGS, rules, type PinDropState, type Scoring } from './rules'
import { TvScreen } from './TvScreen'
import { pinDropRoundLabel, pinDropStatus } from './tvText'
import { manifest } from './manifest'

const PLAYERS = samplePlayerIds()
/** Seconds on the clock in the guessing samples. */
const SECONDS_LEFT = 24

/** Everyone but `skip` drops a seeded pin and locks in; with someone skipped, the timer ends the round. */
function playRound(state: PinDropState, random: () => number, skip?: PlayerId): PinDropState {
  const photo = currentRound(state).photo
  let next = state
  PLAYERS.forEach((player, i) => {
    if (player === skip) return
    const pin = botGuess(photo, i % 2 === 0 ? 'sharp' : 'casual', random)
    next = rules.onInput(next, player, { type: 'lock', ...pin }, sampleContext())
  })
  return next.phase === 'guessing' ? rules.onTimer(next, sampleContext()) : next
}

const tick = (state: PinDropState) => rules.onTimer(state, sampleContext())

/** One seeded game, stopped at each moment the samples show. */
function moments(scoring: Scoring) {
  const random = seededRandom(`pin-drop-samples-${scoring}`)
  let state = rules.setup(PLAYERS, { ...DEFAULT_SETTINGS, scoring, rounds: 5 }, { now: 0, random })
  const firstReveal = playRound(state, random)
  state = tick(tick(firstReveal))
  state = tick(tick(playRound(state, random)))
  const guessing = state
  // Juju has a pin down but hasn't locked in; three others have.
  const photo = currentRound(guessing).photo
  let partly = rules.onInput(guessing, SAMPLE_ME, { type: 'pin', ...botGuess(photo, 'sharp', random) }, sampleContext())
  for (const player of PLAYERS.slice(1, 4)) {
    partly = rules.onInput(partly, player, { type: 'lock', ...botGuess(photo, 'casual', random) }, sampleContext())
  }
  const locked = rules.onInput(partly, SAMPLE_ME, { type: 'lock' }, sampleContext())
  // Angie never drops a pin this round.
  const reveal = playRound(guessing, random, 'angie')
  const standings = tick(reveal)
  state = tick(standings)
  state = tick(tick(playRound(state, random)))
  const lastStandings = tick(playRound(state, random))
  return { firstReveal, guessing, partly, locked, reveal, standings, lastStandings, final: tick(lastStandings) }
}

function phone(start: PinDropState): ComponentType {
  return function Phone() {
    const [state, setState] = useState(start)
    const looks = useSampleLooks()
    const apply = (input: Parameters<typeof rules.onInput>[2]) => setState((s) => rules.onInput(s, SAMPLE_ME, input, sampleContext()))
    return (
      <PhoneScreen
        state={state}
        player={SAMPLE_ME}
        looks={looks}
        isHost
        secondsLeft={state.phase === 'guessing' ? SECONDS_LEFT : null}
        onPin={(pin) => apply({ type: 'pin', ...pin })}
        onLock={(pin) => apply({ type: 'lock', ...pin })}
        onUnlock={() => apply({ type: 'unlock' })}
        onFlag={() => apply({ type: 'flag' })}
        onNext={() => setState(tick)}
        above={<RoundPhoto key={currentRound(state).photo.id} photo={currentRound(state).photo} />}
      />
    )
  }
}

function tv(start: PinDropState): ComponentType {
  return function Tv() {
    const looks = useSampleLooks()
    const state = publicState(start)
    return (
      <TvFrame title={manifest.title} aside={pinDropRoundLabel(state)} status={pinDropStatus(state)}>
        <TvScreen state={state} looks={looks} secondsLeft={state.phase === 'guessing' ? SECONDS_LEFT : null} />
      </TvFrame>
    )
  }
}

const match = moments('match')
const stroke = moments('stroke')

function sample(id: string, name: string, state: PinDropState): ScreenSample {
  return { id, name, Phone: phone(state), Tv: tv(state) }
}

export const SAMPLES: ScreenSample[] = [
  sample('guessing', 'Guessing, no pin yet (round 3 of 5)', match.guessing),
  sample('guessing-pin', 'Guessing, pin down, 3 of 7 locked in', match.partly),
  sample('guessing-locked', 'Guessing, locked in and waiting', match.locked),
  sample('reveal-first', 'Round result, round 1', match.firstReveal),
  sample('reveal', 'Round result, round 3, one player without a pin', match.reveal),
  sample('standings', 'Standings between rounds, round 3', match.standings),
  sample('standings-last', 'Standings after the last round', match.lastStandings),
  sample('final', 'Final standings', match.final),
  sample('stroke-reveal', 'Stroke play: round result', stroke.reveal),
  sample('stroke-standings', 'Stroke play: standings between rounds', stroke.standings),
  sample('stroke-final', 'Stroke play: final standings', stroke.final),
]
