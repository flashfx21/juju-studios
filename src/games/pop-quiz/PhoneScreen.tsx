// ABOUTME: Pop Quiz on a phone. A player works through the quiz in their own order with Previous and Next, then submits;
// ABOUTME: the host, who never plays, watches progress, then shows each answer. At the end everyone can page through the answers.
import { useState, type FormEvent, type ReactNode } from 'react'
import { placeText, readWholeNumber } from '../../engine/numberText'
import { PhoneClock } from '../room/PhoneClock'
import { RoundSummary } from '../room/RoundSummary'
import type { PlayerId } from '../types'
import { OPTION_LETTERS } from './checkQuiz'
import { amountText, clockText, nameList, nextLabel, pointsText, standings, tidyTyped, tiebreakerLabel, tiebreakOutcome } from './format'
import type { PrivateView, PublicView, QuestionView, TiebreakRoundView } from './roomViews'
import '../../ui/PhoneForm.css'
import './PhoneScreen.css'

interface PhoneScreenProps {
  /** What the whole room may see. */
  view: PublicView
  /** This phone's own order and answers, or the host's note; null when there is none yet. */
  mine: PrivateView | null
  player: PlayerId
  /** Display names by player id. */
  names: Record<PlayerId, string>
  /** The host runs the quiz and shows the answers; they have no answer buttons. */
  isHost: boolean
  /** Seconds left for the quiz. Null or missing when nothing is timed. */
  secondsLeft?: number | null
  /** A pick for a question, by its place in the quiz. */
  onPick: (question: number, option: number) => void
  onGuess: (tiebreaker: number, value: number) => void
  onSubmit: () => void
  onNext: () => void
  /** The host closes the quiz before the clock does. */
  onEndQuiz: () => void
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

/** Who the room is still waiting for. */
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

/** Previous and Next, for paging through questions on this phone alone. */
function StepNav({ step, steps, onStep }: { step: number; steps: number; onStep: (step: number) => void }) {
  return (
    <div className="pq-nav">
      <button
        type="button"
        className="phone-button phone-button--secondary"
        disabled={step === 0}
        data-testid="pq-step-previous"
        onClick={() => onStep(step - 1)}
      >
        Previous
      </button>
      <button
        type="button"
        className="phone-button phone-button--secondary"
        disabled={step === steps - 1}
        data-testid="pq-step-next"
        onClick={() => onStep(step + 1)}
      >
        Next
      </button>
    </div>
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
        {view.questionCount} {view.questionCount === 1 ? 'question' : 'questions'}, four choices each, in your own order. One clock for the whole
        quiz. 1 point for every right answer.
      </p>
      {isHost && <p className="pq-status">Everyone answers on their own phone. When the quiz ends, you show each answer, one question at a time.</p>}
      <HostNext {...props} />
    </>
  )
}

// ---------- The quiz, on a player's phone ----------

function QuestionCard({ prompt, label }: { prompt: string; label: string }) {
  return (
    <div className="cue-card pq-card" data-testid="pq-question">
      <p className="pq-card__label">{label}</p>
      <p className="pq-card__prompt">{prompt}</p>
    </div>
  )
}

function TiebreakCard({ prompt, label }: { prompt: string; label: string }) {
  return (
    <div className="cue-card pq-card" data-testid="pq-tiebreak">
      <p className="pq-card__label">{label}</p>
      <p className="pq-card__prompt">{prompt}</p>
    </div>
  )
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

/** The tiebreaker's number box, or the guess already sent with a way to change it. */
function TiebreakGuess({ unit, guess, onGuess }: { unit: string; guess: number | undefined; onGuess: (value: number) => void }) {
  const [changing, setChanging] = useState(false)
  if (guess !== undefined && !changing) {
    return (
      <>
        <p className="pq-headline" role="status" data-testid="pq-guess-sent">
          Guess sent: {amountText(guess, unit)}
        </p>
        <button type="button" className="phone-button phone-button--secondary" data-testid="pq-change-guess" onClick={() => setChanging(true)}>
          Change guess
        </button>
      </>
    )
  }
  return (
    <GuessEntry
      unit={unit}
      start={guess}
      onSend={(value) => {
        setChanging(false)
        onGuess(value)
      }}
    />
  )
}

/** What is still blank, in the player's own numbering: "Questions 2 and 5 have no answer. No tiebreaker guess." */
function missingText(blank: number[], guessesMissing: boolean): string {
  const parts: string[] = []
  if (blank.length === 1) parts.push(`Question ${blank[0]} has no answer.`)
  if (blank.length > 1) parts.push(`Questions ${nameList(blank.map(String))} have no answer.`)
  if (guessesMissing) parts.push('No tiebreaker guess.')
  return parts.join(' ')
}

function PlayerQuiz({ view, mine, names, onPick, onGuess, onSubmit }: PhoneScreenProps) {
  const [step, setStep] = useState(0)
  // What was tapped and sent on this phone, shown at once; the host's copy of it follows.
  const [tapped, setTapped] = useState<Record<number, number>>({})
  const [sentGuesses, setSentGuesses] = useState<Record<number, number>>({})
  const [sent, setSent] = useState(false)
  const [confirming, setConfirming] = useState(false)

  if (!mine?.order) {
    return (
      <p className="pq-status" role="status">
        Getting your questions
      </p>
    )
  }
  const order = mine.order
  const pickOf = (question: number) => tapped[question] ?? mine.picks?.[question] ?? undefined
  const guessOf = (tiebreaker: number) => sentGuesses[tiebreaker] ?? mine.guesses?.[tiebreaker] ?? undefined
  const answeredCount = order.filter((question) => pickOf(question) !== undefined).length

  if (sent || mine.submitted) {
    return (
      <>
        <p className="pq-headline" role="status" data-testid="pq-submitted">
          Quiz submitted
        </p>
        <p className="pq-status">
          You answered {answeredCount} of {order.length}. The answers come when everyone has submitted or time runs out.
        </p>
        <WaitingOn ids={view.players} done={view.submitted} names={names} verb="submitted" />
      </>
    )
  }

  const steps = order.length + view.tiebreakers.length
  const blank = order.flatMap((question, i) => (pickOf(question) === undefined ? [i + 1] : []))
  const guessesMissing = view.tiebreakers.some((_, i) => guessOf(i) === undefined)
  const canSubmit = step === steps - 1 || blank.length === 0
  const question = step < order.length ? order[step] : null
  const tiebreaker = step - order.length
  const chosen = question === null ? undefined : pickOf(question)

  function goTo(next: number) {
    setStep(next)
    setConfirming(false)
  }
  function submit() {
    setSent(true)
    onSubmit()
  }

  return (
    <>
      {question !== null ? (
        <>
          <QuestionCard prompt={view.questions[question].prompt} label={`Question ${step + 1} of ${order.length}`} />
          <div className="pq-options" role="group" aria-label="Your answer">
            {view.questions[question].options.map((option, i) => (
              <button
                key={option}
                type="button"
                className="pq-option"
                aria-pressed={chosen === i}
                data-testid={`pq-option-${i}`}
                onClick={() => {
                  setTapped({ ...tapped, [question]: i })
                  onPick(question, i)
                }}
              >
                <span className="pq-option__letter">{OPTION_LETTERS[i]}</span>
                <span className="pq-option__text">{option}</span>
                {chosen === i && <span className="pq-option__mark">✓ Yours</span>}
              </button>
            ))}
          </div>
          <p className="pq-status" role="status" data-testid="pq-pick-status">
            {chosen === undefined ? 'Tap your answer.' : `Your answer: ${OPTION_LETTERS[chosen]}. Tap another to change it.`}
          </p>
        </>
      ) : (
        <>
          <TiebreakCard prompt={view.tiebreakers[tiebreaker].prompt} label={tiebreakerLabel(tiebreaker, view.tiebreakers.length)} />
          <p className="pq-status">Only counts if first place is tied. Closest guess wins, over or under.</p>
          <TiebreakGuess
            key={tiebreaker}
            unit={view.tiebreakers[tiebreaker].unit}
            guess={guessOf(tiebreaker)}
            onGuess={(value) => {
              setSentGuesses({ ...sentGuesses, [tiebreaker]: value })
              onGuess(tiebreaker, value)
            }}
          />
        </>
      )}
      <StepNav step={step} steps={steps} onStep={goTo} />
      {canSubmit &&
        (confirming ? (
          <>
            <p className="pq-status" role="alert" data-testid="pq-submit-missing">
              {missingText(blank, guessesMissing)} Submit anyway? You can't change answers after.
            </p>
            <div className="pq-nav">
              <button
                type="button"
                className="phone-button phone-button--secondary"
                data-testid="pq-submit-cancel"
                onClick={() => setConfirming(false)}
              >
                Keep going
              </button>
              <button type="button" className="phone-button" data-testid="pq-submit-confirm" onClick={submit}>
                Submit anyway
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            className="phone-button"
            data-testid="pq-submit"
            onClick={() => (blank.length > 0 || guessesMissing ? setConfirming(true) : submit())}
          >
            Submit quiz
          </button>
        ))}
    </>
  )
}

// ---------- The quiz, on the host's phone ----------

function HostQuiz({ view, names, onEndQuiz }: PhoneScreenProps) {
  const [confirming, setConfirming] = useState(false)
  return (
    <>
      <p className="pq-status">Everyone is answering on their own phone, each in their own order.</p>
      <ol className="pq-progress" aria-label="Who has answered how many">
        {view.players.map((id) => (
          <li key={id} className="pq-progress__row" data-testid={`pq-progress-${id}`}>
            <span className="pq-progress__name">{names[id]}</span>
            <span className="pq-progress__state">
              {view.submitted.includes(id) ? '✓ Submitted' : `${view.answered[id]} of ${view.questionCount}`}
            </span>
          </li>
        ))}
      </ol>
      {confirming ? (
        <>
          <p className="pq-status" role="alert">
            End the quiz for everyone? Answers sent so far count.
          </p>
          <div className="pq-nav">
            <button
              type="button"
              className="phone-button phone-button--secondary"
              data-testid="pq-end-quiz-cancel"
              onClick={() => setConfirming(false)}
            >
              Keep going
            </button>
            <button type="button" className="phone-button" data-testid="pq-end-quiz-confirm" onClick={onEndQuiz}>
              End the quiz
            </button>
          </div>
        </>
      ) : (
        <button type="button" className="phone-button phone-button--secondary" data-testid="pq-end-quiz" onClick={() => setConfirming(true)}>
          End quiz now
        </button>
      )}
    </>
  )
}

// ---------- One question's answer ----------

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

/** Who picked each option: a count for players, names as well for the host. */
function PickedBy({
  view,
  question,
  option,
  names,
  withNames,
}: {
  view: PublicView
  question: QuestionView
  option: number
  names: Record<PlayerId, string>
  withNames: boolean
}) {
  const picks = question.reveal!.picks
  const pickers = view.players.filter((id) => picks[id] === option)
  return (
    <span className="pq-list__count" data-testid={`pq-count-${option}`}>
      {withNames && pickers.length > 0 ? nameList(pickers.map((id) => names[id])) : pickers.length}
    </span>
  )
}

/** One question: as asked while its answer is hidden, then the answer, this player's result and how everyone picked. */
function QuestionPage({ view, mine, player, names, isHost, index }: PhoneScreenProps & { index: number }) {
  const question = view.questions[index]
  const reveal = question.reveal
  const plays = view.players.includes(player)
  const label = `Question ${index + 1} of ${view.questionCount}`
  if (!reveal) {
    const own = mine?.picks?.[index] ?? null
    return (
      <>
        <QuestionCard prompt={question.prompt} label={isHost ? `Read out loud · ${label}` : label} />
        <OptionList question={question}>{(i) => own === i && <span className="pq-list__count">Yours</span>}</OptionList>
      </>
    )
  }
  const pick = reveal.picks[player] ?? null
  const right = pick === reveal.answerIndex
  const noAnswer = view.players.filter((id) => reveal.picks[id] === null)
  return (
    <>
      <QuestionCard prompt={question.prompt} label={label} />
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
          total={view.phase === 'review' ? `Total ${pointsText(view.scores[player])}` : undefined}
        />
      ) : (
        <p className="pq-headline" data-testid="pq-answer">
          {optionText(question, reveal.answerIndex)}
        </p>
      )}
      <p className="pq-fact" data-testid="pq-reveal-line">
        {reveal.line}
      </p>
      <OptionList question={question}>{(i) => <PickedBy view={view} question={question} option={i} names={names} withNames={isHost} />}</OptionList>
      {noAnswer.length > 0 && (
        <p className="pq-status" data-testid="pq-no-answer">
          No answer: {isHost ? nameList(noAnswer.map((id) => names[id])) : noAnswer.length}
        </p>
      )}
    </>
  )
}

// ---------- One tiebreaker's result ----------

/** How far a contender's guess was; no guess sorts last. */
function distance(round: TiebreakRoundView, player: PlayerId): number {
  const guess = round.guesses[player]
  return guess === null ? Infinity : Math.abs(guess - round.answer)
}

function TiebreakPage({ view, player, names, round }: PhoneScreenProps & { round: TiebreakRoundView }) {
  const { prompt, unit } = view.tiebreakers[round.tiebreaker]
  const byDistance = [...round.contenders].sort((a, b) => distance(round, a) - distance(round, b))
  return (
    <>
      <TiebreakCard
        prompt={prompt}
        label={`${tiebreakerLabel(round.tiebreaker, view.tiebreakers.length)} · ${nameList(round.contenders.map((id) => names[id]))}`}
      />
      <p className="pq-answer" data-testid="pq-tiebreak-answer">
        <span className="pq-card__label">The answer</span>
        <span className="pq-answer__value">{amountText(round.answer, unit)}</span>
      </p>
      {round.fact && <p className="pq-fact">{round.fact}</p>}
      <ol className="pq-list" aria-label="Guesses, closest first">
        {byDistance.map((id) => {
          const guess = round.guesses[id]
          return (
            <li
              key={id}
              className="pq-list__row"
              data-right={round.closest.includes(id) || undefined}
              data-me={id === player || undefined}
              data-testid={`pq-guess-${id}`}
            >
              <span className="pq-list__text">
                {names[id]}
                {round.closest.includes(id) && guess !== null && <strong className="pq-list__right"> ✓ Closest</strong>}
              </span>
              <span className="pq-list__count">
                {guess === null ? 'No guess' : `${amountText(guess, unit)} (${Math.abs(guess - round.answer).toLocaleString('en-US')} away)`}
              </span>
            </li>
          )
        })}
      </ol>
      <p className="pq-headline" data-testid="pq-tiebreak-outcome">
        {tiebreakOutcome(round, names)}
      </p>
    </>
  )
}

// ---------- Final standings, and the answers to page through ----------

function Over(props: PhoneScreenProps) {
  const { view, player, names, summaryAction } = props
  // The answer page open on this phone; null for the standings.
  const [page, setPage] = useState<number | null>(null)
  const pages = view.questions.length + view.tiebreakRounds.length
  if (page !== null) {
    return (
      <>
        {page < view.questions.length ? (
          <QuestionPage {...props} index={page} />
        ) : (
          <TiebreakPage {...props} round={view.tiebreakRounds[page - view.questions.length]} />
        )}
        <StepNav step={page} steps={pages} onStep={setPage} />
        <button type="button" className="phone-button" data-testid="pq-back-to-standings" onClick={() => setPage(null)}>
          Back to standings
        </button>
      </>
    )
  }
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
      {pages > 0 && (
        <button type="button" className="phone-button phone-button--secondary" data-testid="pq-see-answers" onClick={() => setPage(0)}>
          See the answers
        </button>
      )}
      {summaryAction}
    </>
  )
}

function Progress({ view }: Pick<PhoneScreenProps, 'view'>) {
  let text = ''
  if (view.phase === 'review') text = `${view.reviewIndex + 1} of ${view.questionCount}`
  else if (view.phase === 'tiebreak') text = 'Tiebreaker'
  if (!text) return null
  return (
    <span className="pq-top__round" data-testid="pq-progress">
      {text}
    </span>
  )
}

/** The quiz clock, on screen for as long as the quiz is open, with how far along this phone's player or the room is. */
function Clock({ view, player, isHost, secondsLeft }: Pick<PhoneScreenProps, 'view' | 'player' | 'isHost' | 'secondsLeft'>) {
  return (
    <p className="pq-info" data-testid="pq-info">
      {secondsLeft !== undefined && secondsLeft !== null && (
        <PhoneClock secondsLeft={secondsLeft} testId="pq-clock" text={clockText(secondsLeft)} lowAt={30} />
      )}
      <span role="status" data-testid="pq-answered-count">
        {isHost ? `${view.submitted.length} of ${view.players.length} submitted` : `${view.answered[player] ?? 0} of ${view.questionCount} answered`}
      </span>
    </p>
  )
}

export function PhoneScreen(props: PhoneScreenProps) {
  const { view, isHost } = props
  return (
    <div className="pq-phone" data-host={isHost || undefined}>
      <div className="pq-top">
        <PopQuizTitle />
        <Progress view={view} />
      </div>
      {view.phase === 'quiz' && <Clock {...props} />}
      {view.phase === 'title' && <TitleCard {...props} />}
      {view.phase === 'quiz' && (isHost ? <HostQuiz {...props} /> : <PlayerQuiz {...props} />)}
      {view.phase === 'review' && (
        <>
          <QuestionPage {...props} index={view.reviewIndex} />
          <HostNote mine={props.mine} />
          <HostNext {...props} />
        </>
      )}
      {view.phase === 'tiebreak' && (
        <>
          <TiebreakPage {...props} round={view.tiebreakRounds.at(-1)!} />
          <HostNote mine={props.mine} />
          <HostNext {...props} />
        </>
      )}
      {view.phase === 'over' && <Over {...props} />}
    </div>
  )
}
