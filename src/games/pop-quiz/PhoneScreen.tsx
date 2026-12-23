// ABOUTME: Pop Quiz on a phone. A player gets the question with four lettered buttons, the reveal, a number box if they
// ABOUTME: are in a tiebreaker, and the final standings. The host, who never plays, gets each question to read out and Next.
import { useState, type FormEvent, type ReactNode } from 'react'
import { placeText, readWholeNumber } from '../../engine/numberText'
import { PhoneClock } from '../room/PhoneClock'
import { RoundSummary } from '../room/RoundSummary'
import type { PlayerId } from '../types'
import { OPTION_LETTERS } from './checkQuiz'
import { amountText, nameList, nextLabel, pointsText, standings, tidyTyped, tiebreakOutcome } from './format'
import type { PrivateView, PublicView, QuestionView, TiebreakView } from './roomViews'
import '../../ui/PhoneForm.css'
import './PhoneScreen.css'

interface PhoneScreenProps {
  /** What the whole room may see. */
  view: PublicView
  /** This phone's own pick, guess or host note for what is on screen; null when there is none yet. */
  mine: PrivateView | null
  player: PlayerId
  /** Display names by player id. */
  names: Record<PlayerId, string>
  /** The host reads the questions out and moves the game on; they have no answer buttons. */
  isHost: boolean
  /** Seconds left to answer. Null or missing when nothing is timed. */
  secondsLeft?: number | null
  onPick: (option: number) => void
  onGuess: (value: number) => void
  onNext: () => void
  /** Shown under the final standings, such as Play again. */
  summaryAction?: ReactNode
}

export function PopQuizTitle() {
  return (
    <div className="phone-top">
      <span className="phone-top__logo" aria-hidden="true">
        Pop Quiz
      </span>
      <h1 className="phone-top__title">Pop Quiz</h1>
    </div>
  )
}

/** The message for anyone who reaches Pop Quiz while it is switched off. */
export function ClassNotInSession() {
  return (
    <>
      <PopQuizTitle />
      <p className="pq-headline" data-testid="pq-not-in-session">
        Class Not In Session
      </p>
    </>
  )
}

function optionText(question: QuestionView, option: number): string {
  return `${OPTION_LETTERS[option]}: ${question.options[option]}`
}

function HostNext({ view, isHost, onNext }: Pick<PhoneScreenProps, 'view' | 'isHost' | 'onNext'>) {
  if (isHost) {
    return (
      <button type="button" className="phone-button" data-testid="pq-next" onClick={onNext}>
        {nextLabel(view)}
      </button>
    )
  }
  return (
    <p className="pq-status" role="status">
      Waiting for the host
    </p>
  )
}

function HostNote({ mine }: Pick<PhoneScreenProps, 'mine'>) {
  if (!mine?.hostNote) return null
  return (
    <p className="pq-note" data-testid="pq-host-note">
      <strong>Host note</strong>
      <span>{mine.hostNote}</span>
    </p>
  )
}

/** Who the room is still waiting for, for the host. */
function WaitingOn({
  ids,
  done,
  names,
  verb,
}: {
  ids: readonly PlayerId[]
  done: readonly PlayerId[]
  names: Record<PlayerId, string>
  verb: string
}) {
  const waiting = ids.filter((id) => !done.includes(id))
  return (
    <p className="pq-status" role="status" data-testid="pq-waiting-on">
      {waiting.length === 0 ? `Everyone has ${verb}.` : `Waiting on ${nameList(waiting.map((id) => names[id]))}`}
    </p>
  )
}

// ---------- Title card ----------

function TitleCard(props: PhoneScreenProps) {
  const { view, isHost } = props
  return (
    <>
      <div className="cue-card pq-card">
        <p className="pq-card__label">Tonight's quiz</p>
        <p className="pq-card__prompt" data-testid="pq-quiz-title">
          {view.title}
        </p>
      </div>
      <p className="pq-status">
        {view.questionCount} {view.questionCount === 1 ? 'question' : 'questions'}, four choices each. 1 point for every right answer.
      </p>
      {isHost && <p className="pq-status">You read each question out loud. Your phone shows the answer only after everyone has answered.</p>}
      <HostNext {...props} />
    </>
  )
}

// ---------- A question ----------

function QuestionCard({ view, question, label }: { view: PublicView; question: QuestionView; label?: string }) {
  return (
    <div className="cue-card pq-card" data-testid="pq-question">
      <p className="pq-card__label">{label ?? `Question ${view.questionIndex + 1}`}</p>
      <p className="pq-card__prompt">{question.prompt}</p>
    </div>
  )
}

function PlayerQuestion({ view, mine, onPick }: PhoneScreenProps) {
  const question = view.question!
  // The option tapped on this phone, shown at once; the host's copy of it follows.
  const [tapped, setTapped] = useState<number | undefined>(undefined)
  const chosen = tapped ?? mine?.pick
  return (
    <>
      <QuestionCard view={view} question={question} />
      <div className="pq-options" role="group" aria-label="Your answer">
        {question.options.map((option, i) => (
          <button
            key={option}
            type="button"
            className="pq-option"
            aria-pressed={chosen === i}
            data-testid={`pq-option-${i}`}
            onClick={() => {
              setTapped(i)
              onPick(i)
            }}
          >
            <span className="pq-option__letter">{OPTION_LETTERS[i]}</span>
            <span className="pq-option__text">{option}</span>
            {chosen === i && <span className="pq-option__mark">✓ Yours</span>}
          </button>
        ))}
      </div>
      <p className="pq-status" role="status" data-testid="pq-pick-status">
        {chosen === undefined ? 'Tap your answer.' : `Answer sent: ${OPTION_LETTERS[chosen]}. Tap another to change it.`}
      </p>
    </>
  )
}

function OptionList({ question, children }: { question: QuestionView; children?: (option: number) => ReactNode }) {
  return (
    <ol className="pq-list" aria-label="The four choices">
      {question.options.map((option, i) => (
        <li key={option} className="pq-list__row" data-right={question.reveal?.answerIndex === i || undefined} data-testid={`pq-choice-${i}`}>
          <span className="pq-option__letter">{OPTION_LETTERS[i]}</span>
          <span className="pq-list__text">
            {option}
            {question.reveal?.answerIndex === i && <strong className="pq-list__right"> ✓ Right answer</strong>}
          </span>
          {children?.(i)}
        </li>
      ))}
    </ol>
  )
}

function HostQuestion({ view, mine, names }: PhoneScreenProps) {
  const question = view.question!
  return (
    <>
      <QuestionCard view={view} question={question} label={`Read out loud · Question ${view.questionIndex + 1}`} />
      <OptionList question={question} />
      <HostNote mine={mine} />
      <WaitingOn ids={view.players} done={question.answered} names={names} verb="answered" />
    </>
  )
}

// ---------- The reveal ----------

/** Who picked each option: a count for players, names as well for the host. */
function PickedBy({ view, option, names, withNames }: { view: PublicView; option: number; names: Record<PlayerId, string>; withNames: boolean }) {
  const picks = view.question!.reveal!.picks
  const pickers = view.players.filter((id) => picks[id] === option)
  return (
    <span className="pq-list__count" data-testid={`pq-count-${option}`}>
      {withNames && pickers.length > 0 ? nameList(pickers.map((id) => names[id])) : pickers.length}
    </span>
  )
}

function Reveal(props: PhoneScreenProps) {
  const { view, player, names, isHost } = props
  const question = view.question!
  const reveal = question.reveal!
  const plays = view.players.includes(player)
  const pick = reveal.picks[player] ?? null
  const right = pick === reveal.answerIndex
  const noAnswer = view.players.filter((id) => reveal.picks[id] === null)
  return (
    <>
      <QuestionCard view={view} question={question} />
      {plays ? (
        <RoundSummary
          testId="pq-result"
          answer={{ label: 'The answer', value: optionText(question, reveal.answerIndex) }}
          mine={{
            label: 'Your answer',
            value: pick === null ? 'No answer' : optionText(question, pick),
            note: pick === null ? undefined : right ? 'Right!' : 'Not this time',
          }}
          earned={right ? '+1' : '+0'}
          earnedLabel="This question"
          total={`Total ${pointsText(view.scores[player])}`}
        />
      ) : (
        <p className="pq-headline" data-testid="pq-answer">
          {optionText(question, reveal.answerIndex)}
        </p>
      )}
      <p className="pq-fact" data-testid="pq-reveal-line">
        {reveal.line}
      </p>
      <OptionList question={question}>{(i) => <PickedBy view={view} option={i} names={names} withNames={isHost} />}</OptionList>
      {noAnswer.length > 0 && (
        <p className="pq-status" data-testid="pq-no-answer">
          No answer: {isHost ? nameList(noAnswer.map((id) => names[id])) : noAnswer.length}
        </p>
      )}
      <HostNext {...props} />
    </>
  )
}

// ---------- Tiebreakers ----------

function TiebreakCard({ tiebreak, label }: { tiebreak: TiebreakView; label: string }) {
  return (
    <div className="cue-card pq-card" data-testid="pq-tiebreak">
      <p className="pq-card__label">{label}</p>
      <p className="pq-card__prompt">{tiebreak.prompt}</p>
    </div>
  )
}

function tiebreakLabel(tiebreak: TiebreakView): string {
  return tiebreak.number > 1 ? `Tiebreaker ${tiebreak.number}` : 'Tiebreaker'
}

/** The number box with its unit and Send. `start` is a guess already sent, so it can be changed. */
function GuessEntry({ unit, start, onSend }: { unit: string; start: number | undefined; onSend: (value: number) => void }) {
  const [typed, setTyped] = useState(start === undefined ? '' : tidyTyped(String(start), unit))
  const [error, setError] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    const value = readWholeNumber(typed)
    if (value === null) {
      setError('Type a whole number.')
      return
    }
    onSend(value)
  }

  return (
    <form className="pq-entry" noValidate onSubmit={submit}>
      <div className="cue-card pq-entry__card">
        {/* The question above says what to guess, so the label is for screen readers only. */}
        <label className="visually-hidden" htmlFor="pq-guess">
          Your guess
        </label>
        <div className="field__box pq-entry__box">
          <input
            id="pq-guess"
            className="field__input pq-entry__input"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            enterKeyHint="send"
            value={typed}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'pq-guess-error' : undefined}
            data-testid="pq-guess-input"
            onChange={(event) => {
              setTyped(tidyTyped(event.target.value, unit))
              setError('')
            }}
          />
          {unit && <span className="pq-entry__unit">{unit}</span>}
        </div>
        {error && (
          <p className="field__error" id="pq-guess-error">
            {error}
          </p>
        )}
      </div>
      <button type="submit" className="phone-button" data-testid="pq-send-guess">
        Send guess
      </button>
    </form>
  )
}

function ContenderGuess({ tiebreak, mine, onGuess }: { tiebreak: TiebreakView; mine: PrivateView | null; onGuess: (value: number) => void }) {
  // The guess sent from this phone, shown at once; the host's copy of it follows.
  const [sent, setSent] = useState<number | undefined>(undefined)
  const [changing, setChanging] = useState(false)
  const guess = sent ?? mine?.guess
  if (guess !== undefined && !changing) {
    return (
      <>
        <p className="pq-headline" role="status" data-testid="pq-guess-sent">
          Guess sent: {amountText(guess, tiebreak.unit)}
        </p>
        <button type="button" className="phone-button phone-button--secondary" data-testid="pq-change-guess" onClick={() => setChanging(true)}>
          Change guess
        </button>
      </>
    )
  }
  return (
    <GuessEntry
      unit={tiebreak.unit}
      start={guess}
      onSend={(value) => {
        setSent(value)
        setChanging(false)
        onGuess(value)
      }}
    />
  )
}

function Tiebreak({ view, mine, player, names, isHost, onGuess }: PhoneScreenProps) {
  const tiebreak = view.tiebreak!
  const tied = nameList(tiebreak.contenders.map((id) => names[id]))
  const inIt = tiebreak.contenders.includes(player)
  return (
    <>
      <TiebreakCard tiebreak={tiebreak} label={isHost ? `Read out loud · ${tiebreakLabel(tiebreak)}` : tiebreakLabel(tiebreak)} />
      {inIt ? (
        <>
          <p className="pq-status">You're tied for first. Closest guess wins, over or under.</p>
          <ContenderGuess tiebreak={tiebreak} mine={mine} onGuess={onGuess} />
        </>
      ) : (
        <p className="pq-status" data-testid="pq-tiebreak-watching">
          {tied} are tied for first. Closest guess wins, over or under.
        </p>
      )}
      {isHost && (
        <>
          <HostNote mine={mine} />
          <WaitingOn ids={tiebreak.contenders} done={tiebreak.guessed} names={names} verb="guessed" />
        </>
      )}
    </>
  )
}

function TiebreakReveal(props: PhoneScreenProps) {
  const { view, player, names } = props
  const tiebreak = view.tiebreak!
  const result = tiebreak.result!
  const byDistance = [...tiebreak.contenders].sort((a, b) => distance(result, a) - distance(result, b))
  return (
    <>
      <TiebreakCard tiebreak={tiebreak} label={tiebreakLabel(tiebreak)} />
      <p className="pq-answer" data-testid="pq-tiebreak-answer">
        <span className="pq-card__label">The answer</span>
        <span className="pq-answer__value">{amountText(result.answer, tiebreak.unit)}</span>
      </p>
      {result.fact && <p className="pq-fact">{result.fact}</p>}
      <ol className="pq-list" aria-label="Guesses, closest first">
        {byDistance.map((id) => {
          const guess = result.guesses[id]
          return (
            <li
              key={id}
              className="pq-list__row"
              data-right={result.closest.includes(id) || undefined}
              data-me={id === player || undefined}
              data-testid={`pq-guess-${id}`}
            >
              <span className="pq-list__text">
                {names[id]}
                {result.closest.includes(id) && guess !== null && <strong className="pq-list__right"> ✓ Closest</strong>}
              </span>
              <span className="pq-list__count">
                {guess === null
                  ? 'No guess'
                  : `${amountText(guess, tiebreak.unit)} (${Math.abs(guess - result.answer).toLocaleString('en-US')} away)`}
              </span>
            </li>
          )
        })}
      </ol>
      <p className="pq-headline" data-testid="pq-tiebreak-outcome">
        {tiebreakOutcome(tiebreak, names)}
      </p>
      <HostNext {...props} />
    </>
  )
}

/** How far a contender's guess was; no guess sorts last. */
function distance(result: NonNullable<TiebreakView['result']>, player: PlayerId): number {
  const guess = result.guesses[player]
  return guess === null ? Infinity : Math.abs(guess - result.answer)
}

// ---------- Final standings ----------

function Final({ view, player, names, summaryAction }: PhoneScreenProps) {
  return (
    <>
      <p className="pq-headline">Final standings</p>
      <ol className="pq-standings" aria-label="Final standings">
        {standings(view.order!).map(({ player: id, rank, tied }) => (
          <li key={id} className="pq-standings__row" data-me={id === player || undefined} data-testid={`pq-standing-${id}`}>
            <span className="pq-standings__place">{tied ? `=${placeText(rank)}` : placeText(rank)}</span>
            <span className="pq-standings__name">{names[id]}</span>
            <span className="pq-standings__points">{view.scores[id]}</span>
          </li>
        ))}
      </ol>
      {summaryAction}
    </>
  )
}

function Progress({ view }: Pick<PhoneScreenProps, 'view'>) {
  let text = ''
  if (view.phase === 'question' || view.phase === 'reveal') text = `${view.questionIndex + 1} of ${view.questionCount}`
  else if (view.phase === 'tiebreak' || view.phase === 'tiebreak-reveal') text = 'Tiebreaker'
  if (!text) return null
  return (
    <span className="pq-top__round" data-testid="pq-progress">
      {text}
    </span>
  )
}

function Clock({ view, secondsLeft }: Pick<PhoneScreenProps, 'view' | 'secondsLeft'>) {
  const open =
    view.phase === 'question'
      ? { done: view.question!.answered.length, of: view.players.length, verb: 'answered' }
      : { done: view.tiebreak!.guessed.length, of: view.tiebreak!.contenders.length, verb: 'guessed' }
  return (
    <p className="pq-info" data-testid="pq-info">
      {secondsLeft !== undefined && secondsLeft !== null && <PhoneClock secondsLeft={secondsLeft} testId="pq-clock" />}
      <span role="status" data-testid="pq-answered-count">
        {open.done} of {open.of} {open.verb}
      </span>
    </p>
  )
}

export function PhoneScreen(props: PhoneScreenProps) {
  const { view, isHost } = props
  const timed = view.phase === 'question' || view.phase === 'tiebreak'
  return (
    <div className="pq-phone" data-host={isHost || undefined}>
      <div className="pq-top">
        <PopQuizTitle />
        <Progress view={view} />
      </div>
      {timed && <Clock view={view} secondsLeft={props.secondsLeft} />}
      {view.phase === 'title' && <TitleCard {...props} />}
      {view.phase === 'question' && (isHost ? <HostQuestion {...props} /> : <PlayerQuestion key={view.questionIndex} {...props} />)}
      {view.phase === 'reveal' && <Reveal {...props} />}
      {view.phase === 'tiebreak' && <Tiebreak key={view.tiebreak!.number} {...props} />}
      {view.phase === 'tiebreak-reveal' && <TiebreakReveal {...props} />}
      {view.phase === 'over' && <Final {...props} />}
    </div>
  )
}
