// ABOUTME: Tests for Pop Quiz's room views: the room holds nothing of the quiz before it opens, and no answer, reveal line,
// ABOUTME: pick, guess, source or host note until the host shows it; each phone gets back only its own. Run with `npm test`.
import { describe, expect, it } from 'vitest'
import sample from '../../../packs/pop-quiz/sample.json'
import type { Quiz } from './checkQuiz'
import { isCurrent, privateView, publicView } from './roomViews'
import { rules, type PopQuizState } from './rules'

const QUIZ = sample as Quiz
const CTX = { now: 0, random: () => 0 }
const PLAYERS = ['ana', 'ben', 'cy']
const HOST = 'host'
const COUNT = QUIZ.questions.length
/** The question with a host note in the sample quiz. */
const NOTED = QUIZ.questions.findIndex((question) => question.hostNote)
/** Guesses no other number in the game looks like. */
const GUESSES: Record<string, number> = { ana: 918273, ben: 827364, cy: 736455 }

const next = (state: PopQuizState) => rules.onTimer(state, CTX)
const act = (state: PopQuizState, player: string, input: Parameters<typeof rules.onInput>[2]) => rules.onInput(state, player, input, CTX)

/** The quiz open, with everyone right on everything and a guess in, and nobody submitted yet. */
function open(): PopQuizState {
  let state = next(rules.setup(PLAYERS, { pace: 'normal', quiz: QUIZ }, CTX))
  for (const player of PLAYERS) {
    QUIZ.questions.forEach((question, i) => (state = act(state, player, { type: 'pick', question: i, option: question.answerIndex })))
    state = act(state, player, { type: 'guess', tiebreaker: 0, value: GUESSES[player] })
  }
  return state
}

/** The same game with everyone submitted and the host showing question `index`, its answer hidden. */
function showing(index: number): PopQuizState {
  let state = PLAYERS.reduce((now, player) => act(now, player, { type: 'submit' }), open())
  for (let i = 0; i < index; i++) state = next(next(state))
  return state
}

const text = (value: unknown) => JSON.stringify(value)
const answerSecrets = (from: number) => QUIZ.questions.slice(from).map((question) => question.reveal)
const neverShown = [
  ...QUIZ.questions.flatMap((question) => [question.source, question.hostNote ?? []]).flat(),
  ...QUIZ.tiebreakers.flatMap((tiebreaker) => [tiebreaker.source, tiebreaker.hostNote ?? []]).flat(),
]

describe('the room view', () => {
  it('holds nothing of the quiz on the title card but its title and length', () => {
    const view = publicView(rules.setup(PLAYERS, { pace: 'normal', quiz: QUIZ }, CTX))
    expect(view.questions).toEqual([])
    expect(view.tiebreakers).toEqual([])
    expect(view.questionCount).toBe(COUNT)
    const json = text(view)
    for (const question of QUIZ.questions) expect(json).not.toContain(question.prompt)
    for (const tiebreaker of QUIZ.tiebreakers) expect(json).not.toContain(tiebreaker.prompt)
  })

  it('has every question while the quiz is open, with no answers, picks or guesses', () => {
    const view = publicView(open())
    expect(view.questions.map((question) => question.prompt)).toEqual(QUIZ.questions.map((question) => question.prompt))
    expect(view.questions.every((question) => question.reveal === null)).toBe(true)
    expect(view.tiebreakers).toEqual([{ prompt: QUIZ.tiebreakers[0].prompt, unit: QUIZ.tiebreakers[0].unit }])
    const json = text(view)
    expect(json).not.toContain('answerIndex')
    expect(json).not.toContain('"answer":')
    expect(json).not.toContain(QUIZ.tiebreakers[0].fact)
    for (const secret of [...answerSecrets(0), ...neverShown]) expect(json).not.toContain(secret)
    for (const value of Object.values(GUESSES)) expect(json).not.toContain(String(value))
  })

  it('says how many each player has answered and who has submitted, never what', () => {
    const state = act(open(), 'ben', { type: 'submit' })
    const view = publicView(state)
    expect(view.answered).toEqual({ ana: COUNT, ben: COUNT, cy: COUNT })
    expect(view.submitted).toEqual(['ben'])
    expect(text(view)).not.toContain('orders')
  })

  it('keeps an answer back until the host shows it, then gives it with who picked what', () => {
    const asked = showing(1)
    const before = publicView(asked)
    expect(before.questions[0].reveal).toEqual({
      answerIndex: QUIZ.questions[0].answerIndex,
      line: QUIZ.questions[0].reveal,
      picks: Object.fromEntries(PLAYERS.map((player) => [player, QUIZ.questions[0].answerIndex])),
    })
    expect(before.questions[1].reveal).toBeNull()
    for (const secret of answerSecrets(1)) expect(text(before)).not.toContain(secret)
    expect(before.scores).toEqual({ ana: 1, ben: 1, cy: 1 })

    const after = publicView(next(asked))
    expect(after.questions[1].reveal?.answerIndex).toBe(QUIZ.questions[1].answerIndex)
    for (const secret of answerSecrets(2)) expect(text(after)).not.toContain(secret)
    expect(after.scores).toEqual({ ana: 2, ben: 2, cy: 2 })
  })

  it('marks a player with no answer as null in the reveal', () => {
    let state = next(rules.setup(PLAYERS, { pace: 'normal', quiz: QUIZ }, CTX))
    state = act(state, 'ana', { type: 'pick', question: 0, option: 1 })
    const view = publicView(next(next(state)))
    expect(view.questions[0].reveal?.picks).toEqual({ ana: 1, ben: null, cy: null })
  })

  it('keeps the tiebreaker answer and guesses back until the host shows the tiebreaker', () => {
    let state = showing(COUNT - 1)
    state = next(state)
    const lastAnswer = text(publicView(state))
    expect(publicView(state).tiebreakRounds).toEqual([])
    expect(lastAnswer).not.toContain(QUIZ.tiebreakers[0].fact)
    for (const value of Object.values(GUESSES)) expect(lastAnswer).not.toContain(String(value))

    state = next(state)
    expect(state.phase).toBe('tiebreak')
    const [round] = publicView(state).tiebreakRounds
    expect(round.answer).toBe(QUIZ.tiebreakers[0].answer)
    expect(round.guesses).toEqual(GUESSES)
    expect(round.closest).toEqual(['cy'])
    expect(round.another).toBe(false)
    expect(round.settled).toEqual({ winners: ['cy'], bySubmitOrder: false })
  })

  it('never holds a source or a host note, even when the game is over', () => {
    let state = showing(0)
    while (state.phase !== 'over') state = next(state)
    const view = publicView(state)
    expect(view.order).toEqual([['cy'], ['ana', 'ben']])
    expect(view.questions.every((question) => question.reveal !== null)).toBe(true)
    expect(view.tiebreakRounds).toHaveLength(1)
    for (const secret of neverShown) expect(text(view)).not.toContain(secret)
  })
})

describe("a player's own view", () => {
  it('gives back their own order, picks, guess and whether they submitted', () => {
    const state = act(open(), 'ben', { type: 'submit' })
    const ben = privateView(state, 'ben', false)
    expect(ben.order).toEqual(state.orders.ben)
    expect(ben.picks).toEqual(QUIZ.questions.map((question) => question.answerIndex))
    expect(ben.guesses).toEqual([GUESSES.ben])
    expect(ben.submitted).toBe(true)
    expect(privateView(state, 'ana', false).submitted).toBe(false)
  })

  it("never carries anyone else's guess, an answer or a host note", () => {
    const json = text(privateView(open(), 'ana', false))
    expect(json).not.toContain(String(GUESSES.ben))
    expect(json).not.toContain('hostNote')
    for (const secret of [...answerSecrets(0), ...neverShown]) expect(json).not.toContain(secret)
  })

  it('has null for a question or tiebreaker with no answer yet', () => {
    let state = next(rules.setup(PLAYERS, { pace: 'normal', quiz: QUIZ }, CTX))
    state = act(state, 'ana', { type: 'pick', question: 2, option: 3 })
    const ana = privateView(state, 'ana', false)
    expect(ana.picks).toEqual(QUIZ.questions.map((_, i) => (i === 2 ? 3 : null)))
    expect(ana.guesses).toEqual([null])
  })
})

describe("the host's own view", () => {
  it('has no order or answers, since the host does not play', () => {
    const host = privateView(open(), HOST, true)
    expect(host).toEqual({ phase: 'quiz' })
  })

  it('carries the host note only while the host is showing that question', () => {
    expect(privateView(showing(NOTED), HOST, true).hostNote).toBe(QUIZ.questions[NOTED].hostNote)
    expect(privateView(showing(NOTED), 'ana', false).hostNote).toBeUndefined()
    expect(privateView(showing(NOTED - 1), HOST, true).hostNote).toBeUndefined()
    expect(privateView(open(), HOST, true).hostNote).toBeUndefined()
  })
})

describe('isCurrent', () => {
  it('accepts a view from the phase the room is in, and nothing else', () => {
    const state = open()
    expect(isCurrent(privateView(state, 'ana', false), publicView(state))).toBe(true)
    expect(isCurrent(privateView(state, 'ana', false), publicView(next(state)))).toBe(false)
    expect(isCurrent(null, publicView(state))).toBe(false)
    expect(isCurrent(undefined, publicView(state))).toBe(false)
  })
})
