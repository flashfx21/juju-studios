// ABOUTME: Pop Quiz in a room: the view every phone and the TV may read (no answer, picks or coming questions until
// ABOUTME: the reveal), each player's own pick or guess, and the host's note for the question they are reading out.
import type { FinishingOrder, PlayerId } from '../types'
import type { QuestionTime } from './checkQuiz'
import { currentQuestion, currentTiebreak, revealedCount, rules, scores, tiebreakerOf, type Pace, type Phase, type PopQuizState } from './rules'

/** The question on screen, as everyone may see it. */
export interface QuestionView {
  prompt: string
  options: string[]
  time: QuestionTime
  /** Who has answered, never what they picked. */
  answered: PlayerId[]
  /** Null until the reveal. */
  reveal: {
    answerIndex: number
    line: string
    /** Each player's pick; null for no answer. */
    picks: Record<PlayerId, number | null>
  } | null
}

/** The tiebreaker on screen, as everyone may see it. */
export interface TiebreakView {
  /** 1 for the first tiebreaker played, 2 for the next. */
  number: number
  prompt: string
  unit: string
  contenders: PlayerId[]
  /** Who has guessed, never what. */
  guessed: PlayerId[]
  /** Null until the reveal. */
  result: {
    answer: number
    fact: string
    guesses: Record<PlayerId, number | null>
    /** The contenders with the closest guess: one winner, or the players still level. */
    closest: PlayerId[]
    /** Another tiebreaker follows for the players still level. */
    another: boolean
  } | null
}

/** Everything the room may see of a game. The host publishes it; phones and the TV draw from it. */
export interface PublicView {
  players: readonly PlayerId[]
  title: string
  pace: Pace
  phase: Phase
  /** The question being asked or just revealed, from 0. */
  questionIndex: number
  questionCount: number
  /** Null on the title card. */
  question: QuestionView | null
  /** Null until first place goes to a tiebreaker. */
  tiebreak: TiebreakView | null
  /** Points from the questions revealed so far. */
  scores: Record<PlayerId, number>
  /** Null until the game is over. */
  order: FinishingOrder | null
}

/** What one player alone may see: their own pick for the open question, or their own guess for the open tiebreaker. */
export interface PrivateView {
  phase: Phase
  questionIndex: number
  /** How many tiebreakers have started, so a guess for an earlier one is never shown for the next. */
  tiebreaks: number
  pick?: number
  guess?: number
  /** For the host's phone only: the note for what they are reading out. */
  hostNote?: string
}

function questionView(state: PopQuizState): QuestionView | null {
  if (state.phase === 'title') return null
  const question = currentQuestion(state)
  const picks = state.picks[state.questionIndex]
  const revealed = revealedCount(state) > state.questionIndex
  return {
    prompt: question.prompt,
    options: question.options,
    time: question.time,
    answered: state.players.filter((player) => player in picks),
    reveal: revealed
      ? {
          answerIndex: question.answerIndex,
          line: question.reveal,
          picks: Object.fromEntries(state.players.map((player) => [player, picks[player] ?? null])),
        }
      : null,
  }
}

function tiebreakView(state: PopQuizState): TiebreakView | null {
  const round = currentTiebreak(state)
  if (!round) return null
  const tiebreaker = tiebreakerOf(state, round)
  return {
    number: state.tiebreaks.length,
    prompt: tiebreaker.prompt,
    unit: tiebreaker.unit,
    contenders: round.contenders,
    guessed: round.contenders.filter((player) => player in round.guesses),
    result: round.closest
      ? {
          answer: tiebreaker.answer,
          fact: tiebreaker.fact,
          guesses: Object.fromEntries(round.contenders.map((player) => [player, round.guesses[player] ?? null])),
          closest: round.closest,
          another: round.closest.length > 1 && state.tiebreaks.length < state.quiz.tiebreakers.length,
        }
      : null,
  }
}

/**
 * The game with every secret left out: no answer, reveal line or picks until the reveal, nothing at all of the
 * questions and tiebreakers still to come, and never a source or a host note.
 */
export function publicView(state: PopQuizState): PublicView {
  return {
    players: state.players,
    title: state.quiz.title,
    pace: state.pace,
    phase: state.phase,
    questionIndex: state.questionIndex,
    questionCount: state.quiz.questions.length,
    question: questionView(state),
    tiebreak: tiebreakView(state),
    scores: scores(state),
    order: rules.isOver(state) ? rules.finishingOrder(state) : null,
  }
}

/** This player's own pick or guess while it can still change, and for the host the note for what is on screen. */
export function privateView(state: PopQuizState, player: PlayerId, isHost: boolean): PrivateView {
  const view: PrivateView = { phase: state.phase, questionIndex: state.questionIndex, tiebreaks: state.tiebreaks.length }
  if (state.phase === 'question') {
    const pick = state.picks[state.questionIndex][player]
    if (pick !== undefined) view.pick = pick
    if (isHost && currentQuestion(state).hostNote) view.hostNote = currentQuestion(state).hostNote
  }
  if (state.phase === 'tiebreak') {
    const round = currentTiebreak(state)!
    const guess = round.guesses[player]
    if (guess !== undefined) view.guess = guess
    if (isHost && tiebreakerOf(state, round).hostNote) view.hostNote = tiebreakerOf(state, round).hostNote
  }
  return view
}

/** Does this private view belong to what the room is showing now? An older one (the last question's pick) is ignored. */
export function isCurrent(mine: PrivateView | null | undefined, shared: PublicView): mine is PrivateView {
  if (!mine || mine.phase !== shared.phase || mine.questionIndex !== shared.questionIndex) return false
  return mine.tiebreaks === (shared.tiebreak?.number ?? 0)
}
