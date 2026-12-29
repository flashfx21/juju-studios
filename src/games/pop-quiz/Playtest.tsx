// ABOUTME: Pop Quiz practice on one phone, no room or server: the made-up sample quiz against bots, with the real clock.
// ABOUTME: Play it as a player (a Dev box stands in for the host) or as the host, watching four bots and showing the answers.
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
import { DEFAULT_PACE, PACE_SECONDS, PACES, rules, secondsFor, type Pace, type PopQuizState } from './rules'
import '../../ui/PhoneForm.css'
import '../../ui/PlaytestDev.css'

const QUIZ = sample as Quiz
const YOU = 'you'
/** Sharp bots always know the answer, so a perfect score ties with them and the tiebreaker gets shown. */
const BOTS: PlayerId[] = ['bot-sharp-1', 'bot-sharp-2', 'bot-casual-1', 'bot-casual-2']
const NAMES: Record<PlayerId, string> = { [YOU]: 'You', ...Object.fromEntries(BOTS.map((id) => [id, botFor(id)!.look.name])) }
const PACE_NAMES = paceLabels(PACE_SECONDS)

type Role = 'player' | 'host'
const ROLES: readonly Role[] = ['player', 'host']
const ROLE_NAMES: Record<Role, string> = { player: 'A player', host: 'The host' }

/** The shortest and longest a bot takes over each step of the quiz, in seconds; each bot keeps its own speed. */
const BOT_STEP_SECONDS: [number, number] = [3, 7]
const TICK_MS = 250

interface Game {
  state: PopQuizState
  /** When the quiz opened and when it closes; null while the game waits for the host. */
  clock: { opened: number; closes: number } | null
  /** Counts games on this page, so each one's bots play their own way. */
  number: number
}

function context(): RulesContext {
  return { now: Date.now(), random: Math.random }
}

/** The game after a move, with a fresh clock when the move opened the quiz and none once it closed. */
function moved(game: Game, state: PopQuizState): Game {
  if (state === game.state) return game
  if (state.phase === game.state.phase) return { ...game, state }
  const seconds = secondsFor(state)
  const now = Date.now()
  return { ...game, state, clock: seconds === null ? null : { opened: now, closes: now + seconds * 1000 } }
}

/**
 * A bot's next step through the quiz: its next question in its own order (sharp bots are right, casual ones guess),
 * then the tiebreakers (sharp bots are close), then Submit.
 */
function botStep(state: PopQuizState, bot: PlayerId, random: () => number): PopQuizState {
  const sharp = botFor(bot)!.skill === 'sharp'
  const question = state.orders[bot].find((index) => !(bot in state.picks[index]))
  if (question !== undefined) {
    const { answerIndex } = state.quiz.questions[question]
    const option = sharp || random() < 0.5 ? answerIndex : (answerIndex + 1 + Math.floor(random() * 3)) % 4
    return rules.onInput(state, bot, { type: 'pick', question, option }, context())
  }
  const tiebreaker = state.guesses.findIndex((round) => !(bot in round))
  if (tiebreaker >= 0) {
    const { answer } = state.quiz.tiebreakers[tiebreaker]
    const spread = sharp ? 0.1 : 0.5
    const value = Math.max(0, Math.round(answer * (1 + spread * (random() * 2 - 1))))
    return rules.onInput(state, bot, { type: 'guess', tiebreaker, value }, context())
  }
  return rules.onInput(state, bot, { type: 'submit' }, context())
}

/** One tick of the clock: each bot whose next step has come takes it, and time running out closes the quiz. */
function tick(game: Game, now: number): Game {
  const { clock } = game
  let state = game.state
  if (state.phase !== 'quiz' || clock === null) return game
  for (const bot of BOTS) {
    if (state.phase !== 'quiz' || !state.players.includes(bot) || state.submitted.includes(bot)) continue
    const taken = state.picks.filter((question) => bot in question).length + state.guesses.filter((round) => bot in round).length
    const [fastest, slowest] = BOT_STEP_SECONDS
    const pace = fastest + (slowest - fastest) * seededRandom(`${game.number}-${bot}`)()
    if (now - clock.opened >= (taken + 1) * pace * 1000) state = botStep(state, bot, seededRandom(`${game.number}-${bot}-${taken}`))
  }
  if (state.phase === 'quiz' && now >= clock.closes) state = rules.onTimer(state, context())
  return moved(game, state)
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
      <PhoneFrame label={`${manifest.title} practice`} cardTag="Playtest">
        <ClassNotInSession />
      </PhoneFrame>
    )
  }

  function start() {
    const players = role === 'host' ? BOTS : [YOU, ...BOTS.slice(0, 3)]
    setNow(Date.now())
    setGame({ state: rules.setup(players, { pace, quiz: QUIZ }, context()), clock: null, number: played })
    setPlayed(played + 1)
  }
  const apply = (change: (state: PopQuizState) => PopQuizState) => setGame((current) => current && moved(current, change(current.state)))
  const next = () => apply((state) => (state.phase === 'quiz' ? state : rules.onTimer(state, context())))
  const endQuiz = () => apply((state) => (state.phase === 'quiz' ? rules.onTimer(state, context()) : state))

  if (!game) {
    return (
      <PhoneFrame label={`${manifest.title} practice`} cardTag="Playtest">
        <PopQuizTitle />
        <p className="cue-card__text">
          Practice on this phone with a made-up quiz of {QUIZ.questions.length} questions, against bots. The bots take about half a minute. Two of
          them never miss, so the game ends in a tiebreaker when you host, and when you play and get every question right.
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

  const { state, clock } = game
  const isHost = role === 'host'
  const me = isHost ? 'host' : YOU
  const view = publicView(state)
  return (
    <PhoneFrame label={`${manifest.title} practice`} cardTag="Playtest" fit>
      <PhoneScreen
        view={view}
        mine={privateView(state, me, isHost)}
        player={me}
        names={NAMES}
        isHost={isHost}
        secondsLeft={clock === null ? null : Math.max(0, Math.ceil((clock.closes - now) / 1000))}
        onPick={(question, option) => apply((current) => rules.onInput(current, YOU, { type: 'pick', question, option }, context()))}
        onGuess={(tiebreaker, value) => apply((current) => rules.onInput(current, YOU, { type: 'guess', tiebreaker, value }, context()))}
        onSubmit={() => apply((current) => rules.onInput(current, YOU, { type: 'submit' }, context()))}
        onNext={next}
        onEndQuiz={endQuiz}
        summaryAction={
          <button type="button" className="phone-button" data-testid="pq-play-again" onClick={() => setGame(null)}>
            Play again
          </button>
        }
      />
      {!isHost && state.phase !== 'over' && (
        <section className="playtest-dev" aria-label="Playtest controls">
          <h2 className="playtest-dev__heading">Dev</h2>
          <div className="playtest-dev__buttons">
            {state.phase === 'quiz' ? (
              <button type="button" className="playtest-dev__button" data-testid="pq-dev-end-quiz" onClick={endQuiz}>
                Host ends the quiz
              </button>
            ) : (
              <button type="button" className="playtest-dev__button" data-testid="pq-dev-next" onClick={next}>
                Host taps {nextLabel(view)}
              </button>
            )}
          </div>
        </section>
      )}
    </PhoneFrame>
  )
}
