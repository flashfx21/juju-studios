// ABOUTME: Pop Quiz on phones through a room: the host reads each question out and everyone else answers on their phone.
// ABOUTME: The host's phone runs the game and holds the quiz; the room gets a view with no answers until each reveal.
import { useEffect, useRef, useState } from 'react'
import { usePopQuizSwitch } from '../../app/useClosedGames'
import { useMe } from '../../app/useMe'
import { readQuiz } from '../../engine/net/popQuiz'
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
import { DEFAULT_PACE, endNow, PACE_SECONDS, PACES, rules, secondsFor, type Pace, type PopQuizInput, type PopQuizState } from './rules'

const PACE_NAMES = paceLabels(PACE_SECONDS.normal)

/** Moves sent to the host: a pick or a guess from a player, or Next and End game from the host. */
type RoomInput = PopQuizInput | { type: 'next' } | { type: 'end-game' }

function context(): RulesContext {
  return { now: Date.now(), random: Math.random }
}

/** Questions and tiebreakers have the pace's clock; everything else waits for the host's Next. */
function deadlineFor(state: PopQuizState, now: number): number | null {
  const seconds = secondsFor(state)
  return seconds === null ? null : now + seconds * 1000
}

export function Together() {
  const settings = usePopQuizSwitch()
  const open = settings !== null && settings.on && settings.live !== null
  // A phone with no room to go back to has nothing to show while the game is switched off.
  if (!open && rememberedRoom(manifest.id) === '') {
    return <PhoneFrame label="Pop Quiz">{settings !== null && <ClassNotInSession />}</PhoneFrame>
  }
  return (
    <RoomPage
      gameId={manifest.id}
      gameName="Pop Quiz"
      Title={PopQuizTitle}
      intro="The host reads the questions out and everyone else answers on their own phone. Start a room and read out the code."
      hostPlays={false}
    >
      {(props) => (
        <>
          {props.isHost && props.room.play && <HostRunner room={props.room} />}
          {props.room.play ? (
            <Game {...props} />
          ) : settings === null ? null : open ? (
            <PopQuizWaitingRoom {...props} live={settings.live!} />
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

/** The live quiz, read and checked; a line of plain English when it can't be played. */
async function liveQuiz(id: string): Promise<{ quiz: Quiz } | { problem: string }> {
  let saved: unknown
  try {
    saved = await readQuiz(id)
  } catch (error) {
    console.error('Reading the quiz failed', error)
    return { problem: "Couldn't read the quiz. Check you're online and try again." }
  }
  if (saved === null) return { problem: "The live quiz isn't saved any more. Pick one on the Admin page." }
  const check = checkQuiz(saved)
  return check.ok ? { quiz: check.quiz } : { problem: `The live quiz has a problem: ${check.errors[0]}` }
}

function PopQuizWaitingRoom({ room, isHost, live }: RoomScreenProps & { live: string }) {
  const me = useMe()
  const isAdmin = me.kind === 'signed-in' && me.isAdmin
  const [pace, setPace] = useState<Pace>(DEFAULT_PACE)
  const [problem, setProblem] = useState('')
  const [starting, setStarting] = useState(false)
  const playerCount = playerIds(room).length - 1

  async function start(players: PlayerId[]) {
    if (starting) return
    setStarting(true)
    setProblem('')
    const found = await liveQuiz(live)
    if ('problem' in found) {
      setProblem(found.problem)
      setStarting(false)
      return
    }
    const state = rules.setup(players, { pace, quiz: found.quiz }, context())
    await publish(room, state, deadlineFor(state, Date.now()), true)
  }

  let blocked: string | undefined
  if (!isAdmin) blocked = 'Pop Quiz needs an admin as the host, because the host holds the answers.'
  else if (playerCount > manifest.players.max)
    blocked = `Pop Quiz takes up to ${manifest.players.max} players, not counting you. ${playerCount} are in the room.`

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
          <OptionRow label="Pace" options={PACES} names={PACE_NAMES} value={pace} onChoose={setPace} />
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
 * Host only: saves the full game, quiz and all, where only the host can read it; gives each player their own pick or
 * guess back and the host their note; and puts the answer-free view in the room for every phone and the TV.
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
  const timed = view.phase === 'question' || view.phase === 'tiebreak'
  const secondsLeft = useSecondsLeft(timed ? room.play!.deadline : null)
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
        onPick={(option) => send({ type: 'pick', option })}
        onGuess={(value) => send({ type: 'guess', value })}
        onNext={() => send({ type: 'next' })}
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

/** Where a game is, for telling a move within a question from a move on to the next thing. */
function stage(state: PopQuizState): string {
  return `${state.phase}-${state.questionIndex}-${state.tiebreaks.length}`
}

/**
 * Runs on the host's phone only: applies every pick and guess, closes a question when time runs out, moves on when
 * the host taps Next, and publishes each change. After a reload it picks the full game back up from the host's save.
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
      const deadline = stage(state) === stage(current.state) ? current.deadline : deadlineFor(state, Date.now())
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
          // Next never cuts a question or tiebreaker short: those close on their own.
          if (by === host && secondsFor(current.state) === null) save(rules.onTimer(current.state, context()))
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
