// ABOUTME: Dial It In on a player's phone: the spectrum card, the secret target for the clue giver,
// ABOUTME: a safe-style dial (with typing as a backup) for guessers, the round reveal and the final standings.
import { useState, type FormEvent, type ReactNode } from 'react'
import { Field } from '../../ui/TextField'
import type { PlayerId } from '../types'
import { RoundSummary } from '../room/RoundSummary'
import { GuessDial } from './GuessDial'
import {
  currentRound,
  guessersFor,
  isLockedIn,
  rules,
  totalScores,
  type DialItInState,
  type Round,
} from './rules'
import '../../ui/PhoneForm.css'
import './PhoneScreen.css'

interface PhoneScreenProps {
  state: DialItInState
  player: PlayerId
  /** Display names by player id. */
  names: Record<PlayerId, string>
  onGuess: (value: number) => void
  /** Takes a locked-in guess back while the round is still open, so it can change. */
  onUnlock: () => void
  /** Shown under the final standings, such as the playtest's Play again button. */
  summaryAction?: ReactNode
  /** Shown under a round's reveal, such as the room host's Next round. */
  revealAction?: ReactNode
  /** Shown while guessing, above the spectrum, such as a room's countdown. */
  guessingNote?: ReactNode
  /** This round's clue when the phone knows it, such as a bot's clue in solo play. People say theirs out loud. */
  clue?: string
}

function pointsText(points: number): string {
  return `${points} ${points === 1 ? 'point' : 'points'}`
}

export function DialItInTitle() {
  return (
    <div className="phone-top">
      <span className="phone-top__logo" aria-hidden="true">
        Dial It In
      </span>
      <h1 className="phone-top__title">Dial It In</h1>
    </div>
  )
}

interface SpectrumProps {
  round: Round
  range: number
  /** Numbers to mark on the dial, each with a short name for screen readers. */
  marks: { value: number; kind: 'target' | 'guess'; label: string }[]
}

/**
 * The card's two opposites, each beside the number at its end of the dial (1 on the left, the range on the right), with the
 * dial between them. With nothing to mark yet (a guesser before locking in) the dial is left out: short phones need the room.
 */
function Spectrum({ round, range, marks }: SpectrumProps) {
  return (
    <div className="dii-spectrum" data-testid="dii-spectrum">
      <div className="dii-spectrum__ends">
        <span className="dii-spectrum__end">
          <span className="dii-spectrum__number">1</span>
          <span data-testid="dii-left">{round.card.left}</span>
        </span>
        <span className="dii-spectrum__end dii-spectrum__end--right">
          <span data-testid="dii-right">{round.card.right}</span>
          <span className="dii-spectrum__number">{range}</span>
        </span>
      </div>
      {marks.length > 0 && (
        <>
          <div className="dii-spectrum__dial" aria-hidden="true">
            {marks.map((mark) => (
              <span
                key={mark.kind}
                className={`dii-spectrum__mark dii-spectrum__mark--${mark.kind}`}
                style={{ left: `${((mark.value - 1) / (range - 1)) * 100}%` }}
              />
            ))}
          </div>
          <p className="visually-hidden">{marks.map((mark) => `${mark.label}: ${mark.value}`).join('. ')}</p>
        </>
      )}
    </div>
  )
}

interface GuessFormProps {
  range: number
  /** The guess to start from, such as the one being changed; the middle of the dial without one. */
  start?: number
  onGuess: (value: number) => void
}

/** The typed text as a guess, or null if it isn't a whole number from 1 to range. */
function readGuess(typed: string, range: number): number | null {
  const value = Number(typed.trim())
  return typed.trim() !== '' && Number.isInteger(value) && value >= 1 && value <= range ? value : null
}

/** The dial and the typed box always show the same guess. */
function GuessForm({ range, start = Math.round(range / 2), onGuess }: GuessFormProps) {
  const [dialed, setDialed] = useState(start)
  const [typed, setTyped] = useState(String(start))
  const [error, setError] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    const value = readGuess(typed, range)
    if (value === null) {
      setError(`Enter a whole number from 1 to ${range}.`)
      return
    }
    onGuess(value)
  }

  return (
    <form className="dii-guess" noValidate onSubmit={submit}>
      <GuessDial
        value={dialed}
        range={range}
        label={`Dial your guess, 1 to ${range}`}
        onChange={(value) => {
          setDialed(value)
          setTyped(String(value))
          setError('')
        }}
      />
      <div className="dii-guess__row">
        {/* Inside a cue card, like every shared field: the field takes its text color from the card. */}
        <div className="cue-card dii-guess__typed">
          <Field id="dii-guess" label={`Or type 1 to ${range}`} error={error}>
            <div className="field__box">
              <input
                id="dii-guess"
                className="field__input dii-guess__input"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                value={typed}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'dii-guess-error' : undefined}
                data-testid="dii-guess-input"
                onChange={(event) => {
                  setTyped(event.target.value)
                  setError('')
                  const value = readGuess(event.target.value, range)
                  if (value !== null) setDialed(value)
                }}
              />
            </div>
          </Field>
        </div>
        <button type="submit" className="phone-button dii-guess__lock" data-testid="dii-lock-in">
          Lock in
        </button>
      </div>
    </form>
  )
}

/** The clue as the clue giver said it. */
function SpokenClue({ name, clue }: { name: string; clue: string }) {
  return (
    <div className="cue-card dii-clue" data-testid="dii-clue">
      <p className="cue-card__label">{name} says</p>
      <p className="dii-clue__text">"{clue}"</p>
    </div>
  )
}

function Guessing({ state, player, names, onGuess, onUnlock, clue }: PhoneScreenProps) {
  const round = currentRound(state)
  const guessers = guessersFor(state, round)
  const lockedIn = guessers.filter((guesser) => isLockedIn(round, guesser)).length
  const waiting = `${lockedIn} of ${guessers.length} locked in`

  if (player === round.clueGiver) {
    return (
      <>
        <p className="dii-role" data-testid="dii-role">
          You give the clue
        </p>
        <Spectrum round={round} range={state.range} marks={[{ value: round.target, kind: 'target', label: 'Target' }]} />
        <div className="dii-target">
          <span className="dii-target__label">Secret target</span>
          <span className="dii-target__value" data-testid="dii-target">
            {round.target}
          </span>
        </div>
        <p className="dii-hint">Say a clue out loud that lands near {round.target}. Don't say the number.</p>
        <p className="dii-status" role="status" data-testid="dii-status">
          {waiting}
        </p>
      </>
    )
  }

  const myGuess = round.guesses[player]
  const locked = isLockedIn(round, player)
  return (
    <>
      <p className="dii-role" data-testid="dii-role">
        {names[round.clueGiver]} gives the clue
      </p>
      {clue && <SpokenClue name={names[round.clueGiver]} clue={clue} />}
      <Spectrum
        round={round}
        range={state.range}
        marks={locked && myGuess !== undefined ? [{ value: myGuess, kind: 'guess', label: 'Your guess' }] : []}
      />
      {locked ? (
        <>
          <p className="dii-locked" data-testid="dii-locked">
            Locked in: {myGuess}
          </p>
          <p className="dii-status" role="status" data-testid="dii-status">
            {waiting}
          </p>
          <button type="button" className="phone-button phone-button--secondary" data-testid="dii-unlock" onClick={onUnlock}>
            Change guess
          </button>
        </>
      ) : (
        <>
          {myGuess !== undefined && (
            <p className="dii-status" role="status" data-testid="dii-changing">
              Your guess stays {myGuess} unless you lock in a new one.
            </p>
          )}
          <GuessForm key={`${state.roundIndex}-${myGuess}`} range={state.range} start={myGuess} onGuess={onGuess} />
        </>
      )}
    </>
  )
}

function Reveal({ state, player, names, revealAction, clue }: PhoneScreenProps) {
  const round = currentRound(state)
  const myGuess = round.guesses[player]
  const marks: SpectrumProps['marks'] = [{ value: round.target, kind: 'target', label: 'Target' }]
  if (myGuess !== undefined) marks.push({ value: myGuess, kind: 'guess', label: 'Your guess' })

  const gaveClue = player === round.clueGiver
  const totals = totalScores(state)

  return (
    <>
      {clue && <SpokenClue name={names[round.clueGiver]} clue={clue} />}
      <Spectrum round={round} range={state.range} marks={marks} />
      <RoundSummary
        testId="dii-reveal"
        answer={{ label: 'Target', value: String(round.target) }}
        mine={
          gaveClue
            ? undefined
            : {
                label: 'Your guess',
                value: myGuess === undefined ? 'No guess' : String(myGuess),
                note: myGuess === undefined ? undefined : `${Math.abs(myGuess - round.target)} away`,
              }
        }
        earned={gaveClue ? '-' : `+${round.points[player]}`}
        earnedLabel={gaveClue ? 'You gave the clue' : 'Round points'}
        total={`Total ${pointsText(totals[player])}`}
      />
      <p className="dii-list__head" aria-hidden="true">
        <span>Player</span>
        <span>Guess</span>
        <span>Round</span>
        <span>Total</span>
      </p>
      <ul className="dii-list" aria-label="This round's guesses, points and totals">
        {guessersFor(state, round).map((guesser) => (
          <li key={guesser} className="dii-list__row" data-me={guesser === player || undefined} data-testid={`dii-round-${guesser}`}>
            <span>
              {names[guesser]}
              {guesser === player && <span className="visually-hidden"> (you)</span>}
            </span>
            <span>{round.guesses[guesser] ?? 'None'}</span>
            <span>+{round.points[guesser]}</span>
            <span className="dii-list__total">{totals[guesser]}</span>
          </li>
        ))}
        <li className="dii-list__row" data-me={gaveClue || undefined} data-testid={`dii-round-${round.clueGiver}`}>
          <span>
            {names[round.clueGiver]}
            {gaveClue && <span className="visually-hidden"> (you)</span>}
          </span>
          <span className="dii-list__clue">Gave the clue</span>
          <span className="dii-list__total">{totals[round.clueGiver]}</span>
        </li>
      </ul>
      {revealAction}
    </>
  )
}

function Standings({ state, names, summaryAction }: PhoneScreenProps) {
  const totals = totalScores(state)
  const places = rules.finishingOrder(state)
  /** 1 plus everyone in better places, so two tied for 1st are followed by 3rd. */
  const rankOf = (index: number) => 1 + places.slice(0, index).reduce((sum, place) => sum + place.length, 0)
  return (
    <>
      <p className="dii-role">Final standings</p>
      <ol className="dii-list" aria-label="Final standings">
        {places.map((place, i) =>
          place.map((player) => (
            <li key={player} className="dii-list__row" data-testid={`dii-final-${player}`}>
              <span>
                {place.length > 1 ? `Tied ${rankOf(i)}` : rankOf(i)}. {names[player]}
              </span>
              <span>{pointsText(totals[player])}</span>
            </li>
          )),
        )}
      </ol>
      {summaryAction}
    </>
  )
}

export function PhoneScreen(props: PhoneScreenProps) {
  const { state } = props
  return (
    <div className="dii-phone" data-phase={state.phase}>
      <div className="dii-top">
        <DialItInTitle />
        {state.phase !== 'over' && (
          <span className="dii-top__round" data-testid="dii-round">
            Round {state.roundIndex + 1} of {state.rounds.length}
          </span>
        )}
      </div>
      {state.phase === 'guessing' && props.guessingNote}
      {state.phase === 'guessing' && <Guessing {...props} />}
      {state.phase === 'reveal' && <Reveal {...props} />}
      {state.phase === 'over' && <Standings {...props} />}
    </div>
  )
}
