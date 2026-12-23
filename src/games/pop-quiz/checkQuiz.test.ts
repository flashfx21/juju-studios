// ABOUTME: Tests for the quiz check: a good quiz passes untouched, and each kind of mistake is named in plain English.
// ABOUTME: Uses the made-up sample quiz; real quizzes never appear in tests.
import { describe, expect, it } from 'vitest'
import sample from '../../../packs/pop-quiz/sample.json'
import { checkQuiz, inOrder, quizzesIn, type Quiz } from './checkQuiz'

/** A fresh copy of the sample quiz with one change made to it. */
function changed(change: (quiz: Quiz) => void): unknown {
  const quiz = structuredClone(sample) as Quiz
  change(quiz)
  return quiz
}

function errorsFor(value: unknown): string[] {
  const check = checkQuiz(value)
  return check.ok ? [] : check.errors
}

describe('checkQuiz', () => {
  it('passes the sample quiz and hands it back with its questions and options in the same order', () => {
    const check = checkQuiz(structuredClone(sample))
    expect(check.ok).toBe(true)
    if (!check.ok) return
    expect(check.warnings).toEqual([])
    expect(check.quiz.questions.map((q) => q.id)).toEqual(sample.questions.map((q) => q.id))
    expect(check.quiz.questions.map((q) => q.options)).toEqual(sample.questions.map((q) => q.options))
  })

  it('refuses things that are not a quiz', () => {
    for (const value of [null, 'quiz', 12, [sample]]) expect(checkQuiz(value).ok).toBe(false)
  })

  it('needs an id of lowercase letters, numbers and hyphens', () => {
    expect(errorsFor(changed((q) => (q.id = 'Holiday 2026')))[0]).toMatch(/needs an "id"/)
    expect(checkQuiz(changed((q) => (q.id = 'holiday-2026'))).ok).toBe(true)
  })

  it('needs 1 to 30 questions and at least 1 tiebreaker', () => {
    expect(errorsFor(changed((q) => (q.questions = [])))).toContain('The quiz needs 1 to 30 questions.')
    expect(errorsFor(changed((q) => (q.questions = Array.from({ length: 31 }, (_, i) => ({ ...q.questions[0], id: `x${i}` })))))).toContain(
      'The quiz needs 1 to 30 questions.',
    )
    expect(errorsFor(changed((q) => (q.tiebreakers = [])))).toContain('The quiz needs at least 1 tiebreaker.')
  })

  it('needs exactly 4 different options and an answer among them', () => {
    expect(errorsFor(changed((q) => q.questions[2].options.pop()))).toContain('Question 3 needs exactly 4 options.')
    expect(errorsFor(changed((q) => q.questions[2].options.push('9')))).toContain('Question 3 needs exactly 4 options.')
    expect(errorsFor(changed((q) => (q.questions[1].options[1] = 'arctic ')))).toContain('Question 2 has the same option twice.')
    expect(errorsFor(changed((q) => (q.questions[0].answerIndex = 4)))).toContain('Question 1 needs "answerIndex" from 0 to 3.')
    expect(errorsFor(changed((q) => (q.questions[0].answerIndex = 1.5)))).toContain('Question 1 needs "answerIndex" from 0 to 3.')
  })

  it('needs the text players and the host read, and lets a host note be left out', () => {
    expect(errorsFor(changed((q) => (q.questions[0].prompt = ' ')))).toContain('Question 1 has an empty "prompt".')
    expect(errorsFor(changed((q) => (q.questions[0].reveal = '')))).toContain('Question 1 has an empty "reveal".')
    expect(errorsFor(changed((q) => (q.questions[0].time = 'slow' as 'long')))).toContain('Question 1 needs "time" as "normal" or "long".')
    expect(errorsFor(changed((q) => (q.title = '')))).toContain('The quiz has an empty "title".')
    expect(checkQuiz(changed((q) => delete q.questions[3].hostNote)).ok).toBe(true)
    expect(checkQuiz(changed((q) => (q.tiebreakers[0].fact = ''))).ok).toBe(true)
  })

  it('needs tiebreaker answers as whole numbers from 0 to 999,999,999', () => {
    for (const answer of [-1, 2.5, 1_000_000_000]) {
      expect(errorsFor(changed((q) => (q.tiebreakers[1].answer = answer)))).toContain(
        'Tiebreaker 2 needs "answer" as a whole number from 0 to 999,999,999.',
      )
    }
    expect(checkQuiz(changed((q) => (q.tiebreakers[1].answer = 0))).ok).toBe(true)
  })

  it('refuses a repeated id and a field it does not know', () => {
    expect(errorsFor(changed((q) => (q.questions[1].id = 'q01')))).toContain('The id "q01" is used more than once.')
    expect(errorsFor(changed((q) => (q.tiebreakers[0].id = 'q01')))).toContain('The id "q01" is used more than once.')
    expect(errorsFor(changed((q) => Object.assign(q.questions[0], { anwserIndex: 2 })))).toContain(
      'Question 1 has a field this game doesn\'t know: "anwserIndex".',
    )
  })

  it('warns, without refusing, when options are out of alphabetical or number order', () => {
    const check = checkQuiz(changed((q) => (q.questions[0].options = ['8', '4', '5', '6'])))
    expect(check.ok).toBe(true)
    expect(check.ok && check.warnings).toEqual(["Question 1: the options aren't in alphabetical or number order."])
  })
})

describe('inOrder', () => {
  it('reads numbers as numbers, with commas, dollars and percents', () => {
    expect(inOrder(['6', '8', '10', '12'])).toBe(true)
    expect(inOrder(['$900', '$1,000', '$1,100', '$12,000'])).toBe(true)
    expect(inOrder(['10', '6', '8', '12'])).toBe(false)
    expect(inOrder(['$90', '$9,000', '$900,000', '$9 million'])).toBe(true)
    expect(inOrder(['2 million', '900,000', '3 billion', '4 trillion'])).toBe(false)
  })

  it('sorts words without minding case or a leading The, A or An', () => {
    expect(inOrder(['The FBI', 'FedEx', 'NASA', 'NORAD'])).toBe(true)
    expect(inOrder(['An apple', 'a Banana', 'cherry', 'The date'])).toBe(true)
    expect(inOrder(['Pear', 'Apple', 'Banana', 'Orange'])).toBe(false)
  })
})

describe('quizzesIn', () => {
  it('finds every quiz in a file that wraps them, and takes a lone quiz as it is', () => {
    expect(quizzesIn({ quizzes: [sample, sample] })).toHaveLength(2)
    expect(quizzesIn(sample)).toEqual([sample])
  })
})
