// ABOUTME: Pop Quiz rules: a quiz's questions in order, four options each, 1 point for the right one; a tie for first
// ABOUTME: goes to closest-guess tiebreakers. Pure logic, no screens: picks, the reveal, tiebreak rounds, finishing order.

import { MAX_WHOLE_NUMBER } from '../../engine/numberText'
import { DEFAULT_PACE, PACES, type Pace } from '../../engine/pace'
import type { FinishingOrder, GameRules, PlayerId } from '../types'
import { OPTIONS_PER_QUESTION, type Question, type Quiz, type Tiebreaker } from './checkQuiz'
import { manifest } from './manifest'
import { PACE_SECONDS } from './paceSeconds'

export { DEFAULT_PACE, PACES, PACE_SECONDS, type Pace }

export interface PopQuizSettings {
  pace: Pace
  /** The quiz to play, already checked. The game keeps this one even if the live quiz changes. */
  quiz: Quiz
}

/** One tiebreaker question and the players still level who guess at it. */
export interface TiebreakRound {
  /** Which of the quiz's tiebreakers this is, from 0. */
  tiebreaker: number
  /** The players guessing: tied for first, and still level after any earlier round. */
  contenders: PlayerId[]
  guesses: Record<PlayerId, number>
  /** Filled in at the reveal: the contenders with the closest guess. Everyone, when nobody guessed. */
  closest: PlayerId[] | null
}

/**
 * title: the quiz's title card, waiting for the host. question: phones take picks. reveal: the answer, waiting for the host.
 * tiebreak: the players tied for first guess a number. tiebreak-reveal: who was closest, waiting for the host. over: done.
 */
export type Phase = 'title' | 'question' | 'reveal' | 'tiebreak' | 'tiebreak-reveal' | 'over'

export interface PopQuizState {
  players: readonly PlayerId[]
  pace: Pace
  quiz: Quiz
  phase: Phase
  /** The question being asked or just revealed, from 0. */
  questionIndex: number
  /** Each question's picks so far (an option, 0 to 3), by player. A player with no entry didn't answer. */
  picks: Record<PlayerId, number>[]
  /** Tiebreak rounds in the order played; the last is the current one. */
  tiebreaks: TiebreakRound[]
}

/** A pick answers the question on screen; a guess answers a tiebreaker. Either can be sent again while it is open. */
export type PopQuizInput = { type: 'pick'; option: number } | { type: 'guess'; value: number }

export function currentQuestion(state: PopQuizState): Question {
  return state.quiz.questions[state.questionIndex]
}

export function currentTiebreak(state: PopQuizState): TiebreakRound | null {
  return state.tiebreaks.at(-1) ?? null
}

export function tiebreakerOf(state: PopQuizState, round: TiebreakRound): Tiebreaker {
  return state.quiz.tiebreakers[round.tiebreaker]
}

/** How many questions have had their answer shown. */
export function revealedCount(state: PopQuizState): number {
  if (state.phase === 'title') return 0
  return state.phase === 'question' ? state.questionIndex : state.questionIndex + 1
}

/** Each player's points: 1 for every revealed question they got right. */
export function scores(state: PopQuizState): Record<PlayerId, number> {
  const points: Record<PlayerId, number> = Object.fromEntries(state.players.map((player) => [player, 0]))
  for (let i = 0; i < revealedCount(state); i++) {
    for (const player of state.players) {
      if (state.picks[i]?.[player] === state.quiz.questions[i].answerIndex) points[player] += 1
    }
  }
  return points
}

/** The players with the most points. */
export function leaders(state: PopQuizState): PlayerId[] {
  const points = scores(state)
  const best = Math.max(...state.players.map((player) => points[player]))
  return state.players.filter((player) => points[player] === best)
}

/** Seconds on the clock for what is open now; null when the game is waiting for the host. */
export function secondsFor(state: PopQuizState): number | null {
  if (state.phase === 'question') return PACE_SECONDS[currentQuestion(state).time][state.pace]
  if (state.phase === 'tiebreak') return PACE_SECONDS.tiebreaker[state.pace]
  return null
}

function isOption(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < OPTIONS_PER_QUESTION
}

function isGuess(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_WHOLE_NUMBER
}

/** The contenders with the closest guess, over or under. No guess loses to any guess; if nobody guessed, all stay level. */
export function closestGuessers(round: TiebreakRound, answer: number): PlayerId[] {
  const guessers = round.contenders.filter((player) => player in round.guesses)
  if (guessers.length === 0) return round.contenders
  const distance = (player: PlayerId) => Math.abs(round.guesses[player] - answer)
  const best = Math.min(...guessers.map(distance))
  return guessers.filter((player) => distance(player) === best)
}

function withCurrentTiebreak(state: PopQuizState, change: Partial<TiebreakRound>): PopQuizState {
  return { ...state, tiebreaks: state.tiebreaks.map((round, i) => (i === state.tiebreaks.length - 1 ? { ...round, ...change } : round)) }
}

function revealTiebreak(state: PopQuizState): PopQuizState {
  const round = currentTiebreak(state)!
  return { ...withCurrentTiebreak(state, { closest: closestGuessers(round, tiebreakerOf(state, round).answer) }), phase: 'tiebreak-reveal' }
}

/** A new tiebreak round for these players, or the end of the game when the quiz has no tiebreaker left. */
function startTiebreak(state: PopQuizState, contenders: PlayerId[]): PopQuizState {
  const tiebreaker = state.tiebreaks.length
  if (contenders.length < 2 || tiebreaker >= state.quiz.tiebreakers.length) return { ...state, phase: 'over' }
  return { ...state, phase: 'tiebreak', tiebreaks: [...state.tiebreaks, { tiebreaker, contenders, guesses: {}, closest: null }] }
}

/**
 * The host ends the game now, with places as they stand. A question still open doesn't count: its picks are dropped,
 * so nobody scores for an answer that was never shown.
 */
export function endNow(state: PopQuizState): PopQuizState {
  const picks = state.phase === 'question' ? state.picks.map((question, i) => (i === state.questionIndex ? {} : question)) : state.picks
  return { ...state, picks, phase: 'over' }
}

/** Everyone in `players`, most points first; equal points share a place. */
function byPoints(players: readonly PlayerId[], points: Record<PlayerId, number>): FinishingOrder {
  const order: FinishingOrder = []
  for (const player of [...players].sort((a, b) => points[b] - points[a])) {
    const last = order.at(-1)
    if (last && points[last[0]] === points[player]) last.push(player)
    else order.push([player])
  }
  return order
}

export const rules: GameRules<PopQuizState, PopQuizSettings, PopQuizInput> = {
  setup(players, settings) {
    if (players.length < manifest.players.min) throw new Error(`Pop Quiz needs at least ${manifest.players.min} players, not counting the host.`)
    const { quiz, pace } = settings
    return { players, pace, quiz, phase: 'title', questionIndex: 0, picks: quiz.questions.map(() => ({})), tiebreaks: [] }
  },

  /**
   * A pick can change while the question is open; the last one sent counts. The question closes once everyone has
   * picked. Tiebreak guesses work the same way among the players still level.
   */
  onInput(state, player, input) {
    if (state.phase === 'question' && input.type === 'pick') {
      if (!state.players.includes(player) || !isOption(input.option)) return state
      const picks = state.picks.map((question, i) => (i === state.questionIndex ? { ...question, [player]: input.option } : question))
      const next = { ...state, picks }
      return state.players.every((id) => id in picks[state.questionIndex]) ? { ...next, phase: 'reveal' } : next
    }
    if (state.phase === 'tiebreak' && input.type === 'guess') {
      const round = currentTiebreak(state)!
      if (!round.contenders.includes(player) || !isGuess(input.value)) return state
      const guesses = { ...round.guesses, [player]: input.value }
      const next = withCurrentTiebreak(state, { guesses })
      return round.contenders.every((id) => id in guesses) ? revealTiebreak(next) : next
    }
    return state
  },

  /**
   * question and tiebreak: time's up. title, reveal and tiebreak-reveal: the host's Next. After the last question a tie
   * for first goes to a tiebreaker; players still level after one go to the next, until the quiz runs out of them.
   */
  onTimer(state) {
    if (state.phase === 'title') return { ...state, phase: 'question', questionIndex: 0 }
    if (state.phase === 'question') return { ...state, phase: 'reveal' }
    if (state.phase === 'reveal') {
      const next = state.questionIndex + 1
      if (next < state.quiz.questions.length) return { ...state, phase: 'question', questionIndex: next }
      return startTiebreak(state, leaders(state))
    }
    if (state.phase === 'tiebreak') return revealTiebreak(state)
    if (state.phase === 'tiebreak-reveal') return startTiebreak(state, currentTiebreak(state)!.closest!)
    return state
  },

  isOver(state) {
    return state.phase === 'over'
  },

  /**
   * Most points first; equal points share a place. When first place went to tiebreakers: the players still level at
   * the end are first (one winner, or a shared first when the tiebreakers ran out), everyone else who was tied for
   * first shares the next place, and the rest follow by points.
   */
  finishingOrder(state): FinishingOrder {
    const points = scores(state)
    const first = state.tiebreaks[0]
    const last = currentTiebreak(state)
    if (!first || !last) return byPoints(state.players, points)
    const stillLevel = last.closest ?? last.contenders
    const dropped = first.contenders.filter((player) => !stillLevel.includes(player))
    const rest = state.players.filter((player) => !first.contenders.includes(player))
    return [stillLevel, ...(dropped.length > 0 ? [dropped] : []), ...byPoints(rest, points)]
  },
}
