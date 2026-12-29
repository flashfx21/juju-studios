// ABOUTME: No Filler's sample screens for the admin Screens page: one seeded game played by the real rules, stopped at
// ABOUTME: each moment worth checking, to sudden death and the final standings. Tapping through a sample carries on with the real rules.
import { useState, type ComponentType } from 'react'
import { seededRandom } from '../../engine/seededRandom'
import { SAMPLE_ME, SAMPLE_NAMES, samplePlayerIds, useSampleLooks } from '../room/samplePlayers'
import { TvFrame } from '../room/TvFrame'
import type { ScreenSample } from '../screenSamples'
import type { PlayerId, RulesContext } from '../types'
import { stageLabel } from './format'
import { PhoneScreen } from './PhoneScreen'
import { privateView, publicState, stateForPhone } from './roomViews'
import { DEFAULT_SETTINGS, rules, votersFor, type Difficulty, type NoFillerState, type Phase, type Vote } from './rules'
import { TvScreen } from './TvScreen'
import { noFillerStatus } from './tvText'
import { manifest } from './manifest'

const PLAYERS = samplePlayerIds()
/** Deals the turn order KaliBear, Angie, Juju, GeeGee, Sadrique, JMohawk, RubyRed. The turns below are written for it. */
const SEED = 'no-filler-samples-2'
const random = seededRandom(SEED)
/** The host's clock when each sample turn's card appears. */
const TURN_START = 1_000_000
/** Seconds on the clock in each timed step, unless a sample says otherwise. The pick isn't timed. */
const SECONDS_LEFT: Partial<Record<Phase, number>> = { speak: 8, vote: 6, reveal: 4 }

/** A turn nobody looks at: the difficulty picked, and whether the room votes it Clean. */
type Turn = [Difficulty, boolean]

/** The rules context `seconds` after the card appeared. */
const at = (seconds: number): RulesContext => ({ now: TURN_START + Math.round(seconds * 1000), random })

const tick = (state: NoFillerState) => rules.onTimer(state, at(0))

const pick = (state: NoFillerState, difficulty: Difficulty) => rules.onInput(state, state.turn.speaker, { type: 'pick', difficulty }, at(0))

/** The speaker taps Done `seconds` in. */
const done = (state: NoFillerState, seconds: number) => rules.onInput(state, state.turn.speaker, { type: 'done' }, at(seconds))

const votes = (state: NoFillerState, voters: PlayerId[], vote: Vote) =>
  voters.reduce((next, player) => rules.onInput(next, player, { type: 'vote', vote }, at(0)), state)

/** Whole turns from the pick on: each speaker picks, stops the clock, the room votes as one, and the next speaker is up. */
function playTurns(start: NoFillerState, turns: Turn[]): NoFillerState {
  return turns.reduce((state, [difficulty, clean]) => tick(votes(done(pick(state, difficulty), 6), votersFor(state), clean ? 'clean' : 'filler')), start)
}

/** One seeded game, stopped at each moment the samples show. */
function moments() {
  let state = rules.setup(PLAYERS, DEFAULT_SETTINGS, { now: TURN_START, random })

  // KaliBear opens with a Medium card: Clean, 4 votes to 2.
  const pickWatcher = state
  const speakWatcher = pick(pickWatcher, 'medium')
  const voteVoter = votes(votes(done(speakWatcher, 6.4), ['angie', 'geegee'], 'clean'), ['sadrique'], 'filler')
  const revealClean = votes(votes(voteVoter, [SAMPLE_ME, 'jmohawk'], 'clean'), ['rubyred'], 'filler')

  // Angie's clock runs out on a Hard card: Filler, 4 votes to 1, and JMohawk never votes.
  state = tick(pick(tick(revealClean), 'hard'))
  const revealFiller = tick(votes(votes(state, ['kalibear'], 'clean'), [SAMPLE_ME, 'geegee', 'sadrique', 'rubyred'], 'filler'))

  // Juju's Hard card: a 3 to 3 vote goes to the speaker.
  const pickSpeaker = tick(revealFiller)
  const speakSpeaker = pick(pickSpeaker, 'hard')
  const voteSpeaker = votes(votes(done(speakSpeaker, 7.8), ['kalibear'], 'clean'), ['angie'], 'filler')
  const revealTie = votes(votes(voteSpeaker, ['geegee', 'sadrique'], 'clean'), ['jmohawk', 'rubyred'], 'filler')

  // The host voids GeeGee's first try and skips Sadrique.
  const pickVoided = rules.onInput(pick(tick(revealTie), 'easy'), SAMPLE_ME, { type: 'void' }, at(4))
  const pickSkipped = rules.onInput(playTurns(pickVoided, [['easy', true]]), SAMPLE_ME, { type: 'skip' }, at(0))
  state = playTurns(pickSkipped, [
    ['medium', true],
    ['hard', true],
  ])

  // Rounds 2 to 4, then KaliBear's turn in round 5.
  state = playTurns(state, [
    ['hard', true],
    ['medium', true],
    ['hard', true],
    ['hard', false],
    ['easy', true],
    ['hard', true],
    ['medium', true],
  ])
  state = playTurns(state, [
    ['medium', true],
    ['hard', true],
    ['hard', false],
    ['medium', true],
    ['medium', true],
    ['easy', true],
    ['hard', true],
  ])
  state = playTurns(state, [
    ['hard', true],
    ['easy', true],
    ['hard', true],
    ['easy', true],
    ['hard', false],
    ['medium', true],
    ['medium', true],
  ])
  const pickLate = playTurns(state, [['medium', true]])

  // The rest of round 5, then KaliBear reaches 15 with the first turn of round 6 and the round plays out.
  state = playTurns(pickLate, [
    ['hard', true],
    ['hard', true],
    ['medium', true],
    ['medium', true],
    ['hard', true],
    ['hard', true],
  ])
  const finalRound = playTurns(state, [['hard', true]])
  const jujuUp = playTurns(finalRound, [['medium', true]])

  // Juju misses: KaliBear wins outright.
  const final = playTurns(jujuUp, [
    ['hard', false],
    ['easy', true],
    ['easy', true],
    ['medium', true],
    ['easy', true],
  ])

  // Juju goes Clean and ties KaliBear on 15: sudden death, where KaliBear misses and Juju doesn't.
  const suddenWatcher = playTurns(jujuUp, [
    ['hard', true],
    ['easy', true],
    ['easy', true],
    ['medium', true],
    ['easy', true],
  ])
  const suddenSpeaker = playTurns(suddenWatcher, [['hard', false]])
  const finalSudden = playTurns(suddenSpeaker, [['hard', true]])

  return {
    pickWatcher,
    speakWatcher,
    voteVoter,
    revealClean,
    revealFiller,
    pickSpeaker,
    speakSpeaker,
    voteSpeaker,
    revealTie,
    pickVoided,
    pickSkipped,
    pickLate,
    finalRound,
    final,
    suddenWatcher,
    suddenSpeaker,
    finalSudden,
  }
}

function phone(start: NoFillerState, seconds: number | null): ComponentType {
  // Seconds into the turn when the sample opens, so Done in a speaking sample stops at a time that fits its clock.
  const turnElapsed = start.phase === 'speak' && seconds !== null ? start.settings.timer - seconds : 0
  return function Phone() {
    const [state, setState] = useState(start)
    const [opened] = useState(() => Date.now())
    return (
      <PhoneScreen
        state={stateForPhone(publicState(state), privateView(state, SAMPLE_ME), SAMPLE_ME)}
        player={SAMPLE_ME}
        names={SAMPLE_NAMES}
        isHost
        secondsLeft={state.phase === start.phase ? seconds : (SECONDS_LEFT[state.phase] ?? null)}
        onInput={(input) => {
          const ctx: RulesContext = { now: TURN_START + turnElapsed * 1000 + Date.now() - opened, random: Math.random }
          setState((s) => rules.onInput(s, SAMPLE_ME, input, ctx))
        }}
      />
    )
  }
}

function tv(start: NoFillerState, seconds: number | null): ComponentType {
  return function Tv() {
    const looks = useSampleLooks()
    const state = publicState(start)
    return (
      <TvFrame title={manifest.title} aside={stageLabel(state)} status={noFillerStatus(state)}>
        <TvScreen state={state} looks={looks} secondsLeft={seconds} />
      </TvFrame>
    )
  }
}

const game = moments()

function sample(id: string, name: string, state: NoFillerState, seconds: number | null = SECONDS_LEFT[state.phase] ?? null): ScreenSample {
  return { id, name, Phone: phone(state, seconds), Tv: tv(state, seconds) }
}

export const SAMPLES: ScreenSample[] = [
  sample('pick-watcher', 'Picking, someone else is choosing (first turn, scores at 0)', game.pickWatcher),
  sample('speak-watcher', 'Speaking, as a watcher: Eyes up', game.speakWatcher, 7),
  sample('vote-voter', 'Voting, as a voter, 3 of 6 votes in', game.voteVoter),
  sample('reveal-clean', 'Verdict: Clean, 4 votes to 2', game.revealClean),
  sample('reveal-filler', 'Verdict: Filler, the clock ran out and one player did not vote', game.revealFiller),
  sample('pick-speaker', 'Picking, your turn', game.pickSpeaker),
  sample('speak-speaker', 'Speaking, as the speaker', game.speakSpeaker),
  sample('speak-low', 'Speaking, as the speaker, 3 seconds left', game.speakSpeaker, 3),
  sample('vote-speaker', 'Voting, as the speaker, 2 of 6 votes in', game.voteSpeaker),
  sample('reveal-tie', 'Verdict: a 3 to 3 tie goes to the speaker', game.revealTie),
  sample('pick-voided', 'Picking again after the host voided the turn', game.pickVoided),
  sample('pick-skipped', 'Picking after the host skipped a turn', game.pickSkipped),
  sample('pick-late', 'Picking, late in the game (round 5 scores)', game.pickLate),
  sample('final-round', 'Picking in the final round: someone reached 15', game.finalRound),
  sample('sudden-death-watcher', 'Sudden death, someone else is choosing', game.suddenWatcher),
  sample('sudden-death', 'Sudden death, your turn: Hard only', game.suddenSpeaker),
  sample('final', 'Final standings', game.final),
  sample('final-sudden-death', 'Final standings, settled by sudden death', game.finalSudden),
]
