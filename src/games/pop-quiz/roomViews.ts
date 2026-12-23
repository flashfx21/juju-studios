// ABOUTME: Pop Quiz in a room: the view every phone and the TV may read (the questions once the quiz opens, but no answer
// ABOUTME: or picks until the host shows them), each player's own order and answers, and the host's note for what is on screen.
import type { FinishingOrder, PlayerId } from '../types'
import { isRevealed, progress, rules, scores, tiebreakResult, type Pace, type Phase, type PopQuizState } from './rules'

/** One question, as everyone may see it. */
export interface QuestionView {
  prompt: string
  options: string[]
  /** Null until the host shows this question's answer. */
  reveal: {
    answerIndex: number
    line: string
    /** Each player's pick; null for no answer. */
    picks: Record<PlayerId, number | null>
  } | null
}

/** A tiebreaker as it is asked: the closest-guess question that ends everyone's quiz. */
export interface TiebreakerView {
  prompt: string
  unit: string
}

/** A tiebreaker that was needed, as the host shows it. */
export interface TiebreakRoundView {
  /** Which of the quiz's tiebreakers this is, from 0. */
  tiebreaker: number
  /** The players still level going into it. */
  contenders: PlayerId[]
  answer: number
  fact: string
  guesses: Record<PlayerId, number | null>
  /** The contenders with the closest guess. */
  closest: PlayerId[]
  /** Another tiebreaker follows for the players still level. */
  another: boolean
  /** On the last tiebreaker only: who takes first place, and whether it came down to who submitted first. */
  settled: { winners: PlayerId[]; bySubmitOrder: boolean } | null
}

/** Everything the room may see of a game. The host publishes it; phones and the TV draw from it. */
export interface PublicView {
  players: readonly PlayerId[]
  title: string
  pace: Pace
  phase: Phase
  questionCount: number
  /** Every question in quiz order; empty until the quiz opens. Each player's own order is in their private view. */
  questions: QuestionView[]
  /** The tiebreakers that end the quiz; empty until the quiz opens. */
  tiebreakers: TiebreakerView[]
  /** How many questions each player has answered, never which or what. */
  answered: Record<PlayerId, number>
  /** Who has submitted, first to submit first. */
  submitted: PlayerId[]
  /** The question the host is showing in the review, from 0. */
  reviewIndex: number
  /** Whether that question's answer is showing. */
  revealed: boolean
  /** The tiebreakers shown so far: up to the host's place in them, all of them once the game is over. */
  tiebreakRounds: TiebreakRoundView[]
  /** Points from the questions shown so far. */
  scores: Record<PlayerId, number>
  /** Null until the game is over. */
  order: FinishingOrder | null
}

/** What one player alone may see: their own order and answers, and for the host the note for what is on screen. */
export interface PrivateView {
  phase: Phase
  /** This player's own order for the questions, as positions in the quiz. */
  order?: number[]
  /** This player's picks, one entry per question in quiz order; null for none yet. */
  picks?: (number | null)[]
  /** This player's guesses, one entry per tiebreaker; null for none yet. */
  guesses?: (number | null)[]
  submitted?: boolean
  /** For the host's phone only: the note for the question or tiebreaker they are showing. */
  hostNote?: string
}

function tiebreakRounds(state: PopQuizState): TiebreakRoundView[] {
  if (state.phase !== 'tiebreak' && state.phase !== 'over') return []
  const result = tiebreakResult(state)
  if (!result) return []
  const shown = state.phase === 'over' ? result.rounds : result.rounds.slice(0, state.tiebreakStep + 1)
  return shown.map((round, i) => {
    const tiebreaker = state.quiz.tiebreakers[round.tiebreaker]
    const last = i === result.rounds.length - 1
    return {
      tiebreaker: round.tiebreaker,
      contenders: round.contenders,
      answer: tiebreaker.answer,
      fact: tiebreaker.fact,
      guesses: Object.fromEntries(round.contenders.map((player) => [player, state.guesses[round.tiebreaker][player] ?? null])),
      closest: round.closest,
      another: !last,
      settled: last ? { winners: result.winners, bySubmitOrder: result.bySubmitOrder } : null,
    }
  })
}

/**
 * The game with every secret left out: nothing of the quiz on the title card, no answer, reveal line or picks until
 * the host shows a question, no tiebreaker answer or guesses until the host shows it, and never a source or a host note.
 */
export function publicView(state: PopQuizState): PublicView {
  const open = state.phase !== 'title'
  return {
    players: state.players,
    title: state.quiz.title,
    pace: state.pace,
    phase: state.phase,
    questionCount: state.quiz.questions.length,
    questions: open
      ? state.quiz.questions.map((question, i) => ({
          prompt: question.prompt,
          options: question.options,
          reveal: isRevealed(state, i)
            ? {
                answerIndex: question.answerIndex,
                line: question.reveal,
                picks: Object.fromEntries(state.players.map((player) => [player, state.picks[i][player] ?? null])),
              }
            : null,
        }))
      : [],
    tiebreakers: open ? state.quiz.tiebreakers.slice(0, state.tiebreakerCount).map(({ prompt, unit }) => ({ prompt, unit })) : [],
    answered: progress(state),
    submitted: state.submitted,
    reviewIndex: state.reviewIndex,
    revealed: state.revealed,
    tiebreakRounds: tiebreakRounds(state),
    scores: scores(state),
    order: rules.isOver(state) ? rules.finishingOrder(state) : null,
  }
}

/** This player's own order, picks and guesses, and for the host the note for what they are showing. */
export function privateView(state: PopQuizState, player: PlayerId, isHost: boolean): PrivateView {
  const view: PrivateView = { phase: state.phase }
  if (state.phase !== 'title' && state.players.includes(player)) {
    view.order = state.orders[player]
    view.picks = state.picks.map((question) => question[player] ?? null)
    view.guesses = state.guesses.map((round) => round[player] ?? null)
    view.submitted = state.submitted.includes(player)
  }
  if (isHost) {
    const note =
      state.phase === 'review'
        ? state.quiz.questions[state.reviewIndex].hostNote
        : state.phase === 'tiebreak'
          ? state.quiz.tiebreakers[tiebreakResult(state)!.rounds[state.tiebreakStep].tiebreaker].hostNote
          : undefined
    if (note) view.hostNote = note
  }
  return view
}

/** Does this private view belong to the game the room is showing now? One left from the last game is ignored. */
export function isCurrent(mine: PrivateView | null | undefined, shared: PublicView): mine is PrivateView {
  return !!mine && mine.phase === shared.phase
}
