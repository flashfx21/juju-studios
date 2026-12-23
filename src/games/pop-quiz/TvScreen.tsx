// ABOUTME: Pop Quiz on the TV: the quiz's title card, each question with its four lettered choices and who has answered,
// ABOUTME: the reveal with who picked what and the scores, tiebreakers for first place, and the final standings.
import type { ReactNode } from 'react'
import { placeText } from '../../engine/numberText'
import { FitHeight } from '../room/FitHeight'
import { PlayerDot } from '../room/RoomPage'
import type { PlayerLook } from '../room/usePlayerLooks'
import type { PlayerId } from '../types'
import { OPTION_LETTERS } from './checkQuiz'
import { amountText, standings, tiebreakOutcome } from './format'
import type { PublicView } from './roomViews'
import '../../ui/TvGame.css'
import './TvScreen.css'

interface TvScreenProps {
  /** The room's public view: no answer or picks until the reveal. */
  view: PublicView
  looks: Record<PlayerId, PlayerLook>
  /** The host, who runs the quiz without playing; shown apart from the players. */
  host?: PlayerLook
  /** Seconds left to answer, or null when nothing is timed. */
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

function Clock({ secondsLeft }: Pick<TvScreenProps, 'secondsLeft'>) {
  if (secondsLeft === null) return null
  return (
    <span className="tv-tote pq-tv-clock" role="timer" data-testid="pq-tv-clock">
      {secondsLeft}
    </span>
  )
}

/** A side column: its heading, a list that shrinks to fit ten players, and the host at the foot. */
function Side({ label, clock, host, children }: { label: string; clock?: ReactNode; host?: PlayerLook; children: ReactNode }) {
  return (
    <div className="pq-tv__side">
      {clock}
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
          {view.questionCount} {view.questionCount === 1 ? 'question' : 'questions'} · four choices each · 1 point for every right answer
        </p>
      </div>
      <Side label={`Players · ${view.players.length}`} host={host}>
        <People ids={view.players} looks={looks} label="Players" state={() => ({ text: '' })} testId="pq-tv-player" />
      </Side>
    </div>
  )
}

// ---------- A question and its reveal ----------

function Options({ view, looks }: Pick<TvScreenProps, 'view' | 'looks'>) {
  const question = view.question!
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

function Question({ view, looks, host, secondsLeft }: TvScreenProps) {
  const question = view.question!
  return (
    <div className="pq-tv" data-testid="pq-tv-question">
      <div className="pq-tv__main">
        <FitHeight size="fill" align="center">
          <div className="pq-tv-ask">
            <p className="pq-tv-prompt" data-testid="pq-tv-prompt">
              {question.prompt}
            </p>
            <Options view={view} looks={looks} />
          </div>
        </FitHeight>
      </div>
      <Side label={`Answered · ${question.answered.length} of ${view.players.length}`} clock={<Clock secondsLeft={secondsLeft} />} host={host}>
        <People
          ids={view.players}
          looks={looks}
          label="Who has answered"
          state={(id) => (question.answered.includes(id) ? { text: '✓ In' } : { text: '…', dim: true })}
          testId="pq-tv-answered"
        />
      </Side>
    </div>
  )
}

function Reveal({ view, looks, host }: TvScreenProps) {
  const question = view.question!
  const reveal = question.reveal!
  const byScore = [...view.players].sort((a, b) => view.scores[b] - view.scores[a])
  return (
    <div className="pq-tv" data-testid="pq-tv-reveal">
      <div className="pq-tv__main">
        <FitHeight size="fill" align="center">
          <div className="pq-tv-ask pq-tv-ask--reveal">
            <p className="pq-tv-prompt">{question.prompt}</p>
            <Options view={view} looks={looks} />
            <p className="pq-tv-fact" data-testid="pq-tv-reveal-line">
              {reveal.line}
            </p>
          </div>
        </FitHeight>
      </div>
      <Side label="Scores" host={host}>
        <People
          ids={byScore}
          looks={looks}
          label="Scores"
          state={(id) => ({
            text: `${reveal.picks[id] === reveal.answerIndex ? '+1' : '+0'} · ${view.scores[id]}`,
            dim: reveal.picks[id] !== reveal.answerIndex,
          })}
          testId="pq-tv-score"
        />
      </Side>
    </div>
  )
}

// ---------- Tiebreakers ----------

function Tiebreak({ view, looks, host, secondsLeft }: TvScreenProps) {
  const tiebreak = view.tiebreak!
  return (
    <div className="pq-tv" data-testid="pq-tv-tiebreak">
      <div className="pq-tv__main pq-tv__main--centered">
        <span className="tv-label">Tied for first · closest guess wins, over or under</span>
        <p className="pq-tv-prompt pq-tv-prompt--big">{tiebreak.prompt}</p>
        <p className="pq-tv-hint">{tiebreak.unit ? `Answer in ${tiebreak.unit}` : 'Answer with a number'} · only the tied players guess</p>
      </div>
      <Side label={`Guessed · ${tiebreak.guessed.length} of ${tiebreak.contenders.length}`} clock={<Clock secondsLeft={secondsLeft} />} host={host}>
        <People
          ids={tiebreak.contenders}
          looks={looks}
          label="Who has guessed"
          state={(id) => (tiebreak.guessed.includes(id) ? { text: '✓ In' } : { text: '…', dim: true })}
          testId="pq-tv-guessed"
        />
      </Side>
    </div>
  )
}

function TiebreakReveal({ view, looks, host }: TvScreenProps) {
  const tiebreak = view.tiebreak!
  const result = tiebreak.result!
  const away = (id: PlayerId) => (result.guesses[id] === null ? Infinity : Math.abs(result.guesses[id]! - result.answer))
  const byDistance = [...tiebreak.contenders].sort((a, b) => away(a) - away(b))
  return (
    <div className="pq-tv" data-testid="pq-tv-tiebreak-reveal">
      <div className="pq-tv__main pq-tv__main--centered">
        <p className="pq-tv-hint">{tiebreak.prompt}</p>
        <span className="tv-label">The answer</span>
        <p className="pq-tv-title" data-testid="pq-tv-tiebreak-answer">
          {amountText(result.answer, tiebreak.unit)}
        </p>
        {result.fact && <p className="pq-tv-fact">{result.fact}</p>}
        <p className="pq-tv-outcome" data-testid="pq-tv-tiebreak-outcome">
          {tiebreakOutcome(tiebreak, namesOf(looks))}
        </p>
      </div>
      <Side label="Guesses" host={host}>
        <People
          ids={byDistance}
          looks={looks}
          label="Guesses, closest first"
          state={(id) => {
            const guess = result.guesses[id]
            const closest = result.closest.includes(id) && guess !== null
            return { text: guess === null ? 'No guess' : `${closest ? '✓ ' : ''}${amountText(guess, tiebreak.unit)}`, dim: !closest }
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
  else if (view.phase === 'question') body = <Question key={view.questionIndex} {...props} />
  else if (view.phase === 'reveal') body = <Reveal key={view.questionIndex} {...props} />
  else if (view.phase === 'tiebreak') body = <Tiebreak {...props} />
  else if (view.phase === 'tiebreak-reveal') body = <TiebreakReveal {...props} />
  else body = <Final {...props} />
  return <div className="pq-tv-body">{body}</div>
}
