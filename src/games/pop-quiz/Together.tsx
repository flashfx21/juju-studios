// ABOUTME: Pop Quiz on phones through a room: everyone but the host takes the quiz on their own phone, then the host shows the answers.
// ABOUTME: The host's phone runs the game and holds the quiz; the room gets a view with no answers until the host shows each one.
import { useEffect, useRef, useState } from 'react'
import { usePopQuizSwitch } from '../../app/useClosedGames'
import { useMe } from '../../app/useMe'
import { popQuizOpen, readQuiz } from '../../engine/net/popQuiz'
import {
  clearPlay,
  playerIds,
  readHostGame,
  sendInput,
  startPlay,
  takeInputs,
  watchPlayerView,
  writeHostGame,
  writePlay,
  writePlayerView,
  type Room,
} from '../../engine/net/rooms'
import { paceLabels } from '../../engine/pace'
import { rememberedRoom } from '../../engine/rememberedRoom'
import { OptionRow } from '../../ui/OptionRow'
import { PhoneFrame } from '../../ui/PhoneFrame'
import { EndGameEarly } from '../room/EndGameEarly'
import { BackToLobby, PracticeNote, RoomPage, WaitingRoom, type RoomScreenProps } from '../room/RoomPage'
import { isPractice, saveFinishedGame } from '../room/saveFinishedGame'
import { usePlayerLooks } from '../room/usePlayerLooks'
import { useSecondsLeft } from '../room/useSecondsLeft'
import type { PlayerId, RulesContext } from '../types'
import { checkQuiz, type Quiz } from './checkQuiz'
import { manifest } from './manifest'
import { ClassNotInSession, PhoneScreen, PopQuizTitle } from './PhoneScreen'
import { isCurrent, privateView, publicView, type PrivateView, type PublicView } from './roomViews'
import {
  DEFAULT_PACE,
  DEFAULT_TIEBREAKERS,
  endNow,
  PACE_SECONDS,
  PACES,
  rules,
  secondsFor,
  TIEBREAKER_COUNTS,
  type Pace,
  type PopQuizInput,
  type PopQuizState,
  type TiebreakerCount,
} from './rules'

const PACE_NAMES = paceLabels(PACE_SECONDS)
const TIEBREAKER_NAMES: Record<TiebreakerCount, string> = { 1: '1', 2: '2', 3: '3' }

/** Moves sent to the host: a pick, a guess or Submit from a player, or Next, End quiz and End game from the host. */
type RoomInput = PopQuizInput | { type: 'next' } | { type: 'end-quiz' } | { type: 'end-game' }

function context(): RulesContext {
  return { now: Date.now(), random: Math.random }
}

/** The quiz has the pace's clock; everything else waits for the host's Next. */
function deadlineFor(state: PopQuizState, now: number): number | null {
  const seconds = secondsFor(state)
  return seconds === null ? null : now + seconds * 1000
}

export function Together() {
  const settings = usePopQuizSwitch()
  const open = popQuizOpen(settings)
  // A phone with no room to go back to has nothing to show while the game is switched off.
  if (!open && rememberedRoom(manifest.id) === '') {
    return (
      <PhoneFrame label={manifest.title} cardTag="Solo play">
        {settings !== null && <ClassNotInSession />}
      </PhoneFrame>
    )
  }
  return (
    <RoomPage
      gameId={manifest.id}
      gameName={manifest.title}
      Title={PopQuizTitle}
      intro="Everyone but the host takes the quiz on their own phone, then the host shows the answers. Start a room and read out the code."
      hostPlays={false}
    >
      {(props) => (
        <>
          {props.isHost && props.room.play && <HostRunner room={props.room} />}
          {props.room.play ? (
            <Game {...props} />
          ) : settings === null ? null : open ? (
            <PopQuizWaitingRoom {...props} active={settings.active} />
          ) : (
            <>
              <ClassNotInSession />
              <BackToLobby room={props.room} isHost={props.isHost} />
            </>
          )}
        </>
      )}
    </RoomPage>
  )
}

/** The quiz the host picked, read and checked; a line of plain English when it can't be played. */
async function pickedQuiz(id: string): Promise<{ quiz: Quiz } | { problem: string }> {
  let saved: unknown
  try {
    saved = await readQuiz(id)
  } catch (error) {
    console.error('Reading the quiz failed', error)
    return { problem: "Couldn't read the quiz. Check you're online and try again." }
  }
  if (saved === null) return { problem: "That quiz isn't saved any more. Pick one on the Admin page." }
  const check = checkQuiz(saved)
  return check.ok ? { quiz: check.quiz } : { problem: `That quiz has a problem: ${check.errors[0]}` }
}

const NO_QUIZZES: string[] = []

/** The titles of these quizzes by id, for the host's pick. Only an admin can read them; until one is read, its id stands in. */
function useQuizTitles(ids: string[]): Record<string, string> {
  const [titles, setTitles] = useState<Record<string, string>>({})
  const wanted = ids.join(' ')
  useEffect(() => {
    let stopped = false
    for (const id of wanted === '' ? [] : wanted.split(' ')) {
      readQuiz(id)
        .then((saved) => {
          const title = (saved as { title?: unknown } | null)?.title
          if (!stopped && typeof title === 'string' && title !== '') setTitles((known) => ({ ...known, [id]: title }))
        })
        .catch((error) => console.error('Reading a quiz title failed', error))
    }
    return () => {
      stopped = true
    }
  }, [wanted])
  return Object.fromEntries(ids.map((id) => [id, titles[id] ?? id]))
}

function PopQuizWaitingRoom({ room, isHost, active }: RoomScreenProps & { active: string[] }) {
  const me = useMe()
  const isAdmin = me.kind === 'signed-in' && me.isAdmin
  const [pace, setPace] = useState<Pace>(DEFAULT_PACE)
  const [tiebreakers, setTiebreakers] = useState<TiebreakerCount>(DEFAULT_TIEBREAKERS)
  const [problem, setProblem] = useState('')
  const [starting, setStarting] = useState(false)
  // With more than one active quiz the host picks; a pick that is switched off meanwhile falls back to the first one.
  const [picked, setPicked] = useState(active[0])
  const quizId = active.includes(picked) ? picked : active[0]
  const titles = useQuizTitles(isAdmin && active.length > 1 ? active : NO_QUIZZES)
  const playerCount = playerIds(room).length - 1

  async function start(players: PlayerId[]) {
    if (starting) return
    setStarting(true)
    setProblem('')
    const found = await pickedQuiz(quizId)
    if ('problem' in found) {
      setProblem(found.problem)
      setStarting(false)
      return
    }
    const state = rules.setup(players, { pace, quiz: found.quiz, tiebreakers }, context())
    await publish(room, state, deadlineFor(state, Date.now()), true)
  }

  let blocked: string | undefined
  if (!isAdmin) blocked = `${manifest.title} needs an admin as the host, because the host holds the answers.`
  else if (playerCount > manifest.players.max)
    blocked = `${manifest.title} takes up to ${manifest.players.max} players, not counting you. ${playerCount} are in the room.`

  return (
    <WaitingRoom
      room={room}
      isHost={isHost}
      Title={PopQuizTitle}
      minPlayers={manifest.players.min}
      bots={false}
      hostPlays={false}
      blocked={
        blocked && (
          <p className="room-status" role="status" data-testid="pq-blocked">
            {blocked}
          </p>
        )
      }
      onStart={(players) => void start(players)}
      settings={
        <>
          {isAdmin && active.length > 1 && <OptionRow label="Quiz" options={active} names={titles} value={quizId} onChoose={setPicked} />}
          <OptionRow label="Pace" options={PACES} names={PACE_NAMES} value={pace} onChoose={setPace} />
          <OptionRow label="Tiebreakers" options={TIEBREAKER_COUNTS} names={TIEBREAKER_NAMES} value={tiebreakers} onChoose={setTiebreakers} />
          <PracticeNote room={room} hostPlays={false} />
          {problem && (
            <p className="preview-note" role="alert" data-testid="pq-start-problem">
              {problem}
            </p>
          )}
        </>
      }
    />
  )
}

/**
 * Host only: saves the full game, quiz and all, where only the host can read it; gives each player their own order and
 * answers back and the host their note; and puts the answer-free view in the room for every phone and the TV.
 * `starting` stamps a new game's start; a finished game is saved.
 */
async function publish(room: Room, state: PopQuizState, deadline: number | null, starting = false): Promise<void> {
  await writeHostGame(room.code, state)
  for (const player of state.players) await writePlayerView(room.code, player, privateView(state, player, false))
  await writePlayerView(room.code, room.host, privateView(state, room.host, true))
  await (starting ? startPlay : writePlay)(room.code, publicView(state), deadline)
  if (rules.isOver(state) && !isPractice(state.players)) saveFinishedGame(room, manifest.id, rules.finishingOrder(state))
}

function Game({ room, self, isHost }: RoomScreenProps) {
  const view = JSON.parse(room.play!.state) as PublicView
  // Undefined until this phone's own view has loaded.
  const [mine, setMine] = useState<PrivateView | null | undefined>(undefined)
  useEffect(() => watchPlayerView(room.code, self.uid, (own) => setMine(own as PrivateView | null)), [room.code, self.uid])
  const looks = usePlayerLooks(room, view.players)
  const names = Object.fromEntries(view.players.map((id) => [id, looks[id]?.name ?? 'Player']))
  const secondsLeft = useSecondsLeft(view.phase === 'quiz' ? room.play!.deadline : null)
  const send = (input: RoomInput) => void sendInput(room.code, self.uid, input)

  if (!isHost && !view.players.includes(self.uid)) {
    return (
      <>
        <PopQuizTitle />
        <p className="cue-card__text">This game started before you joined. You'll be in the next one.</p>
      </>
    )
  }

  return (
    <>
      {isHost && view.phase !== 'over' && <EndGameEarly room={room} onSave={() => send({ type: 'end-game' })} />}
      <PhoneScreen
        view={view}
        mine={isCurrent(mine, view) ? mine : null}
        player={self.uid}
        names={names}
        isHost={isHost}
        secondsLeft={secondsLeft}
        onPick={(question, option) => send({ type: 'pick', question, option })}
        onGuess={(tiebreaker, value) => send({ type: 'guess', tiebreaker, value })}
        onSubmit={() => send({ type: 'submit' })}
        onNext={() => send({ type: 'next' })}
        onEndQuiz={() => send({ type: 'end-quiz' })}
        summaryAction={
          <>
            {isPractice(view.players) && <PracticeNote room={room} over />}
            {isHost && (
              <button type="button" className="phone-button" data-testid="room-play-again" onClick={() => void clearPlay(room.code)}>
                Play again
              </button>
            )}
            <BackToLobby room={room} isHost={isHost} />
          </>
        }
      />
    </>
  )
}

/**
 * Runs on the host's phone only: applies every pick, guess and Submit, closes the quiz when time runs out or the host
 * ends it, moves on when the host taps Next, and publishes each change. After a reload it picks the full game back up
 * from the host's save.
 */
function HostRunner({ room }: { room: Room }) {
  const latest = useRef<{ state: PopQuizState; deadline: number | null } | null>(null)
  // The room as last seen, for picking the game back up after a reload without restarting on every change.
  const seen = useRef(room)
  useEffect(() => {
    seen.current = room
  }, [room])
  const hasPlay = room.play !== null
  const { code, host } = room

  useEffect(() => {
    if (!hasPlay) return
    let stopped = false
    let stopInputs = () => {}
    let timer: ReturnType<typeof setInterval> | undefined

    function save(state: PopQuizState) {
      const current = latest.current
      if (!current || state === current.state) return
      const deadline = state.phase === current.state.phase ? current.deadline : deadlineFor(state, Date.now())
      latest.current = { state, deadline }
      void publish(seen.current, state, deadline)
    }

    void readHostGame(code).then((saved) => {
      if (stopped || !saved) return
      latest.current = { state: saved as PopQuizState, deadline: seen.current.play?.deadline ?? null }

      stopInputs = takeInputs(code, (by, input) => {
        const current = latest.current
        if (!current) return
        const move = input as RoomInput
        if (move.type === 'end-game') {
          if (by === host && !rules.isOver(current.state)) save(endNow(current.state))
          return
        }
        if (move.type === 'next') {
          // Next never closes the quiz: that takes End quiz, the clock, or everyone submitting.
          if (by === host && secondsFor(current.state) === null) save(rules.onTimer(current.state, context()))
          return
        }
        if (move.type === 'end-quiz') {
          if (by === host && current.state.phase === 'quiz') save(rules.onTimer(current.state, context()))
          return
        }
        save(rules.onInput(current.state, by, move, context()))
      })

      timer = setInterval(() => {
        const current = latest.current
        if (!current || current.deadline === null) return
        if (Date.now() >= current.deadline) save(rules.onTimer(current.state, context()))
      }, 500)
    })

    return () => {
      stopped = true
      stopInputs()
      if (timer) clearInterval(timer)
    }
  }, [hasPlay, code, host])

  return null
}
