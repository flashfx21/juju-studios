// ABOUTME: Tests for Pop Quiz's room views: until the reveal the room holds no answer, reveal line, pick, source, host
// ABOUTME: note or coming question, and each phone gets back only its own pick or guess. Run with `npm test`.
import { describe, expect, it } from 'vitest'
import sample from '../../../packs/pop-quiz/sample.json'
import type { Quiz } from './checkQuiz'
import { isCurrent, privateView, publicView } from './roomViews'
import { rules, type PopQuizState } from './rules'

const QUIZ = sample as Quiz
const CTX = { now: 0, random: () => 0 }
const PLAYERS = ['ana', 'ben', 'cy']
const HOST = 'host'
/** The question with a host note in the sample quiz. */
const NOTED = QUIZ.questions.findIndex((question) => question.hostNote)

const next = (state: PopQuizState) => rules.onTimer(state, CTX)
const pick = (state: PopQuizState, player: string, option: number) => rules.onInput(state, player, { type: 'pick', option }, CTX)
const guess = (state: PopQuizState, player: string, value: number) => rules.onInput(state, player, { type: 'guess', value }, CTX)

/** A game stopped with question `index` open and nothing picked. */
function openQuestion(index: number): PopQuizState {
  let state = next(rules.setup(PLAYERS, { pace: 'normal', quiz: QUIZ }, CTX))
  for (let i = 0; i < index; i++) state = next(next(state))
  return state
}

/** A game where everyone got everything right, stopped on the first tiebreaker. */
function openTiebreak(): PopQuizState {
  let state = openQuestion(0)
  while (state.phase !== 'tiebreak') {
    if (state.phase === 'question') for (const player of PLAYERS) state = pick(state, player, QUIZ.questions[state.questionIndex].answerIndex)
    else state = next(state)
  }
  return state
}

/** Every piece of text in the quiz that the room must not see while `index` is open. */
function secretsWhileOpen(index: number): string[] {
  const later = QUIZ.questions.slice(index + 1)
  return [
    QUIZ.questions[index].reveal,
    ...QUIZ.questions.map((q) => q.source),
    ...QUIZ.questions.flatMap((q) => (q.hostNote ? [q.hostNote] : [])),
    ...later.flatMap((q) => [q.prompt, q.reveal]),
    ...QUIZ.tiebreakers.flatMap((t) => [t.prompt, t.fact, t.source, t.hostNote ?? '']).filter((text) => text !== ''),
  ]
}

describe('publicView', () => {
  it('shows only the title and players on the title card', () => {
    const view = publicView(rules.setup(PLAYERS, { pace: 'normal', quiz: QUIZ }, CTX))
    expect(view).toMatchObject({
      phase: 'title',
      title: 'Sample Quiz',
      question: null,
      tiebreak: null,
      order: null,
      questionCount: QUIZ.questions.length,
    })
    const text = JSON.stringify(view)
    for (const question of QUIZ.questions) expect(text).not.toContain(question.prompt)
  })

  it('shows an open question with its options in order, and who answered but not what', () => {
    let state = openQuestion(1)
    state = pick(state, 'ben', 3)
    const view = publicView(state)
    expect(view.question).toEqual({
      prompt: QUIZ.questions[1].prompt,
      options: QUIZ.questions[1].options,
      time: 'normal',
      answered: ['ben'],
      reveal: null,
    })
    expect(Object.keys(view)).not.toContain('picks')
    expect(Object.keys(view)).not.toContain('quiz')
  })

  it('holds no secret text while a question is open', () => {
    for (const index of [0, NOTED, QUIZ.questions.length - 1]) {
      const text = JSON.stringify(publicView(pick(openQuestion(index), 'ana', 2)))
      for (const secret of secretsWhileOpen(index)) expect(text, `question ${index + 1} leaks "${secret}"`).not.toContain(secret)
    }
  })

  it('shows the answer, the reveal line and every pick at the reveal, with no answer as null', () => {
    let state = openQuestion(0)
    state = pick(state, 'ana', QUIZ.questions[0].answerIndex)
    state = next(pick(state, 'ben', 0))
    const view = publicView(state)
    expect(view.question?.reveal).toEqual({
      answerIndex: QUIZ.questions[0].answerIndex,
      line: QUIZ.questions[0].reveal,
      picks: { ana: QUIZ.questions[0].answerIndex, ben: 0, cy: null },
    })
    expect(view.scores).toEqual({ ana: 1, ben: 0, cy: 0 })
    const text = JSON.stringify(view)
    expect(text).not.toContain(QUIZ.questions[0].source)
    expect(text).not.toContain(QUIZ.questions[1].prompt)
  })

  it('shows a tiebreaker with who has guessed but no guess, answer or fact until its reveal', () => {
    let state = openTiebreak()
    state = guess(state, 'ana', 424_242)
    const open = publicView(state)
    expect(open.tiebreak).toEqual({
      number: 1,
      prompt: QUIZ.tiebreakers[0].prompt,
      unit: 'keys',
      contenders: PLAYERS,
      guessed: ['ana'],
      result: null,
    })
    const text = JSON.stringify(open)
    expect(text).not.toContain('424242')
    expect(text).not.toContain(QUIZ.tiebreakers[0].fact)
    expect(text).not.toContain(QUIZ.tiebreakers[1].prompt)

    const revealed = publicView(next(state))
    expect(revealed.tiebreak?.result).toEqual({
      answer: QUIZ.tiebreakers[0].answer,
      fact: QUIZ.tiebreakers[0].fact,
      guesses: { ana: 424_242, ben: null, cy: null },
      closest: ['ana'],
      another: false,
    })
    expect(JSON.stringify(revealed)).not.toContain(QUIZ.tiebreakers[1].prompt)
  })

  it('carries the finishing order only once the game is over', () => {
    const tiebreak = openTiebreak()
    expect(publicView(tiebreak).order).toBeNull()
    const over = next(next(guess(tiebreak, 'cy', 1)))
    expect(publicView(over).order).toEqual([['cy'], ['ana', 'ben']])
  })
})

describe('privateView', () => {
  it("gives a player their own pick and nobody else's", () => {
    let state = openQuestion(0)
    state = pick(state, 'ana', 1)
    expect(privateView(state, 'ana', false).pick).toBe(1)
    expect(privateView(state, 'ben', false).pick).toBeUndefined()
  })

  it('gives the host note to the host only, and only for the question on screen', () => {
    const noted = openQuestion(NOTED)
    expect(privateView(noted, HOST, true).hostNote).toBe(QUIZ.questions[NOTED].hostNote)
    expect(privateView(noted, 'ana', false).hostNote).toBeUndefined()
    expect(privateView(openQuestion(0), HOST, true).hostNote).toBeUndefined()
    expect(privateView(next(noted), HOST, true).hostNote).toBeUndefined()
  })

  it('never holds the answer', () => {
    const state = openQuestion(0)
    expect(Object.keys(privateView(state, HOST, true)).sort()).toEqual(['phase', 'questionIndex', 'tiebreaks'])
  })

  it('gives a tied player their own guess while the tiebreaker is open', () => {
    let state = openTiebreak()
    state = guess(state, 'ben', 90)
    expect(privateView(state, 'ben', false).guess).toBe(90)
    expect(privateView(state, 'ana', false).guess).toBeUndefined()
  })
})

describe('isCurrent', () => {
  it('ignores a private view left from an earlier question or not yet loaded', () => {
    const first = pick(openQuestion(0), 'ana', 1)
    const mine = privateView(first, 'ana', false)
    expect(isCurrent(mine, publicView(first))).toBe(true)
    expect(isCurrent(mine, publicView(openQuestion(1)))).toBe(false)
    expect(isCurrent(mine, publicView(next(first)))).toBe(false)
    expect(isCurrent(null, publicView(first))).toBe(false)
    expect(isCurrent(undefined, publicView(first))).toBe(false)
  })
})
