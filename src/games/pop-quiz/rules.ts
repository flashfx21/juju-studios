// ABOUTME: Pop Quiz rules: everyone works through the quiz on their own phone, in their own order, against one clock, then
// ABOUTME: submits. The host then shows each answer in turn. 1 point per right answer; a tie for first goes to the tiebreakers.

import { MAX_WHOLE_NUMBER } from '../../engine/numberText'
import { DEFAULT_PACE, PACES, type Pace } from '../../engine/pace'
import type { FinishingOrder, GameRules, PlayerId } from '../types'
import { OPTIONS_PER_QUESTION, type Quiz } from './checkQuiz'
import { manifest } from './manifest'
import { PACE_SECONDS } from './paceSeconds'

export { DEFAULT_PACE, PACES, PACE_SECONDS, type Pace }

/** How many closest-guess questions end the quiz, the host's choice. They only count when first place is tied. */
export const TIEBREAKER_COUNTS = [1, 2, 3] as const
export type TiebreakerCount = (typeof TIEBREAKER_COUNTS)[number]
export const DEFAULT_TIEBREAKERS: TiebreakerCount = 1

export interface PopQuizSettings {
  pace: Pace
  /** The quiz to play, already checked. The game keeps this one even if the active quizzes change. */
  quiz: Quiz
  /** How many of the quiz's tiebreakers to ask; fewer if the quiz has fewer. */
  tiebreakers?: TiebreakerCount
}

/**
 * title: the quiz's title card, waiting for the host. quiz: everyone answers on their own phone until they submit or
 * the clock runs out. review: the host shows each question's answer in turn. tiebreak: the host shows each tiebreaker
 * that was needed. over: final standings.
 */
export type Phase = 'title' | 'quiz' | 'review' | 'tiebreak' | 'over'

export interface PopQuizState {
  players: readonly PlayerId[]
  pace: Pace
  quiz: Quiz
  phase: Phase
  /** How many of the quiz's tiebreakers are asked, in quiz order, after the questions. */
  tiebreakerCount: number
  /** Each player's own order for the questions, as positions in the quiz. Tiebreakers always come last, in quiz order. */
  orders: Record<PlayerId, number[]>
  /** Each question's picks (an option, 0 to 3) by player, in quiz order. A player with no entry didn't answer. */
  picks: Record<PlayerId, number>[]
  /** Each asked tiebreaker's guesses by player. */
  guesses: Record<PlayerId, number>[]
  /** Who has submitted, first to submit first. A submitted quiz can't change. */
  submitted: PlayerId[]
  /** The question (in quiz order) the host is showing in the review. */
  reviewIndex: number
  /** Whether that question's answer is showing yet. */
  revealed: boolean
  /** Which tiebreaker round the host is showing in the tiebreak phase. */
  tiebreakStep: number
}

/** A pick answers a question, a guess a tiebreaker; both can change until the player submits. */
export type PopQuizInput =
  { type: 'pick'; question: number; option: number } | { type: 'guess'; tiebreaker: number; value: number } | { type: 'submit' }

/** Seconds on the clock for the quiz; null when the game is waiting for the host. */
export function secondsFor(state: PopQuizState): number | null {
  return state.phase === 'quiz' ? PACE_SECONDS[state.pace] : null
}

/** Has this question's answer been shown to the room? */
export function isRevealed(state: PopQuizState, question: number): boolean {
  if (state.phase === 'tiebreak' || state.phase === 'over') return true
  if (state.phase !== 'review') return false
  return question < state.reviewIndex || (question === state.reviewIndex && state.revealed)
}

function pointsFrom(state: PopQuizState, counts: (question: number) => boolean): Record<PlayerId, number> {
  const points: Record<PlayerId, number> = Object.fromEntries(state.players.map((player) => [player, 0]))
  state.quiz.questions.forEach((question, i) => {
    if (!counts(i)) return
    for (const player of state.players) if (state.picks[i][player] === question.answerIndex) points[player] += 1
  })
  return points
}

/** Each player's points as the room has seen them so far: 1 for every revealed question they got right. */
export function scores(state: PopQuizState): Record<PlayerId, number> {
  return pointsFrom(state, (question) => isRevealed(state, question))
}

/** Each player's points over the whole quiz, shown or not. */
export function finalScores(state: PopQuizState): Record<PlayerId, number> {
  return pointsFrom(state, () => true)
}

/** How many questions each player has answered. */
export function progress(state: PopQuizState): Record<PlayerId, number> {
  return Object.fromEntries(state.players.map((player) => [player, state.picks.filter((question) => player in question).length]))
}

export interface TiebreakRound {
  /** Which of the quiz's tiebreakers this is, from 0. */
  tiebreaker: number
  /** The players still level going into it. */
  contenders: PlayerId[]
  /** The contenders with the closest guess, over or under. No guess loses to any guess; if nobody guessed, all stay level. */
  closest: PlayerId[]
}

export interface TiebreakResult {
  /** Everyone tied for first on points. */
  contenders: PlayerId[]
  /** The tiebreakers it took, in order. Later ones are only for players still level. */
  rounds: TiebreakRound[]
  /** Who takes first place: one player, or several when nothing could split them. */
  winners: PlayerId[]
  /** True when the guesses left players level and whoever submitted first took it. */
  bySubmitOrder: boolean
}

/** How a tie for first place comes out; null when one player is ahead on points. */
export function tiebreakResult(state: PopQuizState): TiebreakResult | null {
  const points = finalScores(state)
  const best = Math.max(...state.players.map((player) => points[player]))
  const contenders = state.players.filter((player) => points[player] === best)
  if (contenders.length < 2) return null

  const rounds: TiebreakRound[] = []
  let level = contenders
  for (let tiebreaker = 0; tiebreaker < state.tiebreakerCount && level.length > 1; tiebreaker++) {
    const guesses = state.guesses[tiebreaker]
    const { answer } = state.quiz.tiebreakers[tiebreaker]
    const guessers = level.filter((player) => player in guesses)
    const distance = (player: PlayerId) => Math.abs(guesses[player] - answer)
    const nearest = Math.min(...guessers.map(distance))
    const closest = guessers.length === 0 ? level : guessers.filter((player) => distance(player) === nearest)
    rounds.push({ tiebreaker, contenders: level, closest })
    level = closest
  }
  if (level.length === 1) return { contenders, rounds, winners: level, bySubmitOrder: false }

  const submitted = level.filter((player) => state.submitted.includes(player))
  if (submitted.length === 0) return { contenders, rounds, winners: level, bySubmitOrder: false }
  const first = submitted.reduce((a, b) => (state.submitted.indexOf(a) < state.submitted.indexOf(b) ? a : b))
  return { contenders, rounds, winners: [first], bySubmitOrder: true }
}

/** The host ends the game now, with places as they stand: every answer sent so far counts. */
export function endNow(state: PopQuizState): PopQuizState {
  return { ...state, phase: 'over' }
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

function isWholeNumber(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max
}

/** The positions 0 to count - 1 in a random order. */
function shuffled(count: number, random: () => number): number[] {
  const order = Array.from({ length: count }, (_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}

export const rules: GameRules<PopQuizState, PopQuizSettings, PopQuizInput> = {
  /** Every player gets the questions in their own random order, so a glance at a neighbor's phone is no help. */
  setup(players, settings, ctx) {
    if (players.length < manifest.players.min) throw new Error(`${manifest.title} needs at least ${manifest.players.min} players, not counting the host.`)
    const { quiz, pace } = settings
    const tiebreakerCount = Math.max(1, Math.min(settings.tiebreakers ?? DEFAULT_TIEBREAKERS, quiz.tiebreakers.length))
    return {
      players,
      pace,
      quiz,
      phase: 'title',
      tiebreakerCount,
      orders: Object.fromEntries(players.map((player) => [player, shuffled(quiz.questions.length, ctx.random)])),
      picks: quiz.questions.map(() => ({})),
      guesses: Array.from({ length: tiebreakerCount }, () => ({})),
      submitted: [],
      reviewIndex: 0,
      revealed: false,
      tiebreakStep: 0,
    }
  },

  /** While the quiz is open a player can answer and change answers in any order, until they submit. Once everyone has submitted, the quiz closes. */
  onInput(state, player, input) {
    if (state.phase !== 'quiz' || !state.players.includes(player) || state.submitted.includes(player)) return state
    if (input.type === 'pick') {
      if (!isWholeNumber(input.question, state.quiz.questions.length - 1) || !isWholeNumber(input.option, OPTIONS_PER_QUESTION - 1)) return state
      return { ...state, picks: state.picks.map((question, i) => (i === input.question ? { ...question, [player]: input.option } : question)) }
    }
    if (input.type === 'guess') {
      if (!isWholeNumber(input.tiebreaker, state.tiebreakerCount - 1) || !isWholeNumber(input.value, MAX_WHOLE_NUMBER)) return state
      return { ...state, guesses: state.guesses.map((round, i) => (i === input.tiebreaker ? { ...round, [player]: input.value } : round)) }
    }
    if (input.type === 'submit') {
      const submitted = [...state.submitted, player]
      const next = { ...state, submitted }
      return state.players.every((id) => submitted.includes(id)) ? { ...next, phase: 'review', reviewIndex: 0, revealed: false } : next
    }
    return state
  },

  /**
   * quiz: time's up (or the host closes it early). Everything else is the host's Next: start the quiz, show the answer,
   * go to the next question, then any tiebreakers that were needed, then the final standings.
   */
  onTimer(state) {
    if (state.phase === 'title') return { ...state, phase: 'quiz' }
    if (state.phase === 'quiz') return { ...state, phase: 'review', reviewIndex: 0, revealed: false }
    if (state.phase === 'review') {
      if (!state.revealed) return { ...state, revealed: true }
      if (state.reviewIndex + 1 < state.quiz.questions.length) return { ...state, reviewIndex: state.reviewIndex + 1, revealed: false }
      return tiebreakResult(state)?.rounds.length ? { ...state, phase: 'tiebreak', tiebreakStep: 0 } : { ...state, phase: 'over' }
    }
    if (state.phase === 'tiebreak') {
      const rounds = tiebreakResult(state)!.rounds
      return state.tiebreakStep + 1 < rounds.length ? { ...state, tiebreakStep: state.tiebreakStep + 1 } : { ...state, phase: 'over' }
    }
    return state
  },

  isOver(state) {
    return state.phase === 'over'
  },

  /**
   * Most points first; equal points share a place. A tie for first goes to the tiebreakers (closest guess, then the
   * next tiebreaker for those still level, then whoever submitted first); everyone else who was tied for first
   * shares the next place, and the rest follow by points.
   */
  finishingOrder(state): FinishingOrder {
    const points = finalScores(state)
    const tiebreak = tiebreakResult(state)
    if (!tiebreak) return byPoints(state.players, points)
    const dropped = tiebreak.contenders.filter((player) => !tiebreak.winners.includes(player))
    const rest = state.players.filter((player) => !tiebreak.contenders.includes(player))
    return [tiebreak.winners, ...(dropped.length > 0 ? [dropped] : []), ...byPoints(rest, points)]
  },
}
