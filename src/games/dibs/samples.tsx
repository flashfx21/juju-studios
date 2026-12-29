// ABOUTME: Dibs' sample screens for the admin Screens page: one seeded game played by the real rules, with the spec's
// ABOUTME: Cartoons and R round as round 3 under Civilized challenges (and once under Chaos), stopped at each moment worth checking, plus a ten-player review. Tapping through a sample carries on with the real rules.
import { useState, type ComponentType } from 'react'
import { seededRandom } from '../../engine/seededRandom'
import { SAMPLE_ME, SAMPLE_NAMES, samplePlayerIds, useSampleLooks } from '../room/samplePlayers'
import { TvFrame } from '../room/TvFrame'
import type { ScreenSample } from '../screenSamples'
import type { PlayerId, RulesContext } from '../types'
import { PhoneScreen } from './PhoneScreen'
import { privateView, publicState, stateForPhone } from './roomViews'
import { CATEGORIES, currentRound, dealAgain, DEFAULT_SETTINGS, PACE_SECONDS, rules, type DibsInput, type DibsState, type Phase, type Vote } from './rules'
import { TvScreen } from './TvScreen'
import { dibsRoundLabel, dibsStatus } from './tvText'
import { manifest } from './manifest'

const PLAYERS = samplePlayerIds()
/** A full room, for the screens that must fit ten answers. */
const FULL_ROOM = samplePlayerIds(10)
const random = seededRandom('dibs-samples-166')
/** The rounds the answers below are written for. */
const WEDDING = 'DB-028'
const CARTOONS = 'DB-001'
/** The host's clock when the letter drops, in every sample round. */
const RACE_START = 1_000_000
const RACE_SECONDS = PACE_SECONDS[DEFAULT_SETTINGS.pace]
/** Seconds on the clock in each timed step, unless a sample says otherwise. */
const SECONDS_LEFT: Partial<Record<Phase, number>> = { category: 3, race: 24, review: 11, vote: 6, verdict: 3 }

/** The rules context `seconds` after the letter dropped. */
const at = (seconds: number): RulesContext => ({ now: RACE_START + Math.round(seconds * 1000), random })

const tick = (state: DibsState) => rules.onTimer(state, at(0))

const send = (state: DibsState, player: PlayerId, input: DibsInput, seconds = 0) => rules.onInput(state, player, input, at(seconds))

const answer = (state: DibsState, player: PlayerId, text: string, seconds: number) => send(state, player, { type: 'answer', text }, seconds)

const votes = (state: DibsState, voters: PlayerId[], vote: Vote) => voters.reduce((next, player) => send(next, player, { type: 'vote', vote }), state)

/** The same move from every player; the rules ignore it from anyone it doesn't apply to. */
const everyone = (state: DibsState, input: DibsInput) => state.players.reduce((next, player) => send(next, player, input), state)

/**
 * Gives a round this category and letter whatever the deal was. A round that already had either one takes this
 * round's in exchange, so the game still never repeats a category or a letter.
 */
function withDeal(state: DibsState, roundIndex: number, categoryId: string, letter: string): DibsState {
  const category = CATEGORIES.find((entry) => entry.id === categoryId)!
  const before = state.rounds[roundIndex]
  const rounds = state.rounds.map((round, i) =>
    i === roundIndex
      ? { ...round, category, letter }
      : {
          ...round,
          category: round.category.id === categoryId ? before.category : round.category,
          letter: round.letter === letter ? before.letter : round.letter,
        },
  )
  return { ...state, rounds }
}

/**
 * A round nobody looks at, from its category to its scores: the players in `order` claim in that order with
 * stand-in answers, everyone else taps I'm out, and nobody challenges.
 */
function playRound(category: DibsState, order: PlayerId[]): DibsState {
  let state = tick(category)
  const letter = currentRound(state).letter
  order.forEach((player, i) => {
    state = answer(state, player, `${letter}${letter.toLowerCase()} ${i + 1}`, (i + 1) * 3)
  })
  return everyone(everyone(state, { type: 'out' }), { type: 'done' })
}

/** The rounds after round 4, to the final standings. */
function playOut(category: DibsState, orders: PlayerId[][]): DibsState {
  return orders.reduce((state, order) => tick(playRound(state, order)), category)
}

/** One seeded game, stopped at each moment the samples show. */
function moments() {
  const dealt = withDeal(withDeal(rules.setup(PLAYERS, DEFAULT_SETTINGS, { now: RACE_START, random }), 0, WEDDING, 'M'), 2, CARTOONS, 'R')
  let state = tick(dealt)

  // Round 1, Things at a wedding, M: JMohawk taps I'm out and Angie runs out of time.
  state = answer(state, 'kalibear', 'Music', 3.1)
  state = answer(state, SAMPLE_ME, 'Maid of honor', 5.4)
  state = answer(state, 'sadrique', 'Minister', 6.8)
  state = answer(state, 'geegee', 'Mother of the bride', 10.2)
  state = answer(state, 'rubyred', 'Microphone', 13.7)
  const firstReview = tick(send(state, 'jmohawk', { type: 'out' }, 15))
  const firstScores = everyone(firstReview, { type: 'done' })

  state = playRound(tick(firstScores), ['rubyred', 'jmohawk', 'angie', 'geegee', SAMPLE_ME, 'sadrique', 'kalibear'])

  // Round 3, Cartoons, R: the round in the spec's sample data.
  const category = tick(state)
  const race = tick(category)
  const dealtAgain = dealAgain(race, at(0))
  const oneIn = answer(race, 'kalibear', 'Rugrats', 4.2)
  const out = send(oneIn, SAMPLE_ME, { type: 'out' }, 6)
  // Four are in and Juju is still typing.
  let late = answer(oneIn, 'rubyred', 'Ren & Stimpy', 11.3)
  late = answer(late, 'sadrique', 'Road Runner', 12)
  late = answer(late, 'geegee', 'Rugratz', 14.5)
  // Juju bounces off Rugrats, then claims Recess.
  state = answer(oneIn, SAMPLE_ME, 'Rugrats', 7.1)
  state = answer(state, SAMPLE_ME, 'Recess', 9)
  state = answer(state, 'rubyred', 'Ren & Stimpy', 11.3)
  const locked = answer(state, 'sadrique', 'Road Runner', 12)
  state = answer(locked, 'geegee', 'Rugratz', 14.5)
  state = answer(state, 'jmohawk', "Rocko's Modern Life", 18)
  const review = answer(state, 'angie', 'Robin Hood', 21.4)

  // Juju challenges Robin Hood (a movie), JMohawk and Sadrique challenge Rugratz, and four players are done.
  const challenge = (start: DibsState) => {
    let next = send(start, SAMPLE_ME, { type: 'challenge', author: 'angie', reason: 'doesnt-fit' })
    next = send(next, 'jmohawk', { type: 'challenge', author: 'geegee', reason: 'duplicate' })
    next = send(next, 'sadrique', { type: 'challenge', author: 'geegee', reason: 'made-up' })
    for (const player of ['kalibear', 'rubyred', 'sadrique', 'jmohawk']) next = send(next, player, { type: 'done' })
    return next
  }
  const challenged = challenge(review)

  // Rugratz goes first, in claim order, and is ruled out 4 to 2. Robin Hood ties 3 to 3 and stands.
  const startVote = (start: DibsState) => votes(votes(everyone(start, { type: 'done' }), ['kalibear', 'rubyred'], 'not-valid'), ['sadrique'], 'valid')
  const vote = startVote(challenged)
  const verdictOut = votes(votes(vote, [SAMPLE_ME, 'jmohawk'], 'not-valid'), ['angie'], 'valid')
  const verdictStands = votes(votes(tick(verdictOut), [SAMPLE_ME, 'kalibear', 'geegee'], 'not-valid'), ['rubyred', 'sadrique', 'jmohawk'], 'valid')
  const scores = tick(verdictStands)

  // The same review, but KaliBear challenges Juju's answer.
  const authorReview = send(review, 'kalibear', { type: 'challenge', author: SAMPLE_ME, reason: 'doesnt-fit' })
  const voteAuthor = votes(votes(everyone(authorReview, { type: 'done' }), ['kalibear'], 'not-valid'), ['rubyred'], 'valid')

  // The same review under Chaos challenges: one each this round, no reasons, a failed one costs 1 point.
  const chaosReview = challenge({ ...review, settings: { ...review.settings, challenges: 'chaos' } })
  const chaosVote = startVote(chaosReview)

  // Round 4: everyone taps I'm out.
  const noAnswers = playRound(tick(scores), [])

  const final = playOut(tick(noAnswers), [
    [SAMPLE_ME, 'sadrique', 'jmohawk', 'angie', 'geegee'],
    ['rubyred', SAMPLE_ME, 'kalibear', 'geegee', 'angie', 'jmohawk', 'sadrique'],
    ['sadrique', 'kalibear', SAMPLE_ME, 'jmohawk', 'rubyred', 'angie', 'geegee'],
  ])
  // KaliBear and RubyRed finish level on points, and two pairs further down share a place.
  const finalTie = playOut(tick(noAnswers), [
    ['rubyred', SAMPLE_ME, 'sadrique', 'angie', 'jmohawk', 'geegee'],
    ['kalibear', SAMPLE_ME, 'sadrique', 'jmohawk', 'angie', 'geegee', 'rubyred'],
    ['jmohawk', 'sadrique', 'geegee', 'kalibear', 'rubyred', 'angie'],
  ])

  // A ten-player room, Cartoons and R in round 1: everyone answers, one bounces off a taken answer, one is a near
  // duplicate, and two answers are challenged (one of them by two players).
  let full = tick(withDeal(rules.setup(FULL_ROOM, DEFAULT_SETTINGS, { now: RACE_START, random }), 0, CARTOONS, 'R'))
  full = answer(full, 'kalibear', 'Rugrats', 4.2)
  full = answer(full, SAMPLE_ME, 'Rugrats', 7.1)
  full = answer(full, SAMPLE_ME, 'Recess', 9)
  full = answer(full, 'rubyred', 'Ren & Stimpy', 11.3)
  full = answer(full, 'sadrique', 'Road Runner', 12)
  full = answer(full, 'geegee', 'Rugratz', 14.5)
  full = answer(full, 'unclemo', 'Rick and Morty', 16.2)
  full = answer(full, 'jmohawk', "Rocko's Modern Life", 18)
  full = answer(full, 'nanabee', 'Rocky and Bullwinkle', 19.6)
  full = answer(full, 'angie', 'Robin Hood', 21.4)
  const fullReview = answer(full, 'dexter', 'Rainbow Brite', 23.8)
  let fullChallenged = send(fullReview, 'jmohawk', { type: 'challenge', author: 'geegee', reason: 'duplicate' })
  fullChallenged = send(fullChallenged, 'sadrique', { type: 'challenge', author: 'geegee', reason: 'made-up' })
  fullChallenged = send(fullChallenged, 'nanabee', { type: 'challenge', author: 'angie', reason: 'doesnt-fit' })
  const fullVote = everyone(fullChallenged, { type: 'done' })

  return {
    fullReview,
    fullChallenged,
    fullVote,
    firstReview,
    firstScores,
    category,
    race,
    dealtAgain,
    out,
    late,
    locked,
    review,
    challenged,
    vote,
    voteAuthor,
    chaosReview,
    chaosVote,
    verdictOut,
    verdictStands,
    scores,
    noAnswers,
    final,
    finalTie,
  }
}

function phone(start: DibsState, seconds: number | null): ComponentType {
  // Seconds into the race when the sample opens, so an answer typed in the sample gets a time that fits its clock.
  const raceElapsed = start.phase === 'race' && seconds !== null ? RACE_SECONDS - seconds : 0
  return function Phone() {
    const [state, setState] = useState(start)
    const [opened] = useState(() => Date.now())
    const context = (): RulesContext => ({ now: RACE_START + raceElapsed * 1000 + Date.now() - opened, random: Math.random })
    const apply = (change: (state: DibsState, ctx: RulesContext) => DibsState) => {
      const ctx = context()
      setState((s) => change(s, ctx))
    }
    return (
      <PhoneScreen
        state={stateForPhone(publicState(state), privateView(state, SAMPLE_ME), SAMPLE_ME)}
        player={SAMPLE_ME}
        names={SAMPLE_NAMES}
        isHost
        secondsLeft={state.phase === start.phase ? seconds : (SECONDS_LEFT[state.phase] ?? null)}
        onInput={(input) => apply((s, ctx) => rules.onInput(s, SAMPLE_ME, input, ctx))}
        onDealAgain={() => apply(dealAgain)}
        onNext={() => apply((s, ctx) => (s.phase === 'scores' ? rules.onTimer(s, ctx) : s))}
      />
    )
  }
}

function tv(start: DibsState, seconds: number | null): ComponentType {
  return function Tv() {
    const looks = useSampleLooks()
    const state = publicState(start)
    return (
      <TvFrame title={manifest.title} aside={dibsRoundLabel(state)} status={dibsStatus(state)}>
        <TvScreen state={state} looks={looks} secondsLeft={seconds} />
      </TvFrame>
    )
  }
}

const game = moments()

function sample(id: string, name: string, state: DibsState, seconds: number | null = SECONDS_LEFT[state.phase] ?? null): ScreenSample {
  return { id, name, Phone: phone(state, seconds), Tv: tv(state, seconds) }
}

export const SAMPLES: ScreenSample[] = [
  sample('category', 'Get ready: the category alone (round 3 of 7)', game.category),
  sample('race', 'Race, nothing typed, nobody in', game.race, 28),
  sample('race-late', 'Race, 4 of 7 in, 4 seconds left (type Rugrats for TAKEN, Batman for Must start with R)', game.late, 4),
  sample('race-locked', 'Race, locked in and waiting for 3 players', game.locked, 17),
  sample('race-out', "Race, I'm out", game.out, 24),
  sample('race-dealt-again', 'Race, the host dealt a new letter', game.dealtAgain, 29),
  sample('review-first', "Review, round 1: 5 answers, one I'm out, one out of time", game.firstReview),
  sample('review', 'Review, round 3: 7 answers, a Dibs callout and a near duplicate', game.review),
  sample('review-challenged', 'Review, a challenge made with a reason (2 left this game), 2 answers challenged, 4 of 7 done (tap Challenge for the reasons)', game.challenged, 5),
  sample('vote', 'Vote, as a voter, 3 of 6 votes in by name, two challengers with reasons', game.vote),
  sample('vote-author', 'Vote, your own answer is challenged, 2 of 6 votes in by name', game.voteAuthor),
  sample('verdict-out', 'Verdict, voted out 4 to 2: the challenges are handed back', game.verdictOut),
  sample('verdict-stands', 'Verdict, a 3 to 3 tie keeps the answer: -2 points, challenge spent', game.verdictStands),
  sample('review-full', 'Review, a full room: 10 answers, nothing challenged yet', game.fullReview),
  sample('review-full-challenged', 'Review, a full room: 10 answers, 2 challenged (tap Challenge for the reasons)', game.fullChallenged, 5),
  sample('vote-full', 'Vote, a full room: 9 voters, none in yet', game.fullVote),
  sample('review-chaos', 'Chaos challenges: review, challenge used, no reasons', game.chaosReview, 5),
  sample('vote-chaos', 'Chaos challenges: vote, as a voter, 3 of 6 votes in by name', game.chaosVote),
  sample('scores-first', 'Round scores, round 1', game.firstScores),
  sample('scores', 'Round scores, round 3, with a failed challenge (-2) and an answer voted out', game.scores),
  sample('scores-none', 'Round scores, round 4, nobody answered', game.noAnswers),
  sample('final', 'Final standings', game.final),
  sample('final-tie', 'Final standings, first place decided on round wins, two shared places', game.finalTie),
]
