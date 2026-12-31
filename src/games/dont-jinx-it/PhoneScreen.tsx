// ABOUTME: Don't Jinx It on a player's phone (individual mode), laid out from docs/handoffs/design_handoff_dont_jinx_it:
// ABOUTME: writing clues, the guesser's wait, the pile, survivors and the guess, the verdict, the turn recap, final standings.
import { useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { Field } from '../../ui/TextField'
import { PhoneClock } from '../room/PhoneClock'
import { RoundSummary } from '../room/RoundSummary'
import type { FinishingOrder, PlayerId } from '../types'
import { clock, jinxedBy, nameList, ordinal, pointsText, standingOf } from './format'
import { Chip, WordTiles, type Seat } from './Pieces'
import {
  clueProblems,
  GUESSER_POINTS,
  pointsFromClues,
  SURVIVING_CLUE_POINTS,
  type ClueProblem,
  type GuessResult,
  type PileClue,
  type PlayerView,
} from './rules'
import { LAST_PILE_STEP, usePileStep } from './usePileStep'
import '../../ui/PhoneForm.css'
import './PhoneScreen.css'
import { manifest } from './manifest'

interface PhoneScreenProps {
  view: PlayerView
  player: PlayerId
  seats: Record<PlayerId, Seat>
  /** Seconds left on the engine's timer for this phase, or null when nothing is timed. */
  secondsLeft: number | null
  /** True if the word is in the dictionary. Null until the dictionary loads; clues are then taken as written. */
  isKnownWord: ((word: string) => boolean) | null
  /** Final standings, once the game is over. */
  standings: FinishingOrder | null
  onClues: (words: string[]) => void
  /** Takes sent clues back while others are still writing, so they can change. */
  onRewrite: () => void
  onSkip: () => void
  onGuess: (word: string) => void
  onPass: () => void
  /** Shown under the final standings, such as the playtest's Play again button. */
  summaryAction?: ReactNode
  /** Shown under your result at the reveal, such as the room host's Next turn. */
  revealAction?: ReactNode
}

const PROBLEM_TEXT: Record<ClueProblem, string> = {
  empty: 'Write one word',
  'not-letters': 'Letters only',
  'mystery-word': "That's the mystery word",
  'part-of-word': "That's part of the mystery word",
  'clues-match': 'Your two clues match',
}

/** Tile sizes for the word: the full size on the writing screen, smaller where it shares a row. */
const TILES = { medium: { tile: 36, room: 250 }, small: { tile: 24, room: 190 } }

function namesOf(seats: Record<PlayerId, Seat>): Record<PlayerId, string> {
  return Object.fromEntries(Object.entries(seats).map(([id, seat]) => [id, seat.name]))
}

export function DontJinxItTitle() {
  return (
    <div className="phone-top">
      <span className="phone-top__logo" aria-hidden="true">
        {manifest.title}
      </span>
      <h1 className="phone-top__title">{manifest.title}</h1>
    </div>
  )
}

function Timer({ label, secondsLeft }: { label: string; secondsLeft: number | null }) {
  if (secondsLeft === null) return null
  return (
    <div className="dji-timer">
      <span className="dji-label">{label}</span>
      <PhoneClock secondsLeft={secondsLeft} testId="dji-timer" text={clock(secondsLeft)} />
    </div>
  )
}

function Loader() {
  return (
    <span className="dji-loader" aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  )
}

function inCount(view: PlayerView): string {
  return `${view.progress.filter((writer) => writer.submitted).length} of ${view.progress.length} in`
}

// ---------- P3: write clues ----------

interface WriteProps {
  view: PlayerView
  word: string
  secondsLeft: number | null
  isKnownWord: PhoneScreenProps['isKnownWord']
  onClues: (words: string[]) => void
  onSkip: () => void
}

function Write({ view, word, secondsLeft, isKnownWord, onClues, onSkip }: WriteProps) {
  const count = view.cluesNeeded
  const [values, setValues] = useState<string[]>(() => Array(count).fill(''))
  const [problems, setProblems] = useState<(ClueProblem | null)[]>(() => Array(count).fill(null))
  const [kept, setKept] = useState<string[]>([])
  const [unknown, setUnknown] = useState<string | null>(null)
  const inputs = useRef<(HTMLInputElement | null)[]>([])

  function send(keptWords: string[]) {
    const found = clueProblems(values, word)
    setProblems(found)
    const firstBad = found.findIndex((problem) => problem !== null)
    if (firstBad >= 0) {
      inputs.current[firstBad]?.focus()
      return
    }
    const words = values.map((value) => value.trim().toLowerCase())
    const strange = isKnownWord ? words.find((w) => !isKnownWord(w) && !keptWords.includes(w)) : undefined
    if (strange) {
      setUnknown(strange)
      return
    }
    onClues(words)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    send(kept)
  }

  const skipLabel = { open: 'Skip word', used: 'Skip word · used', closed: 'Skip word · expired' }[view.skip]

  return (
    <form className="dji-write" noValidate onSubmit={submit}>
      <div className="dji-word-row">
        <div>
          <span className="dji-label">The word</span>
          <WordTiles word={word} {...TILES.medium} />
        </div>
        <Timer label="Time" secondsLeft={secondsLeft} />
      </div>
      <div className="cue-card">
        <h2 className="cue-card__label">{count === 1 ? 'Write a clue' : `Write ${count} clues`}</h2>
        <p className="cue-card__text">One word{count > 1 ? ' each' : ''}. Any word written twice gets jinxed.</p>
        {values.map((value, i) => {
          const id = `dji-clue-${i + 1}`
          const problem = problems[i]
          return (
            <Field key={id} id={id} label={count === 1 ? 'Your clue' : `Clue ${i + 1}`} error="">
              <div className="field__box">
                <input
                  id={id}
                  ref={(element) => {
                    inputs.current[i] = element
                  }}
                  className="field__input dji-input"
                  type="text"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={value}
                  aria-invalid={problem ? true : undefined}
                  aria-describedby={problem ? `${id}-error` : undefined}
                  data-testid={id}
                  onChange={(event) => {
                    setValues(values.map((v, j) => (j === i ? event.target.value : v)))
                    setProblems(problems.map((p, j) => (j === i ? null : p)))
                    setUnknown(null)
                  }}
                />
              </div>
              {problem && (
                <p className="dji-error" id={`${id}-error`} role="alert" data-testid={`${id}-error`}>
                  <span aria-hidden="true">✕ </span>
                  {PROBLEM_TEXT[problem]}
                </p>
              )}
            </Field>
          )
        })}
      </div>
      {unknown && (
        <div className="dji-name-check" role="alertdialog" aria-labelledby="dji-name-q" data-testid="dji-name-check">
          <p className="dji-name-check__question" id="dji-name-q">
            Is “{unknown}” a name?
          </p>
          <p className="dji-name-check__text">It isn't in our word list. Names and places are fine; check the spelling.</p>
          <div className="dji-name-check__buttons">
            <button
              type="button"
              className="phone-button"
              data-testid="dji-name-use"
              onClick={() => {
                const next = [...kept, unknown]
                setKept(next)
                setUnknown(null)
                send(next)
              }}
            >
              Use it
            </button>
            <button
              type="button"
              className="phone-button phone-button--secondary"
              data-testid="dji-name-edit"
              onClick={() => {
                const i = values.findIndex((value) => value.trim().toLowerCase() === unknown)
                setUnknown(null)
                inputs.current[Math.max(0, i)]?.focus()
              }}
            >
              Edit
            </button>
          </div>
        </div>
      )}
      <div className="dji-actions">
        <button type="submit" className="phone-button" data-testid="dji-submit">
          Submit
        </button>
        <button
          type="button"
          className="phone-button phone-button--secondary dji-skip"
          aria-disabled={view.skip !== 'open' ? true : undefined}
          data-testid="dji-skip"
          onClick={() => {
            if (view.skip === 'open') onSkip()
          }}
        >
          {skipLabel}
          <span className="dji-skip__note">New word · first 15 s, once per turn</span>
        </button>
      </div>
    </form>
  )
}

function Submitted({ view, word, secondsLeft, onRewrite }: { view: PlayerView; word: string; secondsLeft: number | null; onRewrite: () => void }) {
  return (
    <>
      <div className="dji-word-row">
        <div>
          <span className="dji-label">The word</span>
          <WordTiles word={word} {...TILES.medium} />
        </div>
        <Timer label="Time" secondsLeft={secondsLeft} />
      </div>
      <div className="dji-in">
        <span className="dji-stamp dji-stamp--in">You're in</span>
        <ul className="dji-word-chips" aria-label="Your clues">
          {view.myClues?.map((clue) => (
            <li key={clue} className="dji-word-chip">
              {clue}
            </li>
          ))}
        </ul>
        <p className="dji-note">Keep it to yourself. The pile opens when everyone's in.</p>
        <p className="dji-count" role="status" data-testid="dji-in-count">
          {inCount(view)}
        </p>
        <Loader />
        <button type="button" className="phone-button phone-button--secondary" data-testid="dji-rewrite" onClick={onRewrite}>
          {view.myClues && view.myClues.length > 1 ? 'Change clues' : 'Change clue'}
        </button>
      </div>
    </>
  )
}

// ---------- P5: the guesser waits ----------

function GuesserWait({ view, seat }: { view: PlayerView; seat: Seat }) {
  return (
    <div className="dji-wait" data-testid="dji-guesser-wait">
      <Chip seat={seat} size={110} ringed />
      <h2 className="dji-headline">You're guessing</h2>
      <p className="dji-wait__text">Don't look at anyone's phone.</p>
      {view.phase === 'write' && (
        <p className="dji-tote dji-tote--count" role="status" data-testid="dji-in-count">
          {inCount(view)}
        </p>
      )}
      <p className="dji-label dji-wait__status" role="status">
        {view.phase === 'write' ? 'Clues are coming in' : 'Clues are getting jinxed…'}
      </p>
      <Loader />
    </div>
  )
}

// ---------- P6: the pile ----------

interface PileRowProps {
  clue: PileClue
  seats: Record<PlayerId, Seat>
  turnOrder: PlayerId[]
  step: number
}

function PileRow({ clue, seats, turnOrder, step }: PileRowProps) {
  const removed = clue.fate !== 'survived'
  const state = !removed || step === 0 ? 'clean' : step === 1 ? 'match' : 'jinxed'
  const tag =
    state === 'match'
      ? clue.fate === 'close-call'
        ? '? Close call'
        : `Match ×${clue.matchedWith.length + 1}`
      : null
  return (
    <li className={`dji-pile__row dji-pile__row--${state}`} data-fate={clue.fate} data-testid="dji-pile-row">
      <div className="dji-pile__line">
        <Chip seat={seats[clue.by]} size={28} />
        <span className="dji-pile__word">{clue.word}</span>
        <span className="dji-pile__by">{seats[clue.by].name}</span>
        {tag && <span className={`dji-tag dji-tag--${clue.fate}`}>{tag}</span>}
      </div>
      {state === 'jinxed' && (
        <span className="dji-pile__stamp">JINXED! · {jinxedBy(clue, namesOf(seats), turnOrder)}</span>
      )}
    </li>
  )
}

function Pile({ view, word, seats }: { view: PlayerView; word: string; seats: Record<PlayerId, Seat> }) {
  const step = usePileStep()
  const pile = view.pile ?? []
  const kept = pile.filter((clue) => clue.fate === 'survived')
  const shown = step === LAST_PILE_STEP ? kept : pile
  const jinxedWords = [...new Set(pile.filter((clue) => clue.fate !== 'survived').map((clue) => clue.word))]

  let status: string
  if (step === 0) status = `All ${pile.length} clues are in`
  else if (step === 1) status = jinxedWords.length ? 'Checking for matches…' : 'No matches'
  else if (step === 2) status = jinxedWords.length ? `Jinxed: ${jinxedWords.join(', ')}` : 'Nothing jinxed'
  else status = kept.length ? `${kept.length} of ${pile.length} survived` : 'Shutout! Nothing survived'

  return (
    <div className="dji-pile">
      <div className="dji-word-row">
        <div>
          <span className="dji-label">The word</span>
          <WordTiles word={word} {...TILES.small} />
        </div>
        <h2 className="dji-pile__title">{step === LAST_PILE_STEP ? "What's left" : 'The pile'}</h2>
      </div>
      {shown.length > 0 ? (
        <ol className="dji-pile__list" aria-label="Every clue" data-testid="dji-pile">
          {shown.map((clue) => (
            <PileRow
              key={`${clue.by}-${clue.word}`}
              clue={clue}
              seats={seats}
              turnOrder={view.progress.map((writer) => writer.player)}
              step={step}
            />
          ))}
        </ol>
      ) : (
        <div className="dji-shutout" data-testid="dji-shutout">
          <span className="dji-shutout__head">Shutout</span>
          <span>Nothing survived</span>
        </div>
      )}
      <p className="dji-statusbar" role="status" data-testid="dji-pile-status">
        {status}
      </p>
    </div>
  )
}

// ---------- P7 / P8: survivors, the guess and the verdict ----------

const VERDICT_STAMP: Record<GuessResult, string> = { correct: 'Correct!', miss: 'Miss!', pass: 'Pass' }

function Verdict({ view, seats }: { view: PlayerView; seats: Record<PlayerId, Seat> }) {
  const guesserName = view.isGuesser ? 'You' : seats[view.guesser].name
  const result = view.result ?? 'pass'
  return (
    <div className="dji-verdict" role="status" data-testid="dji-verdict">
      <span className={`dji-stamp dji-stamp--${result}`}>{VERDICT_STAMP[result]}</span>
      <p className="dji-verdict__line">
        {view.guess ? (
          <>
            {guesserName} guessed “{view.guess}”
          </>
        ) : (
          `${guesserName} passed`
        )}
      </p>
      <p className="dji-verdict__points">
        {result === 'correct' ? `${guesserName} +${GUESSER_POINTS} · surviving clues +${SURVIVING_CLUE_POINTS}` : 'No points this turn'}
      </p>
    </div>
  )
}

function GuessForm({ onGuess, onPass }: { onGuess: (word: string) => void; onPass: () => void }) {
  const [typed, setTyped] = useState('')
  const [error, setError] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    const guess = typed.trim().toLowerCase()
    if (!guess) setError('Write one word')
    else if (!/^[a-z]+$/.test(guess)) setError('Letters only')
    else onGuess(guess)
  }

  return (
    <form className="dji-guess" noValidate onSubmit={submit}>
      <div className="dji-guess__row">
        <label className="visually-hidden" htmlFor="dji-guess">
          Your guess
        </label>
        <input
          id="dji-guess"
          className="dji-guess__input"
          type="text"
          placeholder="Your guess"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={typed}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'dji-guess-error' : undefined}
          data-testid="dji-guess-input"
          onChange={(event) => {
            setTyped(event.target.value)
            setError('')
          }}
        />
        <button type="submit" className="phone-button dji-guess__button" data-testid="dji-guess">
          Guess
        </button>
      </div>
      {error && (
        <p className="dji-error dji-error--dark" id="dji-guess-error" role="alert">
          <span aria-hidden="true">✕ </span>
          {error}
        </p>
      )}
      <button type="button" className="dji-pass" data-testid="dji-pass" onClick={onPass}>
        Pass
      </button>
    </form>
  )
}

interface SurvivorsProps {
  view: PlayerView
  seats: Record<PlayerId, Seat>
  secondsLeft: number | null
  onGuess: (word: string) => void
  onPass: () => void
}

function Survivors({ view, seats, secondsLeft, onGuess, onPass }: SurvivorsProps) {
  const words = view.survivors ?? []
  const clueCount = view.progress.filter((writer) => writer.submitted).length * view.cluesNeeded
  const guessing = view.phase === 'guess'
  const size = view.isGuesser && guessing ? 'compact' : words.length > 4 ? 'compact' : 'roomy'
  return (
    <div className="dji-survivors">
      <div className="dji-word-row">
        <div>
          <span className="dji-label">Survived</span>
          <span className="dji-survived-count" data-testid="dji-survived-count">
            {words.length} of {clueCount}
          </span>
        </div>
        {guessing && <Timer label="Guess closes" secondsLeft={secondsLeft} />}
      </div>
      {words.length > 0 ? (
        <ul className={`dji-cards dji-cards--${size}`} aria-label="Surviving clues" data-testid="dji-survivors">
          {words.map((word, i) => (
            <li key={`${word}-${i}`} className="dji-card">
              <span className="dji-card__word" style={{ '--letters': word.length } as CSSProperties}>
                {word}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="dji-shutout" data-testid="dji-shutout">
          <span className="dji-shutout__head">Shutout</span>
          <span>
            Nothing survived · {view.isGuesser ? 'you' : seats[view.guesser].name} can guess blind or pass
          </span>
        </div>
      )}
      {guessing && view.isGuesser && <GuessForm onGuess={onGuess} onPass={onPass} />}
      {guessing && !view.isGuesser && <p className="dji-quiet">No hints, no faces.</p>}
      {view.phase === 'verdict' && <Verdict view={view} seats={seats} />}
    </div>
  )
}

// ---------- P10: your result ----------

/** What happened to a clue, in a few words: "survived", "jinxed with Bo", "close call with Bo and Cy". */
function fateText(clue: PileClue, seats: Record<PlayerId, Seat>): string {
  if (clue.fate === 'survived') return 'survived'
  const others = nameList(clue.matchedWith.filter((id) => id !== clue.by).map((id) => seats[id].name))
  return `${clue.fate === 'jinxed' ? 'jinxed' : 'close call'} with ${others || "the writer's other clue"}`
}

/** How a clue giver's own clues fared: "Survived" for one clue, "fork survived, knife jinxed with Bo" for two. */
function myCluesNote(mine: PileClue[], seats: Record<PlayerId, Seat>): string {
  if (mine.length === 0) return 'Not sent in time'
  const text = mine.length === 1 ? fateText(mine[0], seats) : mine.map((clue) => `${clue.word} ${fateText(clue, seats)}`).join(', ')
  return text[0].toUpperCase() + text.slice(1)
}

const RESULT_TEXT: Record<GuessResult, string> = { correct: 'Correct', miss: 'Miss', pass: 'Pass' }

/** One player's line in the turn recap: what they wrote or guessed and how it went. */
function RecapPart({ view, id, seats }: { view: PlayerView; id: PlayerId; seats: Record<PlayerId, Seat> }) {
  if (id === view.guesser) {
    return (
      <span className="dji-recap__part">
        <span className="dji-recap__word">{view.guess ?? 'Passed'}</span>
        <span className="dji-recap__note">{view.guess ? `Guess · ${RESULT_TEXT[view.result ?? 'pass'].toLowerCase()}` : 'No guess'}</span>
      </span>
    )
  }
  const clues = (view.pile ?? []).filter((clue) => clue.by === id)
  if (clues.length === 0) {
    return (
      <span className="dji-recap__part">
        <span className="dji-recap__note">No clue sent</span>
      </span>
    )
  }
  return (
    <>
      {clues.map((clue) => (
        <span key={clue.word} className="dji-recap__part" data-fate={clue.fate}>
          <span className="dji-recap__word">{clue.word}</span>
          <span className="dji-recap__note">{fateText(clue, seats)}</span>
        </span>
      ))}
    </>
  )
}

/** Everyone's turn in one table: the guesser first, then each clue giver, with what the turn paid and the running total. */
function TurnRecap({ view, player, seats }: { view: PlayerView; player: PlayerId; seats: Record<PlayerId, Seat> }) {
  const earned = pointsFromClues(view.guesser, view.result, view.pile ?? [])
  const order = [view.guesser, ...view.progress.map((writer) => writer.player)]
  return (
    <>
      <p className="dji-table__head dji-recap__columns" aria-hidden="true">
        <span>Player</span>
        <span>Wrote</span>
        <span>Turn</span>
        <span>Total</span>
      </p>
      <ol className="dji-table" aria-label="This turn, player by player" data-testid="dji-recap">
        {order.map((id) => (
          <li key={id} className="dji-table__row dji-recap__columns" data-me={id === player || undefined} data-testid={`dji-recap-${id}`}>
            <span className="dji-table__player">
              <Chip seat={seats[id]} size={24} />
              <span className="dji-table__name">
                {seats[id].name}
                {id === player && <span className="visually-hidden"> (you)</span>}
              </span>
            </span>
            <span className="dji-recap__parts">
              <RecapPart view={view} id={id} seats={seats} />
            </span>
            <span className="dji-table__number" data-earned={earned[id] ? true : undefined}>
              +{earned[id] ?? 0}
            </span>
            <span className="dji-table__number dji-table__total">{view.scores[id]}</span>
          </li>
        ))}
      </ol>
    </>
  )
}

function Result({ view, player, seats }: { view: PlayerView; player: PlayerId; seats: Record<PlayerId, Seat> }) {
  const pile = view.pile ?? []
  const mine = pile.filter((clue) => clue.by === player)
  const result = RESULT_TEXT[view.result ?? 'pass']
  const guesserName = seats[view.guesser].name
  const { place, tied } = standingOf(view.scores, player)
  const earned = pointsFromClues(view.guesser, view.result, pile)[player] ?? 0
  return (
    <div className="dji-result" data-testid="dji-result">
      <RoundSummary
        testId="dji-summary"
        answer={{ label: 'The word', value: view.word ?? '' }}
        mine={
          view.isGuesser
            ? { label: 'Your guess', value: view.guess ?? 'Passed', note: view.guess ? result : undefined }
            : { label: mine.length > 1 ? 'Your clues' : 'Your clue', value: mine.map((clue) => clue.word).join(', ') || 'No clue', note: myCluesNote(mine, seats) }
        }
        earned={`+${earned}`}
        earnedLabel="Turn points"
        detail={
          view.isGuesser
            ? `${pile.filter((clue) => clue.fate === 'survived').length} of ${pile.length} clues survived`
            : view.guess
              ? `${guesserName} guessed ${view.guess}: ${result.toLowerCase()}`
              : `${guesserName} passed`
        }
        total={`Total ${pointsText(view.scores[player])}, ${tied ? 'tied ' : ''}${ordinal(place)}`}
      />
      <TurnRecap view={view} player={player} seats={seats} />
    </div>
  )
}

// ---------- P11: game over ----------

function GameOver({ view, player, seats, standings, summaryAction }: PhoneScreenProps) {
  const places = standings ?? []
  const rankOf = (index: number) => 1 + places.slice(0, index).reduce((sum, place) => sum + place.length, 0)
  const mine = standingOf(view.scores, player)
  return (
    <div className="dji-over" data-testid="dji-over">
      <h2 className="dji-headline dji-headline--left">Final standings</h2>
      <p className="dji-over__you">
        {mine.tied ? 'You tied for' : 'You placed'} {ordinal(mine.place)}
        <span className="dji-tote">{pointsText(view.scores[player])}</span>
      </p>
      <p className="dji-table__head dji-final__columns" aria-hidden="true">
        <span>Player</span>
        <span>Guesses</span>
        <span>Clues</span>
        <span>Total</span>
      </p>
      <ol className="dji-table" aria-label="Final standings">
        {places.map((place, i) =>
          place.map((id) => (
            <li key={id} className="dji-table__row dji-final__columns" data-me={id === player || undefined} data-testid={`dji-final-${id}`}>
              <span className="dji-table__player">
                <span className="dji-table__place">{place.length > 1 ? `T${rankOf(i)}` : rankOf(i)}</span>
                <Chip seat={seats[id]} size={24} />
                <span className="dji-table__name">
                  {seats[id].name}
                  {id === player && <span className="visually-hidden"> (you)</span>}
                </span>
              </span>
              <span className="dji-table__number">
                <span className="visually-hidden">Right guesses </span>
                {view.tallies[id].rightGuesses}
              </span>
              <span className="dji-table__number">
                <span className="visually-hidden">Clues that scored </span>
                {view.tallies[id].scoringClues}
              </span>
              <span className="dji-table__number dji-table__total">
                <span className="visually-hidden">Points </span>
                {view.scores[id]}
              </span>
            </li>
          )),
        )}
      </ol>
      <p className="dji-table__key">
        A right guess is {GUESSER_POINTS}. A clue that survives a right guess is {SURVIVING_CLUE_POINTS}.
      </p>
      {summaryAction}
    </div>
  )
}

/** Who is guessing this turn, on every clue giver's screen. The guesser's own screens already say it. */
function GuesserLine({ view, seats }: { view: PlayerView; seats: Record<PlayerId, Seat> }) {
  const done = view.phase === 'verdict' || view.phase === 'reveal'
  return (
    <p className="dji-guesser" data-testid="dji-guesser">
      <Chip seat={seats[view.guesser]} size={24} />
      <span>
        {seats[view.guesser].name} {done ? 'guessed' : 'is guessing'}
      </span>
    </p>
  )
}

export function PhoneScreen(props: PhoneScreenProps) {
  const { view, player, seats, secondsLeft, isKnownWord, onClues, onSkip, onGuess, onPass } = props
  const word = view.word

  let body: ReactNode
  if (view.phase === 'over') body = <GameOver {...props} />
  else if (view.phase === 'reveal')
    body = (
      <>
        <Result view={view} player={player} seats={seats} />
        {props.revealAction}
      </>
    )
  else if (view.phase === 'guess' || view.phase === 'verdict')
    body = <Survivors view={view} seats={seats} secondsLeft={secondsLeft} onGuess={onGuess} onPass={onPass} />
  else if (view.isGuesser || word === null) body = <GuesserWait view={view} seat={seats[player]} />
  else if (view.phase === 'pile') body = <Pile key={view.turnIndex} view={view} word={word} seats={seats} />
  else if (view.myClues && !view.rewriting) body = <Submitted view={view} word={word} secondsLeft={secondsLeft} onRewrite={props.onRewrite} />
  else
    body = (
      <>
        {view.myClues && (
          <p className="dji-note" role="status" data-testid="dji-rewriting">
            Still counts unless you send something new: {view.myClues.join(', ')}
          </p>
        )}
      <Write
        key={`${view.turnIndex}-${word}`}
        view={view}
        word={word}
        secondsLeft={secondsLeft}
        isKnownWord={isKnownWord}
        onClues={onClues}
        onSkip={onSkip}
      />
      </>
    )

  return (
    <div className="dji-phone">
      <div className="dji-top">
        <span className="dji-top__game">{manifest.title}</span>
        {view.phase !== 'over' && (
          <span className="dji-top__turn" data-testid="dji-turn">
            Turn {view.turnIndex + 1} of {view.turnCount}
          </span>
        )}
      </div>
      {view.phase !== 'over' && !view.isGuesser && <GuesserLine view={view} seats={seats} />}
      {body}
    </div>
  )
}
