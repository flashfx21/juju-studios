// ABOUTME: Dibs on a player's phone: the category, the letter drop and the race (Taken and wrong-letter bounces), the review
// ABOUTME: with challenges (and their reasons in Civilized), the votes with who has voted which way so far, the verdicts, the round's points with the host's Next, and the final standings.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import type { PlayerId } from '../types'
import { PhoneClock } from '../room/PhoneClock'
import { RoundSummary } from '../room/RoundSummary'
import {
  canDealAgain,
  CHALLENGE_REASONS,
  challengesLeft,
  challengesMade,
  currentChallenge,
  currentRound,
  failedChallengeCost,
  fitsLetter,
  MAX_ANSWER_LENGTH,
  nearDuplicateOf,
  rules,
  roundNet,
  totals,
  votersFor,
  type Claim,
  type DibsInput,
  type DibsState,
  type Round,
} from './rules'
import { MenuItems } from '../../ui/FrameMenu'
import { Key, LetterKeyboard } from '../../ui/LetterKeyboard'
import '../../ui/PhoneForm.css'
import { bounceText, challengersText, REASON_NAMES, reasonText, secondsAt, verdictText, voteSides, votesInText } from './format'
import './PhoneScreen.css'
import { manifest } from './manifest'

interface PhoneScreenProps {
  state: DibsState
  player: PlayerId
  /** Display names by player id. */
  names: Record<PlayerId, string>
  /** The host's phone gets Deal again during the race and Next at the scores. */
  isHost: boolean
  /** Seconds left in the timed step. Null or missing when nothing is timed. */
  secondsLeft?: number | null
  onInput: (input: DibsInput) => void
  onDealAgain: () => void
  onNext: () => void
  /** Shown under the final standings, such as Play again. */
  summaryAction?: ReactNode
}


export function DibsTitle() {
  return (
    <div className="phone-top">
      <span className="phone-top__logo" aria-hidden="true">
        {manifest.title}
      </span>
      <h1 className="phone-top__title">{manifest.title}</h1>
    </div>
  )
}

function CategoryCard({ round }: { round: Round }) {
  return (
    <div className="cue-card db-category" data-testid="db-category">
      <p className="db-category__label">Category</p>
      <p className="db-category__name">{round.category.name}</p>
      {round.letter ? (
        <p className="db-letter" data-testid="db-letter" aria-label={`Letter ${round.letter}`}>
          {round.letter}
        </p>
      ) : (
        <p className="db-letter db-letter--coming" data-testid="db-letter-coming">
          Letter coming
        </p>
      )}
    </div>
  )
}

/** People still racing, for "Waiting for 3 players". */
function stillRacing(state: DibsState): number {
  const round = currentRound(state)
  return state.players.filter((id) => !round.out.includes(id) && !round.claims.some((c) => c.player === id)).length
}

function waitingText(count: number): string {
  return count === 0 ? 'Everyone is in' : `Waiting for ${count} ${count === 1 ? 'player' : 'players'}`
}

/** Characters a physical keyboard may type into an answer; the on-screen keyboard types letters, spaces, apostrophes and hyphens. */
const TYPABLE = /^[a-z0-9 '&.-]$/i

interface AnswerEntryProps {
  round: Round
  player: PlayerId
  onInput: (input: DibsInput) => void
}

/**
 * The message line with I'm out beside it (two taps, well away from the keys), the answer as typed, and the on-screen keyboard with Space
 * and Submit. A physical keyboard types too. Wrong letters are caught here; Taken comes back from the host.
 */
function AnswerEntry({ round, player, onInput }: AnswerEntryProps) {
  const [typed, setTyped] = useState('')
  const [sent, setSent] = useState('')
  const [error, setError] = useState('')
  // I'm out asks for a second tap; typing anything takes the question back.
  const [leaving, setLeaving] = useState(false)
  const note = round.notes[player]
  const noteShown = note && note.text === sent && sent === typed.trim() ? note : undefined
  const checking = sent !== '' && sent === typed.trim() && !noteShown

  function add(text: string) {
    setError('')
    setLeaving(false)
    setTyped((current) => (current + text).slice(0, MAX_ANSWER_LENGTH))
  }

  /** On-screen letters start each word with a capital, as a phone keyboard would. */
  function addLetter(letter: string) {
    setError('')
    setLeaving(false)
    setTyped((current) => (current + (/(^|[ -])$/.test(current) ? letter.toUpperCase() : letter)).slice(0, MAX_ANSWER_LENGTH))
  }

  function remove() {
    setError('')
    setLeaving(false)
    setTyped((current) => current.slice(0, -1))
  }

  function submit() {
    const answer = typed.trim()
    if (!answer) {
      setError('Type an answer.')
      return
    }
    if (!fitsLetter(answer, round.letter)) {
      setError(`Must start with ${round.letter}`)
      return
    }
    setError('')
    setSent(answer)
    onInput({ type: 'answer', text: answer })
  }

  // A physical keyboard types too (laptops, tablets with keyboards). Space and Enter on a focused button press the button.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      const onButton = event.target instanceof HTMLButtonElement
      if (event.target instanceof HTMLInputElement || (onButton && (event.key === ' ' || event.key === 'Enter'))) return
      if (event.key === 'Enter') {
        event.preventDefault()
        submit()
      } else if (event.key === 'Backspace') {
        event.preventDefault()
        remove()
      } else if (TYPABLE.test(event.key)) {
        event.preventDefault()
        add(event.key)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const message = error || (noteShown?.kind === 'taken' ? 'TAKEN, try another' : noteShown ? `Must start with ${round.letter}` : '')
  return (
    <div className="db-entry">
      <div className="db-entry__bar">
        <p className="db-entry__message" role="status" data-kind={noteShown?.kind ?? (error ? 'error' : undefined)} data-testid="db-answer-message">
          {message || (checking ? 'Checking' : '')}
        </p>
        <button
          type="button"
          className="db-entry__out"
          data-asking={leaving || undefined}
          data-testid="db-out"
          onClick={() => (leaving ? onInput({ type: 'out' }) : setLeaving(true))}
          onBlur={() => setLeaving(false)}
        >
          {leaving ? "Tap again: I'm out" : "No answer? I'm out"}
        </button>
      </div>
      <p className="db-typed" data-empty={typed === '' || undefined} data-testid="db-answer">
        <span className="visually-hidden">Your answer: </span>
        {typed || 'Type your answer'}
        <span className="db-typed__caret" aria-hidden="true" />
      </p>
      <LetterKeyboard testIdPrefix="db" onLetter={addLetter} onDelete={remove}>
        <Key label="'" ariaLabel="Apostrophe" testId="db-key-apostrophe" onPress={() => add("'")} />
        <Key label="-" ariaLabel="Hyphen" testId="db-key-hyphen" onPress={() => add('-')} />
        <Key label="Space" kind="space" testId="db-key-space" onPress={() => add(' ')} />
        <Key label="Submit" kind="primary" pressOn="release" testId="db-submit" onPress={submit} />
      </LetterKeyboard>
    </div>
  )
}

function Race({ state, player, isHost, onInput, onDealAgain }: PhoneScreenProps) {
  const round = currentRound(state)
  const claim = round.claims.find((c) => c.player === player)
  const out = round.out.includes(player)
  return (
    <div className="db-race">
      <div className="cue-card db-race__card" data-testid="db-category">
        <p className="db-race__letter" data-testid="db-letter" aria-label={`Letter ${round.letter}`}>
          {round.letter}
        </p>
        <div className="db-race__category">
          <p className="db-category__label">Category</p>
          <p className="db-race__name">{round.category.name}</p>
        </div>
      </div>
      {round.dealtAgain > 0 && (
        <p className="db-status" data-testid="db-dealt-again">
          New letter. This round still counts once.
        </p>
      )}
      {claim || out ? (
        <>
          <p className="db-headline" data-testid="db-locked">
            {claim ? `Locked in: ${claim.text}` : "You're out this round"}
          </p>
          <p className="db-status" role="status">
            {waitingText(stillRacing(state))}
          </p>
          <button type="button" className="phone-button phone-button--secondary" data-testid="db-unlock" onClick={() => onInput({ type: 'unlock' })}>
            {claim ? 'Change answer' : 'Back in'}
          </button>
          {claim && <p className="db-status">Changing gives up your place in line: a new answer gets a new time.</p>}
        </>
      ) : (
        <AnswerEntry key={`${state.roundIndex}-${round.dealtAgain}`} round={round} player={player} onInput={onInput} />
      )}
      {isHost && canDealAgain(state) && (
        <MenuItems>
          <button type="button" data-testid="db-deal-again" onClick={onDealAgain}>
            Deal again (new letter)
          </button>
        </MenuItems>
      )}
    </div>
  )
}

interface AnswerLinesProps {
  round: Round
  claim: Claim
  names: Record<PlayerId, string>
  /** The cell's state in a word: Challenge, Challenged or Yours. */
  tag: string
}

/** One answer's cell at review: the answer, its author beside the cell's tag, and a line with its time and callouts. */
function AnswerLines({ round, claim, names, tag }: AnswerLinesProps) {
  const near = nearDuplicateOf(round, claim)
  const challenge = round.challenges.find((c) => c.author === claim.player)
  // What matters most to a challenger comes first: a short cell cuts the line off at its end.
  const notes = [
    ...(challenge ? [`Challenged by ${challengersText(challenge, names)}`] : []),
    ...(near ? [`? close to ${near.text}`] : []),
    ...bounceText(round, claim, names).map((line) => `Dibs! ${line}`),
    secondsAt(claim.at),
  ]
  return (
    <>
      <span className="db-answers__text">{claim.text}</span>
      <span className="db-answers__meta">
        <span className="db-answers__who">{names[claim.player]}</span>
        <span className="db-answers__tag">{tag}</span>
      </span>
      <span className="db-answers__note" data-testid={`db-note-${claim.player}`}>
        {notes.join(' · ')}
      </span>
    </>
  )
}

/** Players with no answer this round, shown as a dash after the answers. */
function NoAnswers({ state, names }: { state: DibsState; names: Record<PlayerId, string> }) {
  const round = currentRound(state)
  const missing = state.players.filter((id) => !round.claims.some((c) => c.player === id))
  if (missing.length === 0) return null
  return (
    <p className="db-status" data-testid="db-no-answers">
      No answer: {missing.map((id) => names[id]).join(', ')}
    </p>
  )
}

/** "Tap an answer to challenge it. 2 left this game. A failed challenge costs 2 points.", in the mode's own words. */
function challengesLeftText(state: DibsState, player: PlayerId): string {
  const left = challengesLeft(state, player)
  const cost = failedChallengeCost(state.settings)
  const costs = `A failed challenge costs ${cost} ${cost === 1 ? 'point' : 'points'}.`
  if (state.settings.challenges === 'chaos') return left > 0 ? `Tap an answer to challenge it. ${left} left. ${costs}` : 'Challenge used. Tap it again to take it back.'
  if (left > 0) return `Tap an answer to challenge it. ${left} left this game. ${costs}`
  return challengesMade(currentRound(state), player) > 0 ? 'No challenges left this game. Tap a challenged answer to take it back.' : 'No challenges left this game.'
}

/** Answers in one column before the list takes a second, so ten answers are five rows. */
const ROWS_PER_COLUMN = 5

function Review({ state, player, names, onInput }: PhoneScreenProps) {
  const round = currentRound(state)
  const civilized = state.settings.challenges !== 'chaos'
  const done = round.done.includes(player)
  const left = challengesLeft(state, player)
  // Civilized: the answer whose reasons are open. Tapping a reason sends the challenge.
  const [picking, setPicking] = useState<PlayerId | null>(null)
  const challengedByMe = (author: PlayerId) => round.challenges.some((c) => c.author === author && c.challengers.includes(player))
  const canChallenge = !done && left > 0
  const pickingClaim = civilized && canChallenge ? round.claims.find((claim) => claim.player === picking && !challengedByMe(picking)) : undefined
  const columns = round.claims.length > ROWS_PER_COLUMN ? 2 : 1
  const rows = Math.ceil(round.claims.length / columns)
  return (
    <>
      {/* Every answer stays on screen: the rows share the list's height, so nothing waits below a scroll. */}
      <ol
        className="db-answers"
        aria-label="Answers in the order they were claimed"
        style={{ '--db-columns': columns, '--db-rows': rows } as CSSProperties}
        data-columns={columns}
        data-testid="db-answers"
      >
        {round.claims.map((claim) => {
          const mine = claim.player === player
          const challenged = challengedByMe(claim.player)
          const blocked = !challenged && !canChallenge
          const open = pickingClaim?.player === claim.player
          return (
            <li key={claim.player} className="db-answers__row" data-testid={`db-answer-${claim.player}`}>
              {mine ? (
                <span className="db-answers__cell" data-mine="true">
                  <AnswerLines round={round} claim={claim} names={names} tag="Yours" />
                </span>
              ) : (
                <button
                  type="button"
                  className="db-answers__cell"
                  aria-pressed={challenged}
                  aria-expanded={civilized && !challenged ? open : undefined}
                  aria-disabled={blocked ? 'true' : undefined}
                  aria-label={`${challenged ? 'Take back challenge on' : 'Challenge'} ${claim.text}, ${names[claim.player]}'s answer`}
                  data-testid={`db-challenge-${claim.player}`}
                  onClick={() => {
                    if (done) return
                    if (challenged) onInput({ type: 'withdraw', author: claim.player })
                    else if (blocked) return
                    else if (civilized) setPicking(open ? null : claim.player)
                    else onInput({ type: 'challenge', author: claim.player })
                  }}
                >
                  <AnswerLines round={round} claim={claim} names={names} tag={challenged ? 'Challenged' : 'Challenge'} />
                </button>
              )}
            </li>
          )
        })}
      </ol>
      <NoAnswers state={state} names={names} />
      {pickingClaim ? (
        <div className="db-reasons" role="group" aria-label={`Why challenge ${pickingClaim.text}?`} data-testid={`db-reasons-${pickingClaim.player}`}>
          <p className="db-reasons__ask">Why challenge {pickingClaim.text}?</p>
          <button type="button" className="db-reasons__button db-reasons__button--back" data-testid="db-reasons-back" onClick={() => setPicking(null)}>
            Never mind
          </button>
          {CHALLENGE_REASONS.map((reason) => (
            <button
              key={reason}
              type="button"
              className="db-reasons__button"
              data-testid={`db-reason-${pickingClaim.player}-${reason}`}
              onClick={() => {
                setPicking(null)
                onInput({ type: 'challenge', author: pickingClaim.player, reason })
              }}
            >
              {REASON_NAMES[reason]}
            </button>
          ))}
        </div>
      ) : done ? (
        <p className="db-status" role="status" data-testid="db-done-waiting">
          Done. {round.done.length} of {state.players.length} done
        </p>
      ) : (
        <>
          <p className="db-status" data-testid="db-challenges-left">
            {challengesLeftText(state, player)}
          </p>
          <button type="button" className="phone-button" data-testid="db-done" onClick={() => onInput({ type: 'done' })}>
            Done
          </button>
        </>
      )}
    </>
  )
}

function ChallengeCard({ state, names }: { state: DibsState; names: Record<PlayerId, string> }) {
  const round = currentRound(state)
  const challenge = currentChallenge(state)!
  const claim = round.claims.find((c) => c.player === challenge.author)!
  return (
    <div className="cue-card db-challenge" data-testid="db-challenge-card">
      <p className="db-category__label">
        Challenge {round.voteIndex + 1} of {round.challenges.length}
      </p>
      <p className="db-challenge__answer">{claim.text}</p>
      <p className="db-challenge__who">
        {names[challenge.author]}'s answer, challenged by {challengersText(challenge, names)}
      </p>
      <p className="db-challenge__category">
        {round.category.name}: {round.letter}
      </p>
    </div>
  )
}

/** Who voted Valid and who voted Not valid, by name; while the vote is open, who is still to vote as well. */
function VoteNames({ state, names, open = false }: { state: DibsState; names: Record<PlayerId, string>; open?: boolean }) {
  const challenge = currentChallenge(state)!
  const sides = voteSides(challenge, votersFor(state, challenge))
  const listed = (ids: PlayerId[]) => (ids.length ? ids.map((id) => names[id]).join(', ') : 'nobody')
  return (
    <ul className="db-votes" aria-label={open ? 'Votes so far' : 'How everyone voted'} data-testid="db-vote-names">
      <li data-testid="db-voted-valid">Valid: {listed(sides.valid)}</li>
      <li data-testid="db-voted-not-valid">Not valid: {listed(sides.notValid)}</li>
      {open && sides.waiting.length > 0 && <li data-testid="db-still-voting">Still voting: {listed(sides.waiting)}</li>}
    </ul>
  )
}

function VoteScreen({ state, player, names, onInput }: PhoneScreenProps) {
  const challenge = currentChallenge(state)!
  const voters = votersFor(state, challenge)
  const mine = challenge.votes[player]
  return (
    <>
      <ChallengeCard state={state} names={names} />
      {challenge.author === player && (
        <p className="db-headline" data-testid="db-being-challenged">
          Your answer is being challenged
        </p>
      )}
      <p className="db-status" role="status" data-testid="db-votes-in">
        {votesInText(challenge, voters)}
      </p>
      <VoteNames state={state} names={names} open />
      {voters.includes(player) &&
        (mine === 'valid' || mine === 'not-valid' ? (
          <p className="db-headline" data-testid="db-vote-in">
            Vote in: {mine === 'valid' ? 'Valid' : 'Not valid'}
          </p>
        ) : (
          <div className="db-vote">
            {state.players.length === 2 && challenge.author === player && (
              <p className="db-status">With 2 players you vote too. A tie keeps your answer.</p>
            )}
            <button type="button" className="phone-button" data-testid="db-vote-valid" onClick={() => onInput({ type: 'vote', vote: 'valid' })}>
              Valid
            </button>
            <button
              type="button"
              className="phone-button phone-button--secondary"
              data-testid="db-vote-not-valid"
              onClick={() => onInput({ type: 'vote', vote: 'not-valid' })}
            >
              Not valid
            </button>
          </div>
        ))}
      <p className="db-status">
        {state.settings.challenges !== 'chaos' && (
          <strong className="db-vote__rule" data-testid="db-spelling">
            Spelling doesn't count.{' '}
          </strong>
        )}
        A tie keeps the answer.
      </p>
    </>
  )
}

function Verdict({ state, names }: PhoneScreenProps) {
  const challenge = currentChallenge(state)!
  const kept = challenge.outcome === 'valid'
  return (
    <>
      <ChallengeCard state={state} names={names} />
      <p className="db-stamp" data-kept={kept ? 'true' : undefined} role="status" data-testid="db-verdict">
        {kept ? 'Valid' : 'Not valid'}
      </p>
      <VoteNames state={state} names={names} />
      <p className="db-status" data-testid="db-verdict-effect">
        {verdictText(challenge, state.settings, names)}
      </p>
    </>
  )
}


function Scores({ state, player, names, isHost, onNext }: PhoneScreenProps) {
  const round = currentRound(state)
  const results = round.results!
  const scores = totals(state)
  const order = [...state.players].sort((a, b) => scores[b].points - scores[a].points)
  const last = state.roundIndex + 1 >= state.rounds.length
  return (
    <>
      <RoundSummary
        testId="db-my-result"
        mine={{ label: 'Your answer', value: results[player].answer ?? 'No answer', note: reasonText(results[player]) }}
        earned={roundNet(results[player]) >= 0 ? `+${roundNet(results[player])}` : String(roundNet(results[player]))}
        earnedLabel="Round points"
        total={`Total ${scores[player].points} ${scores[player].points === 1 ? 'point' : 'points'}`}
      />
      <table className="db-table" data-testid="db-table">
        <caption className="visually-hidden">Round {state.roundIndex + 1} points and totals</caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="visually-hidden">Player</span>
            </th>
            <th scope="col">Answer</th>
            <th scope="col" className="db-table__num">
              Round
            </th>
            <th scope="col" className="db-table__num db-table__total">
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {order.map((id) => {
            const result = results[id]
            const net = roundNet(result)
            return (
              <tr key={id} data-me={id === player ? 'true' : undefined} data-testid={`db-score-${id}`}>
                <th scope="row" className="db-table__name">
                  {names[id]}
                </th>
                <td>
                  <span className="db-table__answer" data-out={result.valid ? undefined : 'true'}>
                    {result.answer ?? '-'}
                  </span>
                  <span className="db-table__how">{reasonText(result)}</span>
                </td>
                <td className="db-table__num">{net >= 0 ? `+${net}` : net}</td>
                <td className="db-table__num db-table__total" data-testid={`db-total-${id}`}>
                  {scores[id].points}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {isHost ? (
        <button type="button" className="phone-button" data-testid="db-next" onClick={onNext}>
          {last ? 'Final standings' : 'Next round'}
        </button>
      ) : (
        <p className="db-status" role="status">
          Waiting for the host
        </p>
      )}
    </>
  )
}

/** 1 plus everyone in better places, so two tied for 1st are followed by 3rd. */
function rankOf(places: PlayerId[][], index: number): number {
  return 1 + places.slice(0, index).reduce((sum, place) => sum + place.length, 0)
}

/** "Tied on 31. KaliBear wins on round wins, 4 to 3", when the winner was decided by round wins. */
function tieText(state: DibsState, names: Record<PlayerId, string>): string | null {
  const [first, second] = rules.finishingOrder(state)
  if (!first || !second || first.length > 1) return null
  const scores = totals(state)
  const [a, b] = [scores[first[0]], scores[second[0]]]
  if (a.points !== b.points) return null
  return `Tied on ${a.points}. ${names[first[0]]} wins on round wins, ${a.roundWins} to ${b.roundWins}.`
}

function Final({ state, player, names, summaryAction }: PhoneScreenProps) {
  const scores = totals(state)
  const places = rules.finishingOrder(state)
  const tie = tieText(state, names)
  return (
    <>
      <p className="db-headline">Final standings</p>
      {tie && (
        <p className="db-status" data-testid="db-tie">
          {tie}
        </p>
      )}
      <ol className="db-list" aria-label="Final standings">
        {places.map((place, i) =>
          place.map((id) => (
            <li key={id} className="db-list__row" data-me={id === player ? 'true' : undefined} data-testid={`db-standing-${id}`}>
              <span className="db-list__place">{place.length > 1 ? `=${rankOf(places, i)}` : rankOf(places, i)}</span>
              <span className="db-list__name">{names[id]}</span>
              <span className="db-list__points">{scores[id].points}</span>
            </li>
          )),
        )}
      </ol>
      {summaryAction}
    </>
  )
}

const STEP_NAMES: Partial<Record<DibsState['phase'], string>> = {
  category: 'Get ready',
  race: 'Race',
  review: 'Challenges',
  vote: 'Vote',
  verdict: 'Verdict',
  scores: 'Scores',
}

/** The step's name beside the clock. At review it is the category and letter instead, so the answers get the room a headline would take. */
function Info({ state, secondsLeft }: Pick<PhoneScreenProps, 'state' | 'secondsLeft'>) {
  const round = currentRound(state)
  return (
    <p className="db-info" data-testid="db-info">
      <span className="db-info__step">{state.phase === 'review' ? `${round.category.name}: ${round.letter}` : STEP_NAMES[state.phase]}</span>
      {secondsLeft !== undefined && secondsLeft !== null && (
        <PhoneClock secondsLeft={secondsLeft} testId="db-clock" lowAt={5} />
      )}
    </p>
  )
}

export function PhoneScreen(props: PhoneScreenProps) {
  const { state } = props
  const over = state.phase === 'over'
  return (
    <div className="db-phone" data-phase={state.phase}>
      <div className="db-top">
        <DibsTitle />
        {!over && (
          <span className="db-top__round" data-testid="db-round">
            Round {state.roundIndex + 1} of {state.rounds.length}
          </span>
        )}
      </div>
      {!over && <Info state={state} secondsLeft={props.secondsLeft} />}
      {state.phase === 'category' && <CategoryCard round={currentRound(state)} />}
      {state.phase === 'race' && <Race {...props} />}
      {state.phase === 'review' && <Review {...props} />}
      {state.phase === 'vote' && <VoteScreen {...props} />}
      {state.phase === 'verdict' && <Verdict {...props} />}
      {state.phase === 'scores' && <Scores {...props} />}
      {over && <Final {...props} />}
    </div>
  )
}
