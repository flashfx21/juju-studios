// ABOUTME: Tests for Pop Quiz rules: each player's own question order, answering and submitting against one clock, the
// ABOUTME: host's walk through the answers, tiebreakers for first place only, and the finishing order. Run with `npm test`.
import { describe, expect, it } from 'vitest'
import sample from '../../../packs/pop-quiz/sample.json'
import type { PlayerId } from '../types'
import type { Quiz } from './checkQuiz'
import {
  endNow,
  finalScores,
  progress,
  rules,
  scores,
  secondsFor,
  tiebreakResult,
  type PopQuizInput,
  type PopQuizState,
  type TiebreakerCount,
} from './rules'

const QUIZ = sample as Quiz
const CTX = { now: 0, random: () => 0 }
const PLAYERS = ['ana', 'ben', 'cy', 'dee']
const COUNT = QUIZ.questions.length
/** The right option for each question of the sample quiz. */
const RIGHT = QUIZ.questions.map((question) => question.answerIndex)
const wrong = (question: number) => (RIGHT[question] + 1) % 4
const TARGETS = QUIZ.tiebreakers.map((tiebreaker) => tiebreaker.answer)

const start = (players: readonly PlayerId[] = PLAYERS, tiebreakers?: TiebreakerCount) =>
  rules.setup(players, { pace: 'normal', quiz: QUIZ, tiebreakers }, CTX)
const input = (state: PopQuizState, player: PlayerId, move: PopQuizInput) => rules.onInput(state, player, move, CTX)
const pick = (state: PopQuizState, player: PlayerId, question: number, option: number) => input(state, player, { type: 'pick', question, option })
const guess = (state: PopQuizState, player: PlayerId, value: number, tiebreaker = 0) => input(state, player, { type: 'guess', tiebreaker, value })
const submit = (state: PopQuizState, player: PlayerId) => input(state, player, { type: 'submit' })
const next = (state: PopQuizState) => rules.onTimer(state, CTX)

/** The quiz open, with each player's first `right[player]` questions (in quiz order) right and the rest wrong. Nobody has submitted. */
function answered(right: Record<PlayerId, number>, tiebreakers?: TiebreakerCount): PopQuizState {
  const players = Object.keys(right)
  let state = next(start(players, tiebreakers))
  for (const player of players) {
    for (let question = 0; question < COUNT; question++)
      state = pick(state, player, question, question < right[player] ? RIGHT[question] : wrong(question))
  }
  return state
}

/** Everyone submits in the order given, which closes the quiz. */
function submitAll(state: PopQuizState, order: readonly PlayerId[] = state.players): PopQuizState {
  return order.reduce(submit, state)
}

/** The host taps through every answer and any tiebreakers, to the final standings. */
function toTheEnd(state: PopQuizState): PopQuizState {
  let now = state.phase === 'quiz' ? next(state) : state
  while (now.phase !== 'over') now = next(now)
  return now
}

describe('setup', () => {
  it('opens on the title card with every question unanswered', () => {
    const state = start()
    expect(state.phase).toBe('title')
    expect(state.picks).toHaveLength(COUNT)
    expect(scores(state)).toEqual({ ana: 0, ben: 0, cy: 0, dee: 0 })
  })

  it('needs 2 players', () => {
    expect(() => start(['ana'])).toThrow()
    expect(() => start(['ana', 'ben'])).not.toThrow()
  })

  it('gives every player all the questions, each in their own order', () => {
    let seed = 1
    const random = () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    const state = rules.setup(PLAYERS, { pace: 'normal', quiz: QUIZ }, { now: 0, random })
    const inQuizOrder = Array.from({ length: COUNT }, (_, i) => i)
    for (const player of PLAYERS) expect([...state.orders[player]].sort((a, b) => a - b)).toEqual(inQuizOrder)
    expect(new Set(PLAYERS.map((player) => state.orders[player].join())).size).toBeGreaterThan(1)
  })

  it('asks one tiebreaker unless the host picks more, and never more than the quiz has', () => {
    expect(start().tiebreakerCount).toBe(1)
    expect(start(PLAYERS, 2).tiebreakerCount).toBe(2)
    const short = rules.setup(PLAYERS, { pace: 'normal', quiz: { ...QUIZ, tiebreakers: QUIZ.tiebreakers.slice(0, 1) }, tiebreakers: 3 }, CTX)
    expect(short.tiebreakerCount).toBe(1)
  })
})

describe('the quiz', () => {
  it('starts with the host and runs on one clock for the whole quiz, set by the pace', () => {
    const title = start()
    expect(secondsFor(title)).toBeNull()
    expect(next(title).phase).toBe('quiz')
    const seconds = (pace: 'quick' | 'normal' | 'relaxed') => secondsFor(next(rules.setup(PLAYERS, { pace, quiz: QUIZ }, CTX)))
    expect([seconds('quick'), seconds('normal'), seconds('relaxed')]).toEqual([120, 300, 600])
  })

  it('takes answers to any question in any order, and lets a player change one', () => {
    let state = next(start())
    state = pick(state, 'ana', 4, 1)
    state = pick(state, 'ana', 0, 2)
    state = pick(state, 'ana', 4, 3)
    expect(state.picks[4]).toEqual({ ana: 3 })
    expect(state.picks[0]).toEqual({ ana: 2 })
    expect(progress(state)).toEqual({ ana: 2, ben: 0, cy: 0, dee: 0 })
  })

  it('ignores a pick that is not a real option or question, from a stranger, or before the quiz opens', () => {
    const open = next(start())
    expect(pick(open, 'ana', 0, 4)).toBe(open)
    expect(pick(open, 'ana', 0, 1.5)).toBe(open)
    expect(pick(open, 'ana', COUNT, 0)).toBe(open)
    expect(pick(open, 'ana', -1, 0)).toBe(open)
    expect(pick(open, 'zed', 0, 0)).toBe(open)
    const title = start()
    expect(pick(title, 'ana', 0, 0)).toBe(title)
  })

  it('takes a whole-number guess for a tiebreaker that is asked, and nothing else', () => {
    const open = next(start())
    expect(guess(open, 'ana', 120).guesses[0]).toEqual({ ana: 120 })
    expect(guess(guess(open, 'ana', 120), 'ana', 90).guesses[0]).toEqual({ ana: 90 })
    expect(guess(open, 'ana', -1)).toBe(open)
    expect(guess(open, 'ana', 1.5)).toBe(open)
    expect(guess(open, 'ana', 120, 1)).toBe(open)
  })

  it('locks a player once they submit, and remembers who submitted first', () => {
    let state = pick(next(start()), 'ben', 0, RIGHT[0])
    state = submit(submit(state, 'ben'), 'ana')
    expect(state.submitted).toEqual(['ben', 'ana'])
    expect(pick(state, 'ben', 0, wrong(0))).toBe(state)
    expect(guess(state, 'ben', 5)).toBe(state)
    expect(submit(state, 'ben')).toBe(state)
    expect(state.phase).toBe('quiz')
  })

  it('closes when everyone has submitted', () => {
    const state = submitAll(next(start()))
    expect(state.phase).toBe('review')
    expect(secondsFor(state)).toBeNull()
  })

  it('closes when time runs out or the host ends it, and every answer sent still counts', () => {
    let state = pick(next(start()), 'ana', 0, RIGHT[0])
    state = next(state)
    expect(state.phase).toBe('review')
    expect(state.submitted).toEqual([])
    expect(finalScores(state).ana).toBe(1)
    expect(pick(state, 'ana', 1, RIGHT[1])).toBe(state)
  })
})

describe("the host's walk through the answers", () => {
  it('shows each question, then its answer, one tap at a time, with the scores building up', () => {
    let state = submitAll(answered({ ana: 2, ben: 1, cy: 0, dee: 0 }))
    expect([state.reviewIndex, state.revealed]).toEqual([0, false])
    expect(scores(state)).toEqual({ ana: 0, ben: 0, cy: 0, dee: 0 })
    state = next(state)
    expect([state.reviewIndex, state.revealed]).toEqual([0, true])
    expect(scores(state)).toEqual({ ana: 1, ben: 1, cy: 0, dee: 0 })
    state = next(state)
    expect([state.reviewIndex, state.revealed]).toEqual([1, false])
    expect(scores(state)).toEqual({ ana: 1, ben: 1, cy: 0, dee: 0 })
    state = next(state)
    expect(scores(state)).toEqual({ ana: 2, ben: 1, cy: 0, dee: 0 })
  })

  it('ends with the final standings when one player is ahead', () => {
    let state = submitAll(answered({ ana: 3, ben: 2, cy: 1, dee: 0 }))
    for (let tap = 0; tap < COUNT * 2 - 1; tap++) state = next(state)
    expect([state.phase, state.reviewIndex, state.revealed]).toEqual(['review', COUNT - 1, true])
    state = next(state)
    expect(state.phase).toBe('over')
    expect(next(state)).toBe(state)
  })

  it('goes to the tiebreaker when first place is tied', () => {
    let state = submitAll(answered({ ana: 3, ben: 3, cy: 1, dee: 0 }))
    for (let tap = 0; tap < COUNT * 2; tap++) state = next(state)
    expect(state.phase).toBe('tiebreak')
    expect(next(state).phase).toBe('over')
  })
})

describe('tiebreakers', () => {
  it('are not used when one player is ahead on points', () => {
    expect(tiebreakResult(answered({ ana: 3, ben: 2, cy: 2, dee: 0 }))).toBeNull()
  })

  it('go to the closest guess, over or under, among the players tied for first only', () => {
    let state = answered({ ana: 3, ben: 3, cy: 1, dee: 0 })
    state = guess(guess(guess(state, 'ana', TARGETS[0] + 9), 'ben', TARGETS[0] - 4), 'cy', TARGETS[0])
    const result = tiebreakResult(submitAll(state))!
    expect(result.contenders).toEqual(['ana', 'ben'])
    expect(result.winners).toEqual(['ben'])
    expect(result.bySubmitOrder).toBe(false)
  })

  it('count no guess as losing to any guess', () => {
    const state = guess(answered({ ana: 3, ben: 3, cy: 1, dee: 0 }), 'ana', TARGETS[0] + 5000)
    expect(tiebreakResult(submitAll(state))!.winners).toEqual(['ana'])
  })

  it('move to the next one for players still level, when the host asked for more than one', () => {
    let state = answered({ ana: 3, ben: 3, cy: 3, dee: 0 }, 2)
    state = guess(guess(guess(state, 'ana', TARGETS[0] + 6), 'ben', TARGETS[0] - 6), 'cy', TARGETS[0] + 50)
    state = guess(guess(state, 'ana', TARGETS[1] + 20, 1), 'ben', TARGETS[1] - 3, 1)
    const result = tiebreakResult(submitAll(state))!
    expect(result.rounds.map((round) => [round.contenders, round.closest])).toEqual([
      [
        ['ana', 'ben', 'cy'],
        ['ana', 'ben'],
      ],
      [['ana', 'ben'], ['ben']],
    ])
    expect(result.winners).toEqual(['ben'])
  })

  it('stop as soon as one player is ahead, so a later tiebreaker is never shown', () => {
    let state = answered({ ana: 3, ben: 3, cy: 1, dee: 0 }, 2)
    state = guess(guess(state, 'ana', TARGETS[0] + 1), 'ben', TARGETS[0] + 2)
    state = submitAll(state)
    expect(tiebreakResult(state)!.rounds).toHaveLength(1)
    for (let tap = 0; tap < COUNT * 2; tap++) state = next(state)
    expect(state.phase).toBe('tiebreak')
    expect(next(state).phase).toBe('over')
  })

  it('still level after the last one: whoever submitted first takes first place', () => {
    let state = answered({ ana: 3, ben: 3, cy: 1, dee: 0 })
    state = guess(guess(state, 'ana', TARGETS[0] + 6), 'ben', TARGETS[0] - 6)
    const result = tiebreakResult(submitAll(state, ['cy', 'ben', 'ana', 'dee']))!
    expect(result.winners).toEqual(['ben'])
    expect(result.bySubmitOrder).toBe(true)
  })

  it('a player who submitted beats one the clock cut off, when the guesses leave them level', () => {
    let state = answered({ ana: 3, ben: 3, cy: 1, dee: 0 })
    state = next(submit(state, 'ana'))
    expect(tiebreakResult(state)!.winners).toEqual(['ana'])
  })

  it('nobody guessed and nobody submitted: they share first place', () => {
    const result = tiebreakResult(next(answered({ ana: 3, ben: 3, cy: 1, dee: 0 })))!
    expect(result.winners).toEqual(['ana', 'ben'])
    expect(result.bySubmitOrder).toBe(false)
  })

  it('walks the host through each tiebreaker that was needed', () => {
    let state = answered({ ana: 3, ben: 3, cy: 3, dee: 0 }, 2)
    state = guess(guess(guess(state, 'ana', TARGETS[0] + 6), 'ben', TARGETS[0] - 6), 'cy', TARGETS[0] + 50)
    state = submitAll(guess(state, 'ana', TARGETS[1], 1))
    for (let tap = 0; tap < COUNT * 2; tap++) state = next(state)
    expect([state.phase, state.tiebreakStep]).toEqual(['tiebreak', 0])
    state = next(state)
    expect([state.phase, state.tiebreakStep]).toEqual(['tiebreak', 1])
    expect(next(state).phase).toBe('over')
  })
})

describe('finishing order', () => {
  it('ranks by points, and players level below first share a place', () => {
    const state = toTheEnd(submitAll(answered({ ana: 4, ben: 2, cy: 2, dee: 0 })))
    expect(rules.isOver(state)).toBe(true)
    expect(rules.finishingOrder(state)).toEqual([['ana'], ['ben', 'cy'], ['dee']])
  })

  it('puts the tiebreaker winner first and the others who were tied for first next, together', () => {
    let state = answered({ ana: 3, ben: 3, cy: 3, dee: 1 })
    state = guess(guess(guess(state, 'ana', TARGETS[0] + 30), 'ben', TARGETS[0] + 2), 'cy', TARGETS[0] - 40)
    expect(rules.finishingOrder(toTheEnd(submitAll(state)))).toEqual([['ben'], ['ana', 'cy'], ['dee']])
  })

  it('shares first place only when nothing could split the players', () => {
    const state = toTheEnd(answered({ ana: 3, ben: 3, cy: 1, dee: 0 }))
    expect(rules.finishingOrder(state)).toEqual([['ana', 'ben'], ['cy'], ['dee']])
  })

  it('counts every answer when the host ends the game early', () => {
    const state = endNow(answered({ ana: 1, ben: 3, cy: 2, dee: 0 }))
    expect(rules.isOver(state)).toBe(true)
    expect(scores(state)).toEqual({ ana: 1, ben: 3, cy: 2, dee: 0 })
    expect(rules.finishingOrder(state)).toEqual([['ben'], ['cy'], ['ana'], ['dee']])
  })
})
