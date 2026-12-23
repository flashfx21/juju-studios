// ABOUTME: Pop Quiz on the TV: the quiz's title card, the clock and who is how far while everyone answers on their phone,
// ABOUTME: then each question as the host shows it, with who picked what and the scores, tiebreakers, and the final standings.
import type { ReactNode } from 'react'
import { placeText } from '../../engine/numberText'
import { FitHeight } from '../room/FitHeight'
import { PlayerDot } from '../room/RoomPage'
import type { PlayerLook } from '../room/usePlayerLooks'
import type { PlayerId } from '../types'
import { OPTION_LETTERS } from './checkQuiz'
import { amountText, clockText, nameList, standings, tiebreakerLabel, tiebreakOutcome } from './format'
import type { PublicView, QuestionView } from './roomViews'
import '../../ui/TvGame.css'
import './TvScreen.css'

interface TvScreenProps {
  /** The room's public view: no answer or picks until the host shows them. */
  view: PublicView
  looks: Record<PlayerId, PlayerLook>
  /** The host, who runs the quiz without playing; shown apart from the players. */
  host?: PlayerLook
  /** Seconds left for the quiz, or null when nothing is timed. */
  secondsLeft: number | null
}

function namesOf(looks: Record<PlayerId, PlayerLook>): Record<PlayerId, string> {
  return Object.fromEntries(Object.entries(looks).map(([id, look]) => [id, look.name]))
}

function HostLine({ host }: Pick<TvScreenProps, 'host'>) {
  if (!host) return null
  return (
    <p className="pq-tv-host" data-testid="pq-tv-host">
      <span className="tv-label">Host</span>
      <PlayerDot look={host} size={30} />
      <span className="pq-tv-host__name">{host.name}</span>
    </p>
  )
}

/** A side column: its heading, a list that shrinks to fit ten players, and the host at the foot. */
function Side({ label, host, children }: { label: string; host?: PlayerLook; children: ReactNode }) {
  return (
    <div className="pq-tv__side">
      <span className="tv-label">{label}</span>
      <FitHeight size="rest">{children}</FitHeight>
      <HostLine host={host} />
    </div>
  )
}

/** Players down the side with a word for each: "✓ In" or a score. */
function People({
  ids,
  looks,
  label,
  state,
  testId,
}: {
  ids: readonly PlayerId[]
  looks: Record<PlayerId, PlayerLook>
  label: string
  state: (id: PlayerId) => { text: string; dim?: boolean }
  testId: string
}) {
  return (
    <ul className="pq-tv-people" aria-label={label}>
      {ids.map((id) => {
        const { text, dim } = state(id)
        return (
          <li key={id} className="pq-tv-person" data-dim={dim || undefined} data-testid={`${testId}-${id}`}>
            <PlayerDot look={looks[id]} size={34} />
            <span className="pq-tv-person__name">{looks[id]?.name}</span>
            <span className="pq-tv-person__state">{text}</span>
          </li>
        )
      })}
    </ul>
  )
}

// ---------- Title card ----------

function TitleCard({ view, looks, host }: TvScreenProps) {
  return (
    <div className="pq-tv" data-testid="pq-tv-title">
      <div className="pq-tv__main pq-tv__main--centered">
        <span className="tv-label">Tonight's quiz</span>
        <p className="pq-tv-title">{view.title}</p>
        <p className="pq-tv-hint">
          {view.questionCount} {view.questionCount === 1 ? 'question' : 'questions'} · answer on your phone, in your own order · 1 point for every right answer
        </p>
      </div>
      <Side label={`Players · ${view.players.length}`} host={host}>
        <People ids={view.players} looks={looks} label="Players" state={() => ({ text: '' })} testId="pq-tv-player" />
      </Side>
    </div>
  )
}

// ---------- The quiz, while everyone answers ----------

function Quiz({ view, looks, host, secondsLeft }: TvScreenProps) {
  return (
    <div className="pq-tv" data-testid="pq-tv-quiz">
      <div className="pq-tv__main pq-tv__main--centered">
        <span className="tv-label">Time left</span>
        <p className="tv-tote pq-tv-time" role="timer" data-testid="pq-tv-clock">
          {secondsLeft === null ? '' : clockText(secondsLeft)}
        </p>
        <p className="pq-tv-hint">Answer on your phone · your questions are in your own order · tap Submit quiz when you are done</p>
      </div>
      <Side label={`Submitted · ${view.submitted.length} of ${view.players.length}`} host={host}>
        <People
          ids={view.players}
          looks={looks}
          label="Who has answered how many"
          state={(id) => (view.submitted.includes(id) ? { text: '✓ Submitted' } : { text: `${view.answered[id]} of ${view.questionCount}`, dim: true })}
          testId="pq-tv-progress"
        />
      </Side>
    </div>
  )
}

// ---------- A question and its answer ----------

function Options({ view, question, looks }: Pick<TvScreenProps, 'view' | 'looks'> & { question: QuestionView }) {
  const reveal = question.reveal
  return (
    <ol className="pq-tv-options" aria-label="The four choices">
      {question.options.map((option, i) => {
        const pickers = reveal ? view.players.filter((id) => reveal.picks[id] === i) : []
        const right = reveal?.answerIndex === i
        return (
          <li
            key={option}
            className="pq-tv-option"
            data-right={right || undefined}
            data-wrong={(reveal && !right) || undefined}
            data-testid={`pq-tv-option-${i}`}
          >
            <span className="pq-tv-option__letter">{OPTION_LETTERS[i]}</span>
            <span className="pq-tv-option__body">
              <span className="pq-tv-option__text">
                {option}
                {right && <strong className="pq-tv-option__right"> ✓ Right</strong>}
              </span>
              {reveal && (
                <span className="pq-tv-option__pickers" data-testid={`pq-tv-pickers-${i}`}>
                  <span className="pq-tv-option__count">{pickers.length}</span>
                  {pickers.map((id) => (
                    <PlayerDot key={id} look={looks[id]} size={26} />
                  ))}
                  <span className="visually-hidden">{pickers.map((id) => looks[id]?.name).join(', ')}</span>
                </span>
              )}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/** The question the host is showing: as asked, then with the right answer, who picked what and the scores so far. */
function Review({ view, looks, host }: TvScreenProps) {
  const question = view.questions[view.reviewIndex]
  const reveal = question.reveal
  const byScore = [...view.players].sort((a, b) => view.scores[b] - view.scores[a])
  return (
    <div className="pq-tv" data-testid={reveal ? 'pq-tv-reveal' : 'pq-tv-question'}>
      <div className="pq-tv__main">
        <FitHeight size="fill" align="center">
          <div className={reveal ? 'pq-tv-ask pq-tv-ask--reveal' : 'pq-tv-ask'}>
            <p className="pq-tv-prompt" data-testid="pq-tv-prompt">
              {question.prompt}
            </p>
            <Options view={view} question={question} looks={looks} />
            {reveal && (
              <p className="pq-tv-fact" data-testid="pq-tv-reveal-line">
                {reveal.line}
              </p>
            )}
          </div>
        </FitHeight>
      </div>
      <Side label="Scores" host={host}>
        <People
          ids={byScore}
          looks={looks}
          label="Scores"
          state={(id) =>
            reveal
              ? { text: `${reveal.picks[id] === reveal.answerIndex ? '+1' : '+0'} · ${view.scores[id]}`, dim: reveal.picks[id] !== reveal.answerIndex }
              : { text: String(view.scores[id]) }
          }
          testId="pq-tv-score"
        />
      </Side>
    </div>
  )
}

// ---------- Tiebreakers ----------

function Tiebreak({ view, looks, host }: TvScreenProps) {
  const round = view.tiebreakRounds.at(-1)!
  const { prompt, unit } = view.tiebreakers[round.tiebreaker]
  const names = namesOf(looks)
  const away = (id: PlayerId) => (round.guesses[id] === null ? Infinity : Math.abs(round.guesses[id]! - round.answer))
  const byDistance = [...round.contenders].sort((a, b) => away(a) - away(b))
  return (
    <div className="pq-tv" data-testid="pq-tv-tiebreak">
      <div className="pq-tv__main pq-tv__main--centered">
        <span className="tv-label">
          {tiebreakerLabel(round.tiebreaker, view.tiebreakers.length)} · {nameList(round.contenders.map((id) => names[id]))} · closest guess wins
        </span>
        <p className="pq-tv-hint">{prompt}</p>
        <span className="tv-label">The answer</span>
        <p className="pq-tv-title" data-testid="pq-tv-tiebreak-answer">
          {amountText(round.answer, unit)}
        </p>
        {round.fact && <p className="pq-tv-fact">{round.fact}</p>}
        <p className="pq-tv-outcome" data-testid="pq-tv-tiebreak-outcome">
          {tiebreakOutcome(round, names)}
        </p>
      </div>
      <Side label="Guesses" host={host}>
        <People
          ids={byDistance}
          looks={looks}
          label="Guesses, closest first"
          state={(id) => {
            const guess = round.guesses[id]
            const closest = round.closest.includes(id) && guess !== null
            return { text: guess === null ? 'No guess' : `${closest ? '✓ ' : ''}${amountText(guess, unit)}`, dim: !closest }
          }}
          testId="pq-tv-guess"
        />
      </Side>
    </div>
  )
}

// ---------- Final standings ----------

function Final({ view, looks, host }: TvScreenProps) {
  return (
    <div className="pq-tv-final">
      <FitHeight size="rest" align="center">
        <ol className="pq-tv-standings" aria-label="Final standings" data-testid="pq-tv-standings">
          {standings(view.order!).map(({ player, rank, tied }) => (
            <li key={player} className="pq-tv-standings__row" data-top={rank === 1 || undefined}>
              <span className="pq-tv-standings__place">{tied ? `Tied ${placeText(rank)}` : placeText(rank)}</span>
              <PlayerDot look={looks[player]} size={40} />
              <span className="pq-tv-standings__name">{looks[player]?.name}</span>
              <span className="pq-tv-standings__points">{view.scores[player]}</span>
            </li>
          ))}
        </ol>
      </FitHeight>
      <HostLine host={host} />
    </div>
  )
}

export function TvScreen(props: TvScreenProps) {
  const { view } = props
  let body: ReactNode
  if (view.phase === 'title') body = <TitleCard {...props} />
  else if (view.phase === 'quiz') body = <Quiz {...props} />
  else if (view.phase === 'review') body = <Review key={view.reviewIndex} {...props} />
  else if (view.phase === 'tiebreak') body = <Tiebreak {...props} />
  else body = <Final {...props} />
  return <div className="pq-tv-body">{body}</div>
}
