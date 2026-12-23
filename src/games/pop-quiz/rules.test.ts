// ABOUTME: Tests for Pop Quiz rules: picks and the reveal, scoring, tiebreakers for first place only, and the finishing order.
// ABOUTME: Uses the made-up sample quiz; real quizzes never appear in tests. Run with `npm test`.
import { describe, expect, it } from 'vitest'
import sample from '../../../packs/pop-quiz/sample.json'
import type { PlayerId } from '../types'
import type { Quiz } from './checkQuiz'
import { currentTiebreak, endNow, leaders, rules, scores, secondsFor, type PopQuizInput, type PopQuizState } from './rules'

const QUIZ = sample as Quiz
const CTX = { now: 0, random: () => 0 }
const PLAYERS = ['ana', 'ben', 'cy', 'dee']
/** The right option for each question of the sample quiz. */
const RIGHT = QUIZ.questions.map((question) => question.answerIndex)
const wrong = (question: number) => (RIGHT[question] + 1) % 4

const start = (players: readonly PlayerId[] = PLAYERS) => rules.setup(players, { pace: 'normal', quiz: QUIZ }, CTX)
const input = (state: PopQuizState, player: PlayerId, move: PopQuizInput) => rules.onInput(state, player, move, CTX)
const pick = (state: PopQuizState, player: PlayerId, option: number) => input(state, player, { type: 'pick', option })
const guess = (state: PopQuizState, player: PlayerId, value: number) => input(state, player, { type: 'guess', value })
const next = (state: PopQuizState) => rules.onTimer(state, CTX)

/**
 * Plays every question: each player gets the first `right[player]` questions right and the rest wrong.
 * Stops on the last question's reveal.
 */
function playQuestions(right: Record<PlayerId, number>, players: readonly PlayerId[] = PLAYERS): PopQuizState {
  let state = next(start(players))
  for (let question = 0; question < QUIZ.questions.length; question++) {
    for (const player of players) state = pick(state, player, question < right[player] ? RIGHT[question] : wrong(question))
    if (question < QUIZ.questions.length - 1) state = next(state)
  }
  return state
}

describe('setup', () => {
  it('opens on the title card with every question unanswered', () => {
    const state = start()
    expect(state.phase).toBe('title')
    expect(state.picks).toHaveLength(QUIZ.questions.length)
    expect(scores(state)).toEqual({ ana: 0, ben: 0, cy: 0, dee: 0 })
  })

  it('needs 2 players', () => {
    expect(() => start(['ana'])).toThrow()
    expect(() => start(['ana', 'ben'])).not.toThrow()
  })

  it('keeps the questions and their options in the quiz order', () => {
    const state = start()
    expect(state.quiz.questions.map((q) => q.id)).toEqual(sample.questions.map((q) => q.id))
    expect(state.quiz.questions.map((q) => q.options)).toEqual(sample.questions.map((q) => q.options))
  })
})

describe('a question', () => {
  it('starts with the host and has a clock that is longer for a long question', () => {
    let state = start()
    expect(secondsFor(state)).toBeNull()
    state = next(state)
    expect(state.phase).toBe('question')
    expect(secondsFor(state)).toBe(25)
    const long = { ...state, questionIndex: QUIZ.questions.findIndex((q) => q.time === 'long') }
    expect(secondsFor(long)).toBe(60)
  })

  it('counts the last pick a player sent', () => {
    let state = next(start())
    state = pick(state, 'ana', wrong(0))
    state = pick(state, 'ana', RIGHT[0])
    state = next(state)
    expect(scores(state).ana).toBe(1)
  })

  it('closes once everyone has picked, and not before', () => {
    let state = next(start())
    for (const player of PLAYERS.slice(0, 3)) state = pick(state, player, RIGHT[0])
    expect(state.phase).toBe('question')
    state = pick(state, 'dee', wrong(0))
    expect(state.phase).toBe('reveal')
    expect(scores(state)).toEqual({ ana: 1, ben: 1, cy: 1, dee: 0 })
  })

  it('scores 0 for no answer when the clock runs out', () => {
    let state = next(start())
    state = pick(state, 'ana', RIGHT[0])
    state = next(state)
    expect(state.phase).toBe('reveal')
    expect(scores(state)).toEqual({ ana: 1, ben: 0, cy: 0, dee: 0 })
  })

  it('ignores picks after the close, from strangers, and that are not an option', () => {
    let state = next(start())
    expect(pick(state, 'host', RIGHT[0])).toBe(state)
    expect(pick(state, 'ana', 4)).toBe(state)
    expect(pick(state, 'ana', 1.5)).toBe(state)
    expect(guess(state, 'ana', 10)).toBe(state)
    state = next(pick(state, 'ana', wrong(0)))
    expect(pick(state, 'ana', RIGHT[0])).toBe(state)
    expect(scores(state).ana).toBe(0)
  })

  it('does not score the open question until it is revealed', () => {
    let state = next(start())
    state = pick(state, 'ana', RIGHT[0])
    expect(scores(state).ana).toBe(0)
  })

  it("moves to the next question on the host's Next", () => {
    let state = next(next(start()))
    expect(state.phase).toBe('reveal')
    state = next(state)
    expect(state.phase).toBe('question')
    expect(state.questionIndex).toBe(1)
  })
})

describe('the end of the quiz', () => {
  it('ends with no tiebreaker when one player is ahead, and a tie lower down stays tied', () => {
    const state = next(playQuestions({ ana: 5, ben: 3, cy: 3, dee: 1 }))
    expect(state.phase).toBe('over')
    expect(state.tiebreaks).toEqual([])
    expect(rules.finishingOrder(state)).toEqual([['ana'], ['ben', 'cy'], ['dee']])
  })

  it('starts a tiebreaker for the players tied for first, and only them', () => {
    const state = next(playQuestions({ ana: 4, ben: 4, cy: 2, dee: 4 }))
    expect(state.phase).toBe('tiebreak')
    expect(leaders(state)).toEqual(['ana', 'ben', 'dee'])
    expect(currentTiebreak(state)?.contenders).toEqual(['ana', 'ben', 'dee'])
    expect(secondsFor(state)).toBe(30)
    expect(guess(state, 'cy', 88)).toBe(state)
  })
})

describe('a tiebreaker', () => {
  const tied = () => next(playQuestions({ ana: 4, ben: 4, cy: 4, dee: 2 }))
  const answer = QUIZ.tiebreakers[0].answer

  it('goes to the closest guess, over or under; the others tied for first share the next place', () => {
    let state = tied()
    state = guess(state, 'ana', answer - 20)
    state = guess(state, 'ben', answer + 3)
    expect(state.phase).toBe('tiebreak')
    state = guess(state, 'cy', answer + 50)
    expect(state.phase).toBe('tiebreak-reveal')
    expect(currentTiebreak(state)?.closest).toEqual(['ben'])
    state = next(state)
    expect(state.phase).toBe('over')
    expect(rules.finishingOrder(state)).toEqual([['ben'], ['ana', 'cy'], ['dee']])
  })

  it('lets a guess change while it is open, and ignores one that is not a whole number in range', () => {
    let state = tied()
    expect(guess(state, 'ana', -1)).toBe(state)
    expect(guess(state, 'ana', 1.5)).toBe(state)
    expect(guess(state, 'ana', 1_000_000_000)).toBe(state)
    state = guess(state, 'ana', 1)
    state = guess(state, 'ana', answer)
    state = next(state)
    expect(currentTiebreak(state)?.closest).toEqual(['ana'])
  })

  it('counts no guess as losing to any guess', () => {
    let state = tied()
    state = next(guess(state, 'cy', 0))
    expect(currentTiebreak(state)?.closest).toEqual(['cy'])
  })

  it('sends two equally close guesses, one over and one under, to the next tiebreaker with only those two', () => {
    let state = tied()
    state = guess(state, 'ana', answer - 5)
    state = guess(state, 'ben', answer + 5)
    state = guess(state, 'cy', answer + 6)
    expect(currentTiebreak(state)?.closest).toEqual(['ana', 'ben'])
    state = next(state)
    expect(state.phase).toBe('tiebreak')
    expect(state.tiebreaks).toHaveLength(2)
    expect(currentTiebreak(state)).toMatchObject({ tiebreaker: 1, contenders: ['ana', 'ben'], guesses: {} })
    state = guess(state, 'ana', QUIZ.tiebreakers[1].answer)
    state = next(guess(state, 'ben', 0))
    expect(state.phase).toBe('over')
    expect(rules.finishingOrder(state)).toEqual([['ana'], ['ben', 'cy'], ['dee']])
  })

  it('keeps everyone level when nobody guesses', () => {
    let state = next(tied())
    expect(state.phase).toBe('tiebreak-reveal')
    expect(currentTiebreak(state)?.closest).toEqual(['ana', 'ben', 'cy'])
    state = next(state)
    expect(currentTiebreak(state)).toMatchObject({ tiebreaker: 1, contenders: ['ana', 'ben', 'cy'] })
  })

  it('shares first place when the quiz runs out of tiebreakers', () => {
    let state = tied()
    for (let round = 0; round < QUIZ.tiebreakers.length; round++) {
      expect(state.phase).toBe('tiebreak')
      state = guess(state, 'ana', 7)
      state = guess(state, 'ben', 7)
      if (round === 0) state = guess(state, 'cy', 999_999)
      state = next(state)
    }
    expect(state.phase).toBe('over')
    expect(state.tiebreaks).toHaveLength(QUIZ.tiebreakers.length)
    expect(rules.finishingOrder(state)).toEqual([['ana', 'ben'], ['cy'], ['dee']])
  })
})

describe('the host', () => {
  it('is never in the finishing order when they are left out of the players', () => {
    const state = next(playQuestions({ ana: 3, ben: 2, cy: 1, dee: 0 }))
    expect(rules.finishingOrder(state).flat().sort()).toEqual([...PLAYERS].sort())
  })
})

describe('ending early', () => {
  it('ranks by the questions revealed so far and drops the picks of a question still open', () => {
    let state = next(start())
    state = next(pick(state, 'ana', RIGHT[0]))
    state = next(state)
    state = pick(state, 'ben', RIGHT[1])
    state = endNow(state)
    expect(rules.isOver(state)).toBe(true)
    expect(scores(state)).toEqual({ ana: 1, ben: 0, cy: 0, dee: 0 })
    expect(rules.finishingOrder(state)).toEqual([['ana'], ['ben', 'cy', 'dee']])
  })

  it('leaves the players still level sharing first when a tiebreaker is cut short', () => {
    const state = endNow(next(playQuestions({ ana: 4, ben: 4, cy: 1, dee: 0 })))
    expect(rules.finishingOrder(state)).toEqual([['ana', 'ben'], ['cy'], ['dee']])
  })
})
