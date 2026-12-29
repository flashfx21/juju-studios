// ABOUTME: Chainword on a player's phone: chain progress, the guess grid filled from an on-screen keyboard, and results.
// ABOUTME: Tap the chain to switch to any word still open, or to look back at a finished one (and, in a room, everyone's guesses on it).
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import type { PlayerId } from '../types'
import {
  checkGuess,
  firstOpenWord,
  GUESSES_PER_WORD,
  isWordDone,
  markGuess,
  MISSED_WORD_COST,
  totalGuesses,
  totalTime,
  type ChainwordState,
  type GuessProblem,
  type Mark,
  type PlayerRun,
  type WordAttempt,
} from './rules'
import { LetterKeyboard } from '../../ui/LetterKeyboard'
import { RoundSummary } from '../room/RoundSummary'
import '../../ui/PhoneForm.css'
import './PhoneScreen.css'
import { manifest } from './manifest'

/** Another player in the same chain, as far as they've shared. */
export interface OtherPlayer {
  id: PlayerId
  name: string
  /** Their color and symbol, shown before the name. */
  badge?: ReactNode
  /** Their finished words by place in the chain (null for one not finished yet); guesses are missing for bots. */
  words: ({ solved: boolean; guesses?: string[] } | null)[]
}

interface PhoneScreenProps {
  state: ChainwordState
  player: PlayerId
  /** A guess for the chain word at this index. */
  onGuess: (word: string, wordIndex: number) => void
  /** Extra controls for the top bar, such as the playtest's chain code and End game. */
  topAction?: ReactNode
  /** A line under the top bar, such as a room's clock and who has finished. */
  infoLine?: ReactNode
  /** In a room: the other players, whose guesses show under a word once you've finished it. */
  others?: OtherPlayer[]
  /** Shown under the final total, such as the playtest's New chain button. */
  summaryAction?: ReactNode
}

const MARK_WORDS: Record<Mark, string> = {
  green: 'right spot',
  yellow: 'wrong spot',
  gray: 'not in the word',
}

const MARK_RANK: Record<Mark, number> = { gray: 1, yellow: 2, green: 3 }

function describeProblem(problem: GuessProblem, wordLength: number): string {
  switch (problem.kind) {
    case 'wrong-length':
      return `Guesses are ${wordLength} letters.`
    case 'not-a-word':
      return "That's not in the word list."
    case 'keep-green':
      return `Keep ${problem.letter.toUpperCase()} in spot ${problem.position + 1}.`
    case 'use-letter':
      return problem.count > 1
        ? `Use ${problem.letter.toUpperCase()} ${problem.count} times.`
        : `Your guess needs the ${problem.letter.toUpperCase()}.`
    case 'not-playing':
      return "You've finished this chain."
  }
}

function formatTime(ms: number): string {
  const seconds = Math.round(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

function guessCount(n: number): string {
  return `${n} ${n === 1 ? 'guess' : 'guesses'}`
}

/** The best mark each letter has earned in this word, for coloring the keyboard. */
function letterMarks(attempt: WordAttempt): Map<string, Mark> {
  const marks = new Map<string, Mark>()
  attempt.guesses.forEach((guess, g) => {
    ;[...guess].forEach((letter, i) => {
      const mark = attempt.marks[g][i]
      const known = marks.get(letter)
      if (!known || MARK_RANK[mark] > MARK_RANK[known]) marks.set(letter, mark)
    })
  })
  return marks
}

function Tile({ letter, mark }: { letter: string; mark?: Mark }) {
  return (
    <span className="cw-tile" data-mark={mark} data-filled={letter ? 'true' : undefined}>
      {letter.toUpperCase()}
    </span>
  )
}

function GuessRow({ guess, marks }: { guess: string; marks: Mark[] }) {
  const spoken = [...guess].map((letter, i) => `${letter.toUpperCase()} ${MARK_WORDS[marks[i]]}`).join(', ')
  return (
    <li className="cw-row" aria-label={spoken}>
      {[...guess].map((letter, i) => (
        <Tile key={i} letter={letter} mark={marks[i]} />
      ))}
    </li>
  )
}

interface GridProps {
  attempt: WordAttempt
  /** Letters typed so far, or null when the word is finished and nothing more can be typed. */
  typing: string | null
  wordLength: number
}

function Grid({ attempt, typing, wordLength }: GridProps) {
  const rowsLeft = GUESSES_PER_WORD - attempt.guesses.length
  const emptyRows = typing === null ? rowsLeft : rowsLeft - 1
  return (
    <ol
      className="cw-grid"
      aria-label="Your guesses"
      data-testid="cw-grid"
      style={{ '--cw-letters': wordLength } as CSSProperties}
    >
      {attempt.guesses.map((guess, i) => (
        <GuessRow key={i} guess={guess} marks={attempt.marks[i]} />
      ))}
      {typing !== null && rowsLeft > 0 && (
        <li
          className="cw-row"
          aria-label={typing ? `Typing ${[...typing].join(' ').toUpperCase()}` : 'Type your guess'}
          data-testid="cw-typing-row"
        >
          {Array.from({ length: wordLength }, (_, i) => (
            <Tile key={i} letter={typing[i] ?? ''} />
          ))}
        </li>
      )}
      {Array.from({ length: Math.max(emptyRows, 0) }, (_, row) => (
        <li key={`empty-${row}`} className="cw-row" aria-hidden="true">
          {Array.from({ length: wordLength }, (_, i) => (
            <Tile key={i} letter="" />
          ))}
        </li>
      ))}
    </ol>
  )
}

interface ChainStep {
  status: 'solved' | 'missed' | 'current' | 'todo'
  /** What the word adds to the total: guesses so far, or 7 for a miss. Null before the first guess. */
  count: number | null
  spoken: string
}

/** Where each chain word stands. Once the run is over, every word is settled (ended early counts as missed). */
function chainSteps(state: ChainwordState, run: PlayerRun, shown: number): ChainStep[] {
  const over = run.finishedAt !== null
  return state.chain.map((_, i) => {
    const attempt = run.attempts[i]
    const word = `Word ${i + 1}`
    if (attempt && (isWordDone(attempt) || over)) {
      return attempt.solved
        ? { status: 'solved', count: attempt.guesses.length, spoken: `${word}, solved in ${guessCount(attempt.guesses.length)}` }
        : { status: 'missed', count: MISSED_WORD_COST, spoken: `${word}, missed, counts ${MISSED_WORD_COST}` }
    }
    const made = attempt.guesses.length
    return {
      status: i === shown ? 'current' : 'todo',
      count: made || null,
      spoken: made ? `${word}, ${guessCount(made)} so far` : `${word}, not started`,
    }
  })
}

interface ChainProgressProps {
  state: ChainwordState
  run: PlayerRun
  shown: number
  /** Opens a word: one still open to guess at it, a finished one to look back at it. */
  onPick: (index: number) => void
}

/** One numbered segment per chain word, and the running total. A segment opens its word: an open word to play, a finished one to look back at. */
function ChainProgress({ state, run, shown, onPick }: ChainProgressProps) {
  const finishedAll = shown >= state.chain.length
  const total = totalGuesses(run)
  return (
    <div className="cw-chain">
      <p className="cw-chain__label" data-testid="cw-progress">
        {finishedAll ? 'Chain done' : `Word ${shown + 1} of ${state.chain.length}`}
      </p>
      <ol className="cw-chain__bar" aria-label="Guesses per word" data-testid="cw-chain-bar">
        {chainSteps(state, run, shown).map((step, i) => {
          const done = step.status === 'solved' || step.status === 'missed'
          return (
            <li key={i} className="cw-chain__item">
              <button
                type="button"
                className="cw-chain__step"
                data-status={step.status}
                data-shown={i === shown ? 'true' : undefined}
                aria-label={`${step.spoken}. ${done ? 'Show the guesses' : i === shown ? 'You are on this word' : 'Go to this word'}`}
                aria-current={i === shown ? 'step' : undefined}
                data-testid={`cw-step-${i + 1}`}
                onClick={() => onPick(i)}
              >
                <span aria-hidden="true">{step.count ?? ''}</span>
              </button>
            </li>
          )
        })}
      </ol>
      <p className="cw-chain__total" data-testid="cw-running-total" aria-label={`${guessCount(total)} in total`}>
        Total {total}
      </p>
    </div>
  )
}

function WordResults({ state, attempts }: { state: ChainwordState; attempts: WordAttempt[] }) {
  return (
    <ol className="cw-results" aria-label="Your words" data-testid="cw-results">
      {attempts.map((attempt, i) => (
        <li key={i} className="cw-results__item" data-solved={attempt.solved}>
          <span>Word {i + 1}</span>
          <span className="cw-results__word">{state.chain[i].toUpperCase()}</span>
          <span>
            {attempt.solved
              ? guessCount(attempt.guesses.length)
              : `${attempt.guesses.length === 0 ? 'Not played' : 'Missed'}, counts ${MISSED_WORD_COST}`}
          </span>
        </li>
      ))}
    </ol>
  )
}

/** How a player did on one word, in a few words. */
function wordOutcome(word: OtherPlayer['words'][number] | undefined): string {
  // No entry or an empty one: they haven't finished this word.
  if (!word) return 'Still playing'
  if (!word.solved) return 'Missed'
  return word.guesses ? `Solved in ${word.guesses.length}` : 'Solved'
}

/** Everyone else's guesses on one word, as small boards. Players still on that word show as still playing. */
function OthersOnWord({ index, answer, others }: { index: number; answer: string; others: OtherPlayer[] }) {
  return (
    <section className="cw-others" aria-label={`Everyone's guesses on word ${index + 1}`} data-testid="cw-others">
      <ul className="cw-others__list">
        {others.map((other) => {
          const word = other.words[index]
          return (
            <li key={other.id} className="cw-others__player" data-testid={`cw-other-${other.id}`}>
              <p className="cw-others__name">
                {other.badge}
                <span>{other.name}</span>
              </p>
              <p className="cw-others__outcome">{wordOutcome(word)}</p>
              {word?.guesses && word.guesses.length > 0 && (
                <ol
                  className="cw-others__board"
                  aria-label={`${other.name}'s guesses`}
                  style={{ '--cw-letters': answer.length } as CSSProperties}
                >
                  {word.guesses.map((guess, g) => (
                    <GuessRow key={g} guess={guess} marks={markGuess(guess, answer)} />
                  ))}
                </ol>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** The game's name as the screen heading; arcade shows it as its neon logo. */
export function ChainwordTitle() {
  return (
    <div className="phone-top">
      <span className="phone-top__logo" aria-hidden="true">
        {manifest.title}
      </span>
      <h1 className="phone-top__title">{manifest.title}</h1>
    </div>
  )
}

export function PhoneScreen({ state, player, onGuess, topAction, infoLine, others, summaryAction }: PhoneScreenProps) {
  const [typing, setTyping] = useState('')
  const [message, setMessage] = useState('')
  /** The word whose result is on screen after its last guess, or one picked from the chain, until the player moves on. */
  const [reviewIndex, setReviewIndex] = useState<number | null>(null)
  /** True when the word on screen was picked from the chain rather than just finished. */
  const [lookedBack, setLookedBack] = useState(false)
  /** The open word the player chose to work on; without one (or once it's done) play is on the first open word. */
  const [pickedIndex, setPickedIndex] = useState<number | null>(null)

  const run = state.runs[player]
  const finished = run.finishedAt !== null
  const reviewed = reviewIndex !== null ? run.attempts[reviewIndex] : undefined
  // Once the chain is over, every word can be looked at, including ones the clock or End game cut short.
  const reviewing = reviewIndex !== null && reviewed !== undefined && (isWordDone(reviewed) || finished)
  const pickedOpen = pickedIndex !== null && run.attempts[pickedIndex] !== undefined && !isWordDone(run.attempts[pickedIndex])
  const currentIndex = pickedOpen ? pickedIndex : firstOpenWord(run)
  const shownIndex = reviewing ? reviewIndex : finished ? state.chain.length : currentIndex
  const shown = run.attempts[shownIndex]
  /** The open word after this one, going round the chain; the word to play once this one is finished. */
  const nextOpenAfter = (index: number) => {
    const later = run.attempts.findIndex((attempt, i) => i > index && !isWordDone(attempt))
    return later === -1 ? firstOpenWord(run) : later
  }
  // Straight after a word, the button goes on to the next open one; looking back at a finished word, it goes back.
  const moveOnText = finished
    ? !lookedBack
      ? 'See your total'
      : 'Back to your total'
    : !lookedBack
      ? 'Next word'
      : `Back to word ${currentIndex + 1}`
  const time = totalTime(state, run)

  function addLetter(letter: string) {
    setMessage('')
    setTyping((typed) => (typed.length < state.wordLength ? typed + letter : typed))
  }

  function deleteLetter() {
    setMessage('')
    setTyping((typed) => typed.slice(0, -1))
  }

  function submit() {
    const problem = checkGuess(state, player, typing, currentIndex)
    if (problem) {
      setMessage(describeProblem(problem, state.wordLength))
      return
    }
    setReviewIndex(currentIndex)
    setLookedBack(false)
    onGuess(typing, currentIndex)
    setTyping('')
    setMessage('')
  }

  function moveOn() {
    if (!finished && !lookedBack && reviewIndex !== null) setPickedIndex(nextOpenAfter(reviewIndex))
    setReviewIndex(null)
    setLookedBack(false)
  }

  function lookBack(index: number) {
    setMessage('')
    setReviewIndex(index)
    setLookedBack(true)
  }

  /** A tap on the chain: an open word becomes the one being played (what was typed is cleared); a finished one is looked back at. */
  function pickWord(index: number) {
    if (finished || isWordDone(run.attempts[index])) {
      lookBack(index)
      return
    }
    setMessage('')
    if (index !== currentIndex) setTyping('')
    setPickedIndex(index)
    setReviewIndex(null)
    setLookedBack(false)
  }

  // A physical keyboard types too (laptops, tablets with keyboards).
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      const target = event.target as HTMLElement
      const onButton = target instanceof HTMLButtonElement
      if (target instanceof HTMLInputElement) return
      if (reviewing) {
        if (event.key === 'Enter' && !onButton) {
          event.preventDefault()
          moveOn()
        }
        return
      }
      if (finished) return
      if (event.key === 'Enter' && !onButton) {
        event.preventDefault()
        submit()
      } else if (event.key === 'Backspace') {
        event.preventDefault()
        deleteLetter()
      } else if (/^[a-z]$/i.test(event.key)) {
        addLetter(event.key.toLowerCase())
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="cw-phone">
      <header className="cw-top">
        <div className="cw-top__row">
          <ChainwordTitle />
          {topAction && <div className="cw-top__action">{topAction}</div>}
        </div>
        {infoLine}
        <ChainProgress state={state} run={run} shown={shownIndex} onPick={pickWord} />
      </header>

      {finished && !reviewing ? (
        <section className="cw-summary" aria-label="Your result" data-testid="cw-summary">
          <p className="cw-summary__big">{guessCount(totalGuesses(run))}</p>
          {time !== null && <p className="cw-summary__time">Time {formatTime(time)}</p>}
          {others && (
            <div className="cw-everyone" role="group" aria-labelledby="cw-everyone-heading">
              <p className="cw-everyone__heading" id="cw-everyone-heading">
                See everyone's guesses
              </p>
              <div className="cw-everyone__words">
                {state.chain.map((_, index) => (
                  <button
                    key={index}
                    type="button"
                    className="phone-button phone-button--secondary cw-everyone__word"
                    data-testid={`cw-everyone-${index}`}
                    onClick={() => lookBack(index)}
                  >
                    Word {index + 1}
                  </button>
                ))}
              </div>
            </div>
          )}
          <WordResults state={state} attempts={run.attempts} />
          {summaryAction && <div className="cw-summary__action">{summaryAction}</div>}
        </section>
      ) : (
        <>
          <div className="cw-board">
            <Grid attempt={shown} typing={reviewing ? null : typing} wordLength={state.wordLength} />
          </div>
          <p className="cw-message" role="status" data-testid="cw-message">
            {message}
          </p>
          {reviewing ? (
            <section className="cw-review" aria-label="How that word went" data-testid="cw-review">
              <div className="cw-review__scroll">
                <RoundSummary
                  testId="cw-result"
                  answer={{ label: 'The word', value: state.chain[shownIndex].toUpperCase() }}
                  mine={{
                    label: 'Your guesses',
                    value: shown.solved ? guessCount(shown.guesses.length) : shown.guesses.length === GUESSES_PER_WORD ? 'Missed' : 'Not finished',
                  }}
                  earned={String(shown.solved ? shown.guesses.length : MISSED_WORD_COST)}
                  earnedLabel="Guesses this word"
                  detail={shown.solved ? 'Solved' : `A missed word counts ${MISSED_WORD_COST}`}
                  total={`Total ${guessCount(totalGuesses(run))}`}
                />
                {others && others.length > 0 && <OthersOnWord index={shownIndex} answer={state.chain[shownIndex]} others={others} />}
              </div>
              <button type="button" className="phone-button" data-testid="cw-next" autoFocus onClick={moveOn}>
                {moveOnText}
              </button>
            </section>
          ) : (
            <LetterKeyboard
              testIdPrefix="cw"
              markOf={(letter) => letterMarks(shown).get(letter)}
              labelOf={(letter) => {
                const mark = letterMarks(shown).get(letter)
                return mark ? `${letter.toUpperCase()}, ${MARK_WORDS[mark]}` : letter.toUpperCase()
              }}
              onLetter={addLetter}
              onDelete={deleteLetter}
              onEnter={submit}
            />
          )}
        </>
      )}
    </div>
  )
}
