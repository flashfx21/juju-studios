// ABOUTME: Pop Quiz practice on one phone, no room or server: the made-up sample quiz against bots, with the real clock.
// ABOUTME: Play it as a player (a Dev box stands in for the host's Next) or as the host reading the questions to four bots.
import { useEffect, useState } from 'react'
import sample from '../../../packs/pop-quiz/sample.json'
import { useHiddenGames } from '../../app/useClosedGames'
import { paceLabels } from '../../engine/pace'
import { seededRandom } from '../../engine/seededRandom'
import { OptionRow } from '../../ui/OptionRow'
import { PhoneFrame } from '../../ui/PhoneFrame'
import { botFor } from '../room/bots'
import type { PlayerId, RulesContext } from '../types'
import type { Quiz } from './checkQuiz'
import { nextLabel } from './format'
import { manifest } from './manifest'
import { ClassNotInSession, PhoneScreen, PopQuizTitle } from './PhoneScreen'
import { privateView, publicView } from './roomViews'
import {
  currentQuestion,
  currentTiebreak,
  DEFAULT_PACE,
  PACE_SECONDS,
  PACES,
  rules,
  secondsFor,
  tiebreakerOf,
  type Pace,
  type PopQuizState,
} from './rules'
import '../../ui/PhoneForm.css'
import '../../ui/PlaytestDev.css'

const QUIZ = sample as Quiz
const YOU = 'you'
/** Sharp bots always know the answer, so a perfect score ties with them and the tiebreaker gets played. */
const BOTS: PlayerId[] = ['bot-sharp-1', 'bot-sharp-2', 'bot-casual-1', 'bot-casual-2']
const NAMES: Record<PlayerId, string> = { [YOU]: 'You', ...Object.fromEntries(BOTS.map((id) => [id, botFor(id)!.look.name])) }
const PACE_NAMES = paceLabels(PACE_SECONDS.normal)

type Role = 'player' | 'host'
const ROLES: readonly Role[] = ['player', 'host']
const ROLE_NAMES: Record<Role, string> = { player: 'A player', host: 'The host' }

/** Earliest and latest a bot answers, as a share of the clock. */
const BOT_ANSWER_SHARE: [number, number] = [0.15, 0.6]
const TICK_MS = 250

interface Game {
  state: PopQuizState
  /** When the open question or tiebreaker closes; null while the game waits for the host. */
  deadline: number | null
  /** Counts games on this page, so each one's bots answer at their own moments. */
  number: number
}

function context(): RulesContext {
  return { now: Date.now(), random: Math.random }
}

/** Where a game is, for telling a move within a question from a move on to the next thing. */
function stage(state: PopQuizState): string {
  return `${state.phase}-${state.questionIndex}-${state.tiebreaks.length}`
}

/** The game after a move, with a fresh clock when the move opened a new question or tiebreaker. */
function moved(game: Game, state: PopQuizState): Game {
  if (state === game.state) return game
  if (stage(state) === stage(game.state)) return { ...game, state }
  const seconds = secondsFor(state)
  return { ...game, state, deadline: seconds === null ? null : Date.now() + seconds * 1000 }
}

/** A bot's answer to what is open: sharp bots are right (and close in a tiebreaker), casual ones guess. */
function botAnswer(state: PopQuizState, bot: PlayerId, random: () => number): PopQuizState {
  const sharp = botFor(bot)!.skill === 'sharp'
  if (state.phase === 'question') {
    const { answerIndex } = currentQuestion(state)
    const option = sharp || random() < 0.5 ? answerIndex : (answerIndex + 1 + Math.floor(random() * 3)) % 4
    return rules.onInput(state, bot, { type: 'pick', option }, context())
  }
  const { answer } = tiebreakerOf(state, currentTiebreak(state)!)
  const spread = sharp ? 0.1 : 0.5
  const value = Math.max(0, Math.round(answer * (1 + spread * (random() * 2 - 1))))
  return rules.onInput(state, bot, { type: 'guess', value }, context())
}

/** One tick of the clock: bots whose moment has come answer, and time running out closes the question. */
function tick(game: Game, now: number): Game {
  const { state, deadline } = game
  const seconds = secondsFor(state)
  if (seconds === null || deadline === null) return game
  const round = currentTiebreak(state)
  const waiting =
    state.phase === 'question'
      ? BOTS.filter((id) => state.players.includes(id) && !(id in state.picks[state.questionIndex]))
      : BOTS.filter((id) => round!.contenders.includes(id) && !(id in round!.guesses))
  let next = state
  for (const bot of waiting) {
    const random = seededRandom(`${game.number}-${stage(state)}-${bot}`)
    const [earliest, latest] = BOT_ANSWER_SHARE
    const answerAt = deadline - seconds * 1000 * (1 - earliest - (latest - earliest) * random())
    if (now >= answerAt && stage(next) === stage(state)) next = botAnswer(next, bot, random)
  }
  if (stage(next) === stage(state) && now >= deadline) next = rules.onTimer(next, context())
  return moved(game, next)
}

export function Playtest() {
  const hidden = useHiddenGames()
  const [game, setGame] = useState<Game | null>(null)
  const [role, setRole] = useState<Role>('player')
  const [pace, setPace] = useState<Pace>(DEFAULT_PACE)
  const [now, setNow] = useState(() => Date.now())
  const [played, setPlayed] = useState(0)
  const running = game !== null

  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => {
      const time = Date.now()
      setNow(time)
      setGame((current) => current && tick(current, time))
    }, TICK_MS)
    return () => clearInterval(timer)
  }, [running])

  if (hidden.has(manifest.id)) {
    return (
      <PhoneFrame label="Pop Quiz practice" cardTag="Playtest">
        <ClassNotInSession />
      </PhoneFrame>
    )
  }

  function start() {
    const players = role === 'host' ? BOTS : [YOU, ...BOTS.slice(0, 3)]
    setNow(Date.now())
    setGame({ state: rules.setup(players, { pace, quiz: QUIZ }, context()), deadline: null, number: played })
    setPlayed(played + 1)
  }
  const apply = (change: (state: PopQuizState) => PopQuizState) => setGame((current) => current && moved(current, change(current.state)))
  const next = () => apply((state) => (secondsFor(state) === null ? rules.onTimer(state, context()) : state))

  if (!game) {
    return (
      <PhoneFrame label="Pop Quiz practice" cardTag="Playtest">
        <PopQuizTitle />
        <p className="cue-card__text">
          Practice on this phone with a made-up quiz of {QUIZ.questions.length} questions, against bots. Two of the bots never miss, so the game ends
          in a tiebreaker when you host, and when you play and get every question right.
        </p>
        <OptionRow label="Play as" options={ROLES} names={ROLE_NAMES} value={role} onChoose={setRole} />
        <OptionRow label="Pace" options={PACES} names={PACE_NAMES} value={pace} onChoose={setPace} />
        <button type="button" className="phone-button" data-testid="pq-start" onClick={start}>
          Start
        </button>
        <p className="preview-note">Practice: nothing is saved, and the real quiz is not used.</p>
      </PhoneFrame>
    )
  }

  const { state, deadline } = game
  const isHost = role === 'host'
  const me = isHost ? 'host' : YOU
  const view = publicView(state)
  return (
    <PhoneFrame label="Pop Quiz practice" cardTag="Playtest" fit>
      <PhoneScreen
        view={view}
        mine={privateView(state, me, isHost)}
        player={me}
        names={NAMES}
        isHost={isHost}
        secondsLeft={deadline === null ? null : Math.max(0, Math.ceil((deadline - now) / 1000))}
        onPick={(option) => apply((current) => rules.onInput(current, YOU, { type: 'pick', option }, context()))}
        onGuess={(value) => apply((current) => rules.onInput(current, YOU, { type: 'guess', value }, context()))}
        onNext={next}
        summaryAction={
          <button type="button" className="phone-button" data-testid="pq-play-again" onClick={() => setGame(null)}>
            Play again
          </button>
        }
      />
      {!isHost && deadline === null && state.phase !== 'over' && (
        <section className="playtest-dev" aria-label="Playtest controls">
          <h2 className="playtest-dev__heading">Dev</h2>
          <div className="playtest-dev__buttons">
            <button type="button" className="playtest-dev__button" data-testid="pq-dev-next" onClick={next}>
              Host taps {nextLabel(view)}
            </button>
          </div>
        </section>
      )}
    </PhoneFrame>
  )
}
