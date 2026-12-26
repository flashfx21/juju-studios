// ABOUTME: The room around any phones-only game: start a room or join one by code, the waiting room, and what each player looks like.
// ABOUTME: A game supplies its title, setup choices and game screen; bots can fill seats; a lobby room moves every phone between games.
import { useEffect, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from 'react'
import { goTo, href } from '../../app/useHashRoute'
import { useMe } from '../../app/useMe'
import { howToPlayFor } from '../../app/howToPlayPages'
import { watchConnected } from '../../engine/net/connection'
import {
  createRoom,
  gotInstructions,
  hideInstructions,
  joinRoom,
  LOBBY,
  markGamePlayed,
  playerIds,
  showInstructions,
  switchGame,
  watchRoom,
  type Room,
} from '../../engine/net/rooms'
import { rememberedRoom, rememberRoom } from '../../engine/rememberedRoom'
import { CodeBoxes } from '../../ui/CodeBoxes'
import { MenuItems } from '../../ui/FrameMenu'
import { PhoneFrame } from '../../ui/PhoneFrame'
import { inkOn, type PlayerColorId } from '../../ui/playerColors'
import { PlayerSymbol } from '../../ui/PlayerSymbol'
import { Field } from '../../ui/TextField'
import type { PlayerId } from '../types'
import { allBotIds, BOT_SKILLS } from './bots'
import { BotPicker } from './BotPicker'
import { LeaveRoom } from './LeaveRoom'
import { PreGameInstructions } from './PreGameInstructions'
import { roomPageFor } from './roomPages'
import { usePlayerLooks, type PlayerLook } from './usePlayerLooks'
import '../../ui/PhoneForm.css'
import './RoomPage.css'

/** This phone's player, as the room shows them. */
export interface RoomSelf {
  uid: string
  username: string
  initials: string
  color: PlayerColorId
  symbol?: string
}

export interface RoomScreenProps {
  room: Room
  self: RoomSelf
  isHost: boolean
  onLeave: () => void
}

interface RoomPageProps {
  /** The game's id, as stored on the room and in the lineup. */
  gameId: string
  /** The game's name in messages, such as "That room isn't playing Pin Drop." */
  gameName: string
  Title: ComponentType
  /** A line under the title on the start-or-join screen. */
  intro: string
  /** What to show inside the room: usually the waiting room, then the game once the host starts it. */
  children: (props: RoomScreenProps) => ReactNode
  /** The small tag on the rec room's card. */
  cardTag?: string
  /** False for a game whose host runs it without playing: the host can close the room but not pass it to a player. */
  hostPlays?: boolean
}

export function RoomPage({ gameId, gameName, Title, intro, children, cardTag = 'Solo play', hostPlays = true }: RoomPageProps) {
  const me = useMe()
  // This phone's room (also set by the home Join screen), so a refresh goes straight back in.
  const [code, setCode] = useState(() => rememberedRoom(gameId))

  function enter(next: string) {
    rememberRoom(gameId, next)
    setCode(next)
  }

  if (me.kind === 'checking' || (me.kind === 'signed-in' && !me.profile)) return <PhoneFrame label={gameName} cardTag={cardTag} />
  if (me.kind !== 'signed-in' || !me.profile) {
    return (
      <PhoneFrame label={gameName} cardTag={cardTag}>
        <Title />
        <p className="cue-card__text">Sign in to start or join a room.</p>
        <a className="phone-button" href={href('sign-in')} data-testid="room-sign-in">
          Sign in
        </a>
        <MenuItems>
          <a href={href('home')} data-testid="room-home">
            Home
          </a>
        </MenuItems>
      </PhoneFrame>
    )
  }
  const self: RoomSelf = { uid: me.player.uid, ...me.profile }
  const { canHost, canPlaytest } = me

  return (
    <PhoneFrame label={gameId === LOBBY ? gameName : `${gameName} with others`} cardTag={cardTag} fit={code !== '' && gameId !== LOBBY}>
      {code ? (
        <InRoom key={code} code={code} gameId={gameId} self={self} Title={Title} hostPlays={hostPlays} onLeave={() => enter('')}>
          {children}
        </InRoom>
      ) : (
        <StartOrJoin gameId={gameId} gameName={gameName} Title={Title} intro={intro} self={self} canHost={canHost} testing={canPlaytest} onEnter={enter} />
      )}
    </PhoneFrame>
  )
}

interface StartOrJoinProps {
  gameId: string
  gameName: string
  Title: ComponentType
  intro: string
  self: RoomSelf
  /** Only players an admin has let host can open a room; everyone else joins one. */
  canHost: boolean
  /** A playtester's room offers the games still in testing. */
  testing: boolean
  onEnter: (code: string) => void
}

function StartOrJoin({ gameId, gameName, Title, intro, self, canHost, testing, onEnter }: StartOrJoinProps) {
  const [typed, setTyped] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function start() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      onEnter(await createRoom(self.uid, gameId, self, testing))
    } catch (problem) {
      console.error('Starting a room failed', problem)
      setError("The room didn't open. Check you're online and try again.")
      setBusy(false)
    }
  }

  async function join() {
    if (busy) return
    if (typed.length !== 4) {
      setError('Enter the 4-letter room code.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const outcome = await joinRoom(typed, self.uid, gameId, self)
      if (outcome === 'joined') onEnter(typed)
      else setError(outcome === 'no-room' ? "There's no room with that code." : `That room isn't playing ${gameName}.`)
    } catch (problem) {
      console.error('Joining the room failed', problem)
      setError("Couldn't join. Check you're online and try again.")
    }
    setBusy(false)
  }

  return (
    <>
      <Title />
      {canHost ? (
        <>
          <p className="cue-card__text">{intro}</p>
          <button type="button" className="phone-button" aria-disabled={busy || undefined} data-testid="room-start-room" onClick={start}>
            Start a room
          </button>
        </>
      ) : (
        <p className="cue-card__text" data-testid="room-join-only">
          Type the room code from the host to join. Opening a room is for hosts: ask an admin if you'd like to host.
        </p>
      )}
      <div className="cue-card">
        <Field id="room-code" label="Got a room code?" error={error}>
          <CodeBoxes
            id="room-code"
            value={typed}
            length={4}
            invalid={!!error}
            describedBy={error ? 'room-code-error' : undefined}
            testId="room-code-input"
            onChange={setTyped}
          />
        </Field>
        <button
          type="button"
          className="phone-button phone-button--secondary"
          aria-disabled={busy || undefined}
          data-testid="room-join"
          onClick={join}
        >
          Join
        </button>
      </div>
      {gameId === LOBBY && (
        <MenuItems>
          <a href={href('home')} data-testid="room-home">
            Home
          </a>
        </MenuItems>
      )}
    </>
  )
}

/** How long a phone is out of touch before the room says so; a blip shorter than this passes unseen. */
const OFFLINE_AFTER_MS = 3000

interface InRoomProps {
  code: string
  gameId: string
  self: RoomSelf
  Title: ComponentType
  hostPlays: boolean
  onLeave: () => void
  children: (props: RoomScreenProps) => ReactNode
}

function InRoom({ code, gameId, self, Title, hostPlays, onLeave, children }: InRoomProps) {
  const [room, setRoom] = useState<Room | null | undefined>(undefined)
  const [problem, setProblem] = useState('')

  useEffect(
    () =>
      watchRoom(code, setRoom, (error) => {
        console.error('Watching the room failed', error)
        setProblem("Lost touch with the room. Check you're online.")
      }),
    [code],
  )

  // A phone out of touch for a few seconds says so: its screen is behind and its taps wait until it is back.
  const [offline, setOffline] = useState(false)
  useEffect(() => {
    let waiting: ReturnType<typeof setTimeout> | undefined
    const stop = watchConnected((connected) => {
      clearTimeout(waiting)
      if (connected) setOffline(false)
      else waiting = setTimeout(() => setOffline(true), OFFLINE_AFTER_MS)
    })
    return () => {
      clearTimeout(waiting)
      stop()
    }
  }, [])

  // Back in after a refresh, or the room forgot this player: join again, unless they are on their way out.
  const leaving = useRef(false)
  const inRoom = room ? self.uid in room.players : true
  useEffect(() => {
    if (room && !inRoom && !leaving.current) {
      joinRoom(code, self.uid, gameId, self).catch((error) => {
        console.error('Joining the room again failed', error)
        setProblem("Couldn't get back into the room. Check you're online.")
      })
    }
  }, [room, inRoom, code, gameId, self])

  /** Forgets the room on this phone: this page's code and, for a room for the night, the lobby's too. */
  function left() {
    if (room?.lobby) rememberRoom(LOBBY, '')
    onLeave()
  }

  // A lobby room moves every phone along with it: game pages follow it back to the lobby or on to another game;
  // the lobby screen follows it into a game the host starts while the phone is watching.
  const lastGame = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (!room) return
    const before = lastGame.current
    lastGame.current = room.game
    if (!room.lobby || room.game === gameId) return
    const switchedNow = before !== undefined && before !== room.game
    if (gameId === LOBBY && !switchedNow) return
    if (room.game === LOBBY) {
      rememberRoom(LOBBY, code)
      goTo('room')
      return
    }
    const page = roomPageFor(room.game)
    if (!page) return
    rememberRoom(room.game, code)
    goTo('playtest', page)
  }, [room, gameId, code])

  if (room === undefined) return <p className="cue-card__text">Opening room {code}...</p>
  if (room === null) {
    return (
      <>
        <Title />
        <p className="cue-card__text">Room {code} is gone.</p>
        <button type="button" className="phone-button" data-testid="room-leave" onClick={onLeave}>
          Back
        </button>
      </>
    )
  }

  return (
    <>
      {children({ room, self, isHost: room.host === self.uid, onLeave })}
      <LeaveRoom
        room={room}
        uid={self.uid}
        canPass={hostPlays}
        onLeaving={() => {
          leaving.current = true
        }}
        onStayed={() => {
          leaving.current = false
        }}
        onLeft={left}
      />
      {problem && (
        <p className="preview-note" role="alert">
          {problem}
        </p>
      )}
      {offline && (
        <p className="preview-note" role="status" data-testid="room-offline">
          Lost the connection. Reconnecting: this screen may be behind, and your taps are sent once you're back.
        </p>
      )}
    </>
  )
}

/** In a lobby room, the host's way back to the lobby for the next vote, in the top-left menu; every phone follows. */
export function BackToLobby({ room, isHost }: { room: Room; isHost: boolean }) {
  if (!room.lobby || !isHost) return null
  return (
    <MenuItems>
      <button type="button" data-testid="room-back-to-lobby" onClick={() => void switchGame(room.code, LOBBY)}>
        Everyone back to lobby
      </button>
    </MenuItems>
  )
}

/**
 * Fewer than 3 people make a practice game: in the waiting room it shows while 2 or fewer are in the room;
 * `over` says so at the end of a practice game. A host who doesn't play isn't counted.
 */
export function PracticeNote({ room, over = false, hostPlays = true }: { room: Room; over?: boolean; hostPlays?: boolean }) {
  if (!over && playerIds(room).length - (hostPlays ? 0 : 1) > 2) return null
  return (
    <p className="room-status" data-testid="room-practice-note">
      {over ? 'Practice game: not saved to the leaderboard.' : 'With fewer than 3 people this is a practice game: not saved to the leaderboard.'}
    </p>
  )
}

/** The room code and everyone in it, with any extra rows (such as bots) after them. */
export function RoomHeader({ room, looks, extra = [] }: { room: Room; looks: Record<PlayerId, PlayerLook>; extra?: PlayerId[] }) {
  const ids = playerIds(room)
  return (
    <>
      <p className="room-code" data-testid="room-code">
        <span className="room-code__label">Room code</span>
        <span className="room-code__letters">{room.code}</span>
      </p>
      <ul className="room-players" aria-label="Players in the room">
        {ids.map((uid) => (
          <li key={uid} className="room-players__row">
            <PlayerDot look={looks[uid]} />
            {looks[uid].name}
            {uid === room.host ? ' (host)' : ''}
          </li>
        ))}
        {extra.map((id) => (
          <li key={id} className="room-players__row">
            <PlayerDot look={looks[id]} />
            {looks[id].name} (bot)
          </li>
        ))}
      </ul>
    </>
  )
}

/** A player's color circle with their symbol in it (initials when there's no symbol, as in arcade). Size is in pixels, for the TV. */
export function PlayerDot({ look, size }: { look: PlayerLook; size?: number }) {
  const sized: CSSProperties = size ? { width: size, height: size, fontSize: Math.round(size * 0.36) } : {}
  return (
    <span
      className="room-players__dot"
      style={{ background: look.color, '--player': look.color, color: inkOn(look.color), ...sized } as CSSProperties}
      aria-hidden="true"
    >
      {look.symbol ? <PlayerSymbol symbol={look.symbol} /> : <span className="room-players__initials">{look.initials}</span>}
    </span>
  )
}

interface WaitingRoomProps {
  room: Room
  isHost: boolean
  Title: ComponentType
  /** The fewest players (bots count) the game needs. */
  minPlayers: number
  /** Games whose bots can't play (they'd have no answers to give) leave the bot picker out. */
  bots?: boolean
  /** False for a game whose host runs it without playing: the host isn't counted or dealt in. */
  hostPlays?: boolean
  /** Why the host can't start right now; shown in place of Start game. */
  blocked?: ReactNode
  /** The game's own setup choices, shown to the host above the bot choices. */
  settings?: ReactNode
  /** Shown on every phone under the players, such as a team game's teams. */
  forEveryone?: ReactNode
  /** A team game keeps the bot choice in the room, so every phone knows who plays; without it the host's phone keeps its own. */
  botChoice?: { chosen: PlayerId[]; onChange: (chosen: PlayerId[]) => void }
  /** Starts the game with these players: everyone in the room, then the chosen bots. */
  onStart: (players: PlayerId[]) => void
}

/** The room code, who has joined, and (for the host) the game's choices, bots and Start game. */
export function WaitingRoom({
  room,
  isHost,
  Title,
  minPlayers,
  bots: botsPlay = true,
  hostPlays = true,
  blocked,
  settings,
  forEveryone,
  botChoice,
  onStart,
}: WaitingRoomProps) {
  const [ownBots, setOwnBots] = useState<PlayerId[]>([])
  const chosenBots = botChoice?.chosen ?? ownBots
  const setChosenBots = botChoice?.onChange ?? setOwnBots
  const ids = playerIds(room).filter((id) => hostPlays || id !== room.host)
  const bots = isHost || botChoice ? chosenBots : []
  const looks = usePlayerLooks(room, BOT_SKILLS.flatMap(allBotIds))
  const enough = ids.length + bots.length >= minPlayers
  const me = useMe()
  // A room for the night shows a game's instructions on every phone the first time it plays the game.
  const words = room.lobby ? howToPlayFor(room.game)?.words : undefined

  /** Host only: starts the game, and notes that this room has played it. A room that can't keep the note still starts. */
  function begin() {
    if (room.lobby) markGamePlayed(room.code, room.game).catch((error) => console.error('Noting the game as played failed', error))
    onStart([...ids, ...bots])
  }

  /** Host only: Start game goes by way of the instructions when the room wants them and hasn't played this game. */
  function start() {
    if (!enough) return
    if (words && room.instructions.on && !room.instructions.played[room.game]) {
      showInstructions(room.code).catch((error) => {
        console.error('Showing the instructions failed', error)
        begin()
      })
      return
    }
    begin()
  }

  if (words && room.instructions.showing) {
    return (
      <PreGameInstructions
        Title={Title}
        words={words}
        readers={playerIds(room)
          .filter((id) => id !== room.host)
          .map((id) => ({ id, name: looks[id].name }))}
        gotIt={room.instructions.gotIt}
        me={me.kind === 'signed-in' ? me.player.uid : ''}
        isHost={isHost}
        onGotIt={() => (me.kind === 'signed-in' ? gotInstructions(room.code, me.player.uid) : Promise.resolve())}
        onStart={begin}
        onBack={() => hideInstructions(room.code)}
      />
    )
  }

  return (
    <div className="room-waiting">
      <Title />
      <RoomHeader room={room} looks={looks} extra={bots} />
      {forEveryone}
      {isHost && blocked ? (
        blocked
      ) : isHost ? (
        <>
          {!hostPlays && (
            <p className="room-status" data-testid="room-host-sits-out">
              You're hosting. You won't play this one.
            </p>
          )}
          {settings}
          {botsPlay && <BotPicker chosen={chosenBots} looks={looks} onChange={setChosenBots} />}
          <button
            type="button"
            className="phone-button"
            aria-disabled={enough ? undefined : 'true'}
            data-testid="room-start-game"
            onClick={start}
          >
            Start game
          </button>
          {!enough && (
            <p className="room-status">
              Waiting for at least {minPlayers} players{hostPlays ? '' : ' besides you'}.{botsPlay ? ' Bots count.' : ''}
            </p>
          )}
        </>
      ) : (
        <p className="room-status" role="status">
          Waiting for the host to start
        </p>
      )}
      <BackToLobby room={room} isHost={isHost} />
    </div>
  )
}
