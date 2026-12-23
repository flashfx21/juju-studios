// ABOUTME: What a Pop Quiz quiz is, and the check every quiz passes before it is saved or played: the right shape,
// ABOUTME: four different options, an answer in range, at least one tiebreaker. Problems come back in plain English.
import { MAX_WHOLE_NUMBER } from '../../engine/numberText'

export type QuestionTime = 'normal' | 'long'

export interface Question {
  id: string
  prompt: string
  /** Exactly four, already in the order they are shown. */
  options: string[]
  /** Which option is right: 0 to 3. */
  answerIndex: number
  /** The line shown after the answer. */
  reveal: string
  /** A long question (some arithmetic, say) gets a longer clock. */
  time: QuestionTime
  /** For the host's phone only, such as how to say a name. */
  hostNote?: string
  /** Where the fact came from, for checking. Never shown to players. */
  source: string
}

export interface Tiebreaker {
  id: string
  prompt: string
  /** A whole number. */
  answer: number
  /** What the number counts, such as "pounds". Empty for a year. */
  unit: string
  /** A line shown with the answer. May be empty. */
  fact: string
  hostNote?: string
  source: string
}

export interface Quiz {
  id: string
  title: string
  /** Asked in this order. */
  questions: Question[]
  /** Used in this order, only when first place is tied. */
  tiebreakers: Tiebreaker[]
}

export const OPTIONS_PER_QUESTION = 4
export const MAX_QUESTIONS = 30
/** Letters beside the options, so an option is never told apart by position or color alone. */
export const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const

const QUIZ_ID = /^[a-z0-9-]{1,40}$/
/** The longest text each screen is laid out for. */
const MAX_LENGTH = { title: 60, prompt: 240, option: 60, reveal: 240, hostNote: 240, unit: 20, source: 240, id: 40 }

const QUIZ_FIELDS = ['id', 'title', 'questions', 'tiebreakers']
const QUESTION_FIELDS = ['id', 'prompt', 'options', 'answerIndex', 'reveal', 'time', 'hostNote', 'source']
const TIEBREAKER_FIELDS = ['id', 'prompt', 'answer', 'unit', 'fact', 'hostNote', 'source']

export type QuizCheck = { ok: true; quiz: Quiz; warnings: string[] } | { ok: false; errors: string[] }

type Fields = Record<string, unknown>

function isFields(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The quizzes in a pasted file: a list under "quizzes", or one quiz on its own. */
export function quizzesIn(value: unknown): unknown[] {
  if (isFields(value) && Array.isArray(value.quizzes)) return value.quizzes
  return [value]
}

/** An option as it sorts: a leading "The", "A" or "An" doesn't count, and neither does case. */
function sortKey(option: string): string {
  return option
    .trim()
    .replace(/^(the|an|a)\s+/i, '')
    .toLowerCase()
}

const BIG_NUMBER_WORDS: Record<string, number> = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 }

/** The number an option shows, when it is only a number (with any $, %, commas, or a word like "million"); null otherwise. */
function optionNumber(option: string): number | null {
  const match = /^(-?\d+(?:\.\d+)?)(thousand|million|billion|trillion)?$/.exec(option.toLowerCase().replace(/[$%,\s]/g, ''))
  return match ? Number(match[1]) * (BIG_NUMBER_WORDS[match[2]] ?? 1) : null
}

/** Are the options in number order (when all are numbers) or alphabetical order? */
export function inOrder(options: readonly string[]): boolean {
  const numbers = options.map(optionNumber)
  if (numbers.every((n) => n !== null)) return numbers.every((n, i) => i === 0 || numbers[i - 1]! < n!)
  return options.every((option, i) => i === 0 || sortKey(options[i - 1]).localeCompare(sortKey(option), 'en') < 0)
}

/** Collects problems with one part of a quiz, each named by where it is ("Question 3"). */
function checker(where: string, value: Fields, known: readonly string[], errors: string[]) {
  for (const field of Object.keys(value)) {
    if (!known.includes(field)) errors.push(`${where} has a field this game doesn't know: "${field}".`)
  }
  return {
    /** Text that must be there (unless `optional` or `mayBeEmpty`) and no longer than its screen allows. */
    text(field: string, max: number, { optional = false, mayBeEmpty = false } = {}): void {
      const text = value[field]
      if (text === undefined && optional) return
      if (typeof text !== 'string') errors.push(`${where} needs "${field}" as text.`)
      else if (!mayBeEmpty && text.trim() === '') errors.push(`${where} has an empty "${field}".`)
      else if (text.length > max) errors.push(`${where}: "${field}" is longer than ${max} characters.`)
    },
  }
}

function checkQuestion(value: unknown, where: string, errors: string[], warnings: string[]): void {
  if (!isFields(value)) {
    errors.push(`${where} isn't a question.`)
    return
  }
  const check = checker(where, value, QUESTION_FIELDS, errors)
  check.text('id', MAX_LENGTH.id)
  check.text('prompt', MAX_LENGTH.prompt)
  check.text('reveal', MAX_LENGTH.reveal)
  check.text('source', MAX_LENGTH.source)
  check.text('hostNote', MAX_LENGTH.hostNote, { optional: true })
  if (value.time !== 'normal' && value.time !== 'long') errors.push(`${where} needs "time" as "normal" or "long".`)

  const { options, answerIndex } = value
  if (!Array.isArray(options) || options.length !== OPTIONS_PER_QUESTION || !options.every((option) => typeof option === 'string')) {
    errors.push(`${where} needs exactly ${OPTIONS_PER_QUESTION} options.`)
  } else {
    const texts = options as string[]
    if (texts.some((option) => option.trim() === '')) errors.push(`${where} has an empty option.`)
    if (texts.some((option) => option.length > MAX_LENGTH.option)) errors.push(`${where} has an option longer than ${MAX_LENGTH.option} characters.`)
    if (new Set(texts.map((option) => option.trim().toLowerCase())).size !== texts.length) errors.push(`${where} has the same option twice.`)
    else if (!inOrder(texts)) warnings.push(`${where}: the options aren't in alphabetical or number order.`)
  }
  if (typeof answerIndex !== 'number' || !Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= OPTIONS_PER_QUESTION) {
    errors.push(`${where} needs "answerIndex" from 0 to ${OPTIONS_PER_QUESTION - 1}.`)
  }
}

function checkTiebreaker(value: unknown, where: string, errors: string[]): void {
  if (!isFields(value)) {
    errors.push(`${where} isn't a tiebreaker.`)
    return
  }
  const check = checker(where, value, TIEBREAKER_FIELDS, errors)
  check.text('id', MAX_LENGTH.id)
  check.text('prompt', MAX_LENGTH.prompt)
  check.text('source', MAX_LENGTH.source)
  check.text('unit', MAX_LENGTH.unit, { mayBeEmpty: true })
  check.text('fact', MAX_LENGTH.reveal, { mayBeEmpty: true })
  check.text('hostNote', MAX_LENGTH.hostNote, { optional: true })
  const { answer } = value
  if (typeof answer !== 'number' || !Number.isInteger(answer) || answer < 0 || answer > MAX_WHOLE_NUMBER) {
    errors.push(`${where} needs "answer" as a whole number from 0 to ${MAX_WHOLE_NUMBER.toLocaleString('en-US')}.`)
  }
}

/** Checks anything read from a paste or the database. A quiz that passes is safe to play as it is. */
export function checkQuiz(value: unknown): QuizCheck {
  const errors: string[] = []
  const warnings: string[] = []
  if (!isFields(value))
    return { ok: false, errors: ["This isn't a quiz: it should start with { and have an id, a title, questions and tiebreakers."] }

  const check = checker('The quiz', value, QUIZ_FIELDS, errors)
  check.text('title', MAX_LENGTH.title)
  if (typeof value.id !== 'string' || !QUIZ_ID.test(value.id)) {
    errors.push('The quiz needs an "id" of 1 to 40 lowercase letters, numbers and hyphens, such as "holiday-2026".')
  }

  const { questions, tiebreakers } = value
  if (!Array.isArray(questions) || questions.length < 1 || questions.length > MAX_QUESTIONS) {
    errors.push(`The quiz needs 1 to ${MAX_QUESTIONS} questions.`)
  } else questions.forEach((question, i) => checkQuestion(question, `Question ${i + 1}`, errors, warnings))
  if (!Array.isArray(tiebreakers) || tiebreakers.length < 1) errors.push('The quiz needs at least 1 tiebreaker.')
  else tiebreakers.forEach((tiebreaker, i) => checkTiebreaker(tiebreaker, `Tiebreaker ${i + 1}`, errors))

  const ids = [...(Array.isArray(questions) ? questions : []), ...(Array.isArray(tiebreakers) ? tiebreakers : [])]
    .map((part) => (isFields(part) ? part.id : undefined))
    .filter((id): id is string => typeof id === 'string')
  const repeated = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))]
  for (const id of repeated) errors.push(`The id "${id}" is used more than once.`)

  if (errors.length > 0) return { ok: false, errors }
  return { ok: true, quiz: value as unknown as Quiz, warnings }
}
