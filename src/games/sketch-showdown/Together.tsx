// ABOUTME: Sketch Showdown on phones through a room: two teams, one drawer each, and each team's guessers watch only their own drawer.
// ABOUTME: The host's phone runs the game; strokes and guesses go to it as inputs, and each phone gets only its own view.
import { useEffect, useRef, useState } from 'react'
import { loadDictionary } from '../../engine/dictionary'
import {
  clearPlay,
  hideRoster,
  pickTeam,
  playerIds,
  readHostGame,
  sendInput,
  setTeamBots,
  setTeamMode,
  setTeamPicks,
  showRoster,
  startPlay,
  takeInputs,
  watchPlayerView,
  writeHostGame,
  writePlay,
  writePlayerView,
  writeTvView,
  type Room,
} from '../../engine/net/rooms'
import { fromSharedTime, toSharedTime } from '../../engine/net/clock'
import { recentlyDealt, rememberDealt } from '../../engine/recentlyDealt'
import { paceLabels } from '../../engine/pace'
import { seededRandom } from '../../engine/seededRandom'
import { OptionRow } from '../../ui/OptionRow'
import { botFor } from '../room/bots'
import { EndGameEarly } from '../room/EndGameEarly'
import { isPractice, saveFinishedGame } from '../room/saveFinishedGame'
import { BackToLobby, PracticeNote, RoomPage, WaitingRoom, type RoomScreenProps } from '../room/RoomPage'
import { TeamPicker } from '../room/TeamPicker'
import { leftSinceRoster, pickedTeams, placeUnassigned, shuffledTeams, type TwoTeams } from '../room/teamPicks'
import { TeamRoster } from '../room/TeamRoster'
import { usePlayerLooks } from '../room/usePlayerLooks'
import { useSecondsLeft } from '../room/useSecondsLeft'
import type { PlayerId, RulesContext } from '../types'
import { Gallery } from './Gallery'
import { manifest } from './manifest'
import { PhoneScreen, SketchShowdownTitle } from './PhoneScreen'
import { BOT_TEAM_NOTE, botRacePlan, FEW_PEOPLE_NOTE, lineUp, playsBots, splitTeams, withBotTeam } from './roomTeams'
import {
  currentRound,
  DEFAULT_SETTINGS,
  MIN_TEAM_SIZE,
  OPTIONS_PER_PICK,
  PACES,
  PICK_SECONDS,
  phaseSeconds,
  playerView,
  RACE_SECONDS,
  sketchShowdownRules,
  teamOf,
  TEAM_INDEXES,
  TURNS,
  GUESS_LIMITS,
  type GuessLimit,
  tvView,
  type Phase,
  type PlayerView,
  type SketchShowdownInput,
  type SketchShowdownSettings,
  type SketchShowdownState,
  type Stroke,
  type Turns,
  type TvView,
} from './rules'
import { TEAM_LOOKS } from './teams'

const TURN_NAMES: Record<Turns, string> = { once: 'Draw once', twice: 'Draw twice' }
const GUESS_LIMIT_NAMES: Record<GuessLimit, string> = { unlimited: 'No limit', three: '3 each', one: '1 each' }
const PACE_NAMES = paceLabels(RACE_SECONDS)

/** Setting up and ranking a finished game check no guesses, so they need no word list. */
const DEALER = sketchShowdownRules(() => false)

/** Earliest and latest a bot drawer picks its clue, as a share of the pick time. */
const BOT_PICK_SHARE: [number, number] = [0.15, 0.5]

/** Moves sent to the host: the game's own, Next from the host at the reveal, End round during the race, or End game. */
type RoomInput = SketchShowdownInput | { type: 'next' } | { type: 'end' } | { type: 'end-game' }

type Rules = ReturnType<typeof sketchShowdownRules>

/** What every phone may read from the room: the teams and where the game is. Drawings only once the game is over. */
interface SharedPlay {
  teams: [PlayerId[], PlayerId[]]
  phase: Phase
  roundNumber: number
  gallery: TvView['gallery']
}

function context(): RulesContext {
  return { now: Date.now(), random: Math.random }
}

function deadlineFor(state: SketchShowdownState): number | null {
  const seconds = phaseSeconds(state)
  return seconds === null ? null : Date.now() + seconds * 1000
}

export function Together() {
  return (
    <RoomPage
      gameId={manifest.id}
      gameName="Sketch Showdown"
      Title={SketchShowdownTitle}
      intro="Two teams, one clue, two drawers. Each team watches only its own drawer and races to guess first. One person starts a room and reads out the code."
    >
      {(props) => (
        <>
          {props.isHost && props.room.play && <HostRunner room={props.room} />}
          {props.room.play ? <Game {...props} /> : <BeforeGame {...props} />}
        </>
      )}
    </RoomPage>
  )
}

/** Before the game: the waiting room, then the team roster once the host taps Start. The host's settings last across both. */
function BeforeGame(props: RoomScreenProps) {
  const [settings, setSettings] = useState<SketchShowdownSettings>(DEFAULT_SETTINGS)
  const { room } = props

  /** Host only: deals a game for these teams and starts it. */
  async function start(teams: TwoTeams): Promise<void> {
    const state = DEALER.setup([...teams[0], ...teams[1]], settings, { ...context(), recent: recentlyDealt(manifest.id) }, teams)
    // The clues offered over the regular rounds: three a round, from the top of the deck.
    rememberDealt(
      manifest.id,
      state.deck.slice(0, state.drawOrder[0].length * OPTIONS_PER_PICK).map((clue) => clue.answer),
    )
    await publish(room, state, deadlineFor(state), { tv: null, views: new Map() }, true)
  }

  return room.teams.roster ? (
    <SketchRoster {...props} roster={room.teams.roster} onStart={start} />
  ) : (
    <SketchWaitingRoom {...props} settings={settings} onSettings={setSettings} onStart={start} />
  )
}

interface SketchWaitingRoomProps extends RoomScreenProps {
  settings: SketchShowdownSettings
  onSettings: (settings: SketchShowdownSettings) => void
  onStart: (teams: TwoTeams) => Promise<void>
}

function SketchWaitingRoom({ room, self, isHost, settings, onSettings, onStart }: SketchWaitingRoomProps) {
  /** Why the last tap on Start game was refused. */
  const [refusal, setRefusal] = useState('')
  // A room whose database rules don't take team choices plays without them: random teams at Start, and no roster.
  const [unstored, setUnstored] = useState(false)
  const [ownBots, setOwnBots] = useState<PlayerId[]>([])
  const people = playerIds(room)
  const bots = unstored ? ownBots : room.teams.bots.filter((id) => botFor(id))
  const looks = usePlayerLooks(room, bots)
  const names = Object.fromEntries(people.map((id) => [id, looks[id].name]))
  const { mode, picks } = room.teams
  const versusBots = playsBots(people, bots)
  const picked = pickedTeams(picks, people)
  const check = unstored ? null : lineUp(people, bots, picks, names, () => 0)
  const teamsProblem = check && 'problem' in check ? check.problem : ''
  // Everyone else sees the teams once the room holds some; until then there is nothing to show them.
  const teamsShown = isHost ? !unstored : versusBots || mode !== 'random' || Object.keys(picks).length > 0

  /** Host only: a refused team write means this room can't keep teams. */
  function hostSave(write: Promise<void>) {
    write.catch((error) => {
      console.error('Saving the teams failed', error)
      setUnstored(true)
    })
  }

  // Random teams: the host's phone places anyone with no team (everyone at first, then each newcomer on the smaller team).
  const placing = isHost && !unstored && !versusBots && mode === 'random' && picked.unassigned.length > 0
  useEffect(() => {
    if (!placing) return
    setTeamPicks(room.code, placeUnassigned(room.teams.picks, playerIds(room), Math.random)).catch((error) => {
      console.error('Saving the teams failed', error)
      setUnstored(true)
    })
  }, [placing, room])

  return (
    <WaitingRoom
      room={room}
      isHost={isHost}
      Title={SketchShowdownTitle}
      minPlayers={MIN_TEAM_SIZE}
      botChoice={{
        chosen: bots,
        onChange: (chosen) => {
          setOwnBots(chosen)
          if (!unstored) hostSave(setTeamBots(room.code, chosen))
        },
      }}
      onStart={(chosen) => {
        const split = unstored
          ? splitTeams(withBotTeam(chosen, Math.random), Math.random)
          : lineUp(
              people,
              chosen.filter((id) => botFor(id)),
              picks,
              names,
              Math.random,
            )
        if ('problem' in split) {
          setRefusal(split.problem)
          return
        }
        setRefusal('')
        const begin = () => onStart(split.teams).catch((error) => console.error('Starting the game failed', error))
        if (unstored) void begin()
        else {
          // A room that can't show the roster goes straight into the game.
          showRoster(room.code, split.teams).catch((error) => {
            console.error('Showing the roster failed', error)
            return begin()
          })
        }
      }}
      forEveryone={
        teamsShown && (
          <TeamPicker
            teamLooks={TEAM_LOOKS}
            mode={mode}
            teams={picked.teams}
            unassigned={picked.unassigned}
            looks={looks}
            me={self.uid}
            isHost={isHost}
            fixed={
              !versusBots
                ? undefined
                : bots.length > 0
                  ? BOT_TEAM_NOTE
                  : FEW_PEOPLE_NOTE
            }
            problem={teamsProblem}
            onMode={(next) => hostSave(setTeamMode(room.code, next))}
            onPlace={(player, team) => {
              const write = pickTeam(room.code, player, team)
              if (isHost) hostSave(write)
              else write.catch((error) => console.error('Picking a team failed', error))
            }}
            onShuffle={() => hostSave(setTeamPicks(room.code, shuffledTeams(people, Math.random)))}
          />
        )
      }
      settings={
        <>
          <OptionRow label="Turns" options={TURNS} names={TURN_NAMES} value={settings.turns} onChoose={(turns) => onSettings({ ...settings, turns })} />
          <OptionRow label="Pace" options={PACES} names={PACE_NAMES} value={settings.pace} onChoose={(pace) => onSettings({ ...settings, pace })} />
          <OptionRow
            label="Guesses per drawing"
            options={GUESS_LIMITS}
            names={GUESS_LIMIT_NAMES}
            value={settings.guessLimit}
            onChoose={(guessLimit) => onSettings({ ...settings, guessLimit })}
          />
          <p className="room-status">
            {unstored ? 'Teams are picked at random when the game starts.' : 'Start game shows everyone the teams first.'} Bots can't draw, so they play
            as their own team. With 2 or 3 people and no bots, 2 bots join as the other team.
          </p>
          <PracticeNote room={room} />
          {refusal && (unstored || teamsProblem) && (
            <p className="room-status" role="alert" data-testid="sst-team-problem">
              {unstored ? refusal : teamsProblem}
            </p>
          )}
        </>
      }
    />
  )
}

interface SketchRosterProps extends RoomScreenProps {
  roster: TwoTeams
  onStart: (teams: TwoTeams) => Promise<void>
}

/** The roster every phone shows once the host taps Start: the host starts the game from it or goes back to change teams. */
function SketchRoster({ room, self, isHost, roster, onStart }: SketchRosterProps) {
  const [problem, setProblem] = useState('')
  const starting = useRef(false)
  const looks = usePlayerLooks(room, [...roster[0], ...roster[1]])
  return (
    <TeamRoster
      Title={SketchShowdownTitle}
      teamLooks={TEAM_LOOKS}
      roster={roster}
      looks={looks}
      me={self.uid}
      isHost={isHost}
      problem={problem}
      onStart={() => {
        if (starting.current) return
        if (leftSinceRoster(roster, playerIds(room)).length > 0) {
          setProblem('Someone on these teams left the room. Go back to change teams.')
          return
        }
        starting.current = true
        setProblem('')
        onStart(roster)
          .then(() => hideRoster(room.code))
          .catch((error) => {
            console.error('Starting the game failed', error)
            starting.current = false
            setProblem("The game didn't start. Check you're online and try again, or go back to change teams.")
          })
      }}
      onBack={() => {
        hideRoster(room.code).catch((error) => {
          console.error('Going back to the teams failed', error)
          setProblem("Couldn't go back. Check you're online and try again.")
        })
      }}
    />
  )
}

/** The views as last written, as JSON, so one that hasn't changed isn't written again: the TV's (null before the first) and each player's. */
interface Sent {
  tv: string | null
  views: Map<PlayerId, string>
}

/**
 * Host only: saves the full game where only the host can read it, gives each person their own view and the TV its own
 * (no drawing, guess or clue before the reveal), and puts only the teams and the phase in the room (every drawing once
 * the game is over). `starting` stamps a new game's start; a finished game is saved. A stroke changes only the drawer's
 * own team's views, so only those are written, all at once: a drawing reaches its guessers without waiting on the other team's phones.
 */
async function publish(room: Room, state: SketchShowdownState, deadline: number | null, sent: Sent, starting = false): Promise<void> {
  const views = [...state.teams[0], ...state.teams[1]].flatMap((player) => {
    if (botFor(player)) return []
    const view = playerView(state, player)
    // The lockout's end goes out in server time; each phone reads it back on its own clock.
    const json = JSON.stringify({ ...view, lockedUntil: toSharedTime(view.lockedUntil) })
    if (sent.views.get(player) === json) return []
    return [
      writePlayerView(room.code, player, JSON.parse(json)).then(() => {
        sent.views.set(player, json)
      }),
    ]
  })
  await Promise.all([writeHostGame(room.code, state), ...views])
  const tv = tvView(state)
  const tvJson = JSON.stringify(tv)
  if (sent.tv !== tvJson) {
    try {
      await writeTvView(room.code, tv)
      sent.tv = tvJson
    } catch (error) {
      // The phones carry on without the TV; the next change tries again.
      console.error('Publishing the TV view failed', error)
    }
  }
  const shared: SharedPlay = {
    teams: state.teams,
    phase: state.phase,
    roundNumber: state.rounds.length,
    gallery: state.phase === 'over' ? tv.gallery : null,
  }
  await (starting ? startPlay : writePlay)(room.code, shared, deadline)
  if (DEALER.isOver(state) && !isPractice([...state.teams[0], ...state.teams[1]])) {
    saveFinishedGame(room, manifest.id, DEALER.finishingOrder(state), state.teams)
  }
}

/**
 * Publishes the latest game, one write at a time. Strokes can arrive faster than a publish finishes,
 * so games waiting behind one in flight are skipped for the newest.
 */
function latestPublisher(room: () => Room) {
  let next: { state: SketchShowdownState; deadline: number | null } | null = null
  let running = false
  const sent: Sent = { tv: null, views: new Map() }
  return (state: SketchShowdownState, deadline: number | null) => {
    next = { state, deadline }
    if (running) return
    running = true
    void (async () => {
      while (next) {
        const job = next
        next = null
        try {
          await publish(room(), job.state, job.deadline, sent)
        } catch (error) {
          // A failed write is retried by the next change.
          console.error('Publishing the game failed', error)
        }
      }
      running = false
    })()
  }
}

/** The drawer's own strokes, drawn at once on their phone while the host catches up. Starts again each round. */
function useOwnDrawing(view: PlayerView | null) {
  const [own, setOwn] = useState<{ round: number; strokes: Stroke[] } | null>(null)
  const drawing = view?.phase === 'race' && view.role === 'drawer'
  if (!view || !drawing) return { strokes: null, change: () => {} }
  const current = own?.round === view.roundNumber ? own.strokes : (view.drawings[view.team] ?? [])
  const change = (edit: (strokes: Stroke[]) => Stroke[]) => setOwn({ round: view.roundNumber, strokes: edit(current) })
  return { strokes: current, change }
}

function Game({ room, self, isHost }: RoomScreenProps) {
  const shared = JSON.parse(room.play!.state) as SharedPlay
  const [view, setView] = useState<PlayerView | null>(null)
  useEffect(
    () =>
      watchPlayerView(room.code, self.uid, (mine) => {
        const sent = mine as PlayerView | null
        setView(sent && { ...sent, lockedUntil: fromSharedTime(sent.lockedUntil) })
      }),
    [room.code, self.uid],
  )
  const players = [...shared.teams[0], ...shared.teams[1]]
  const looks = usePlayerLooks(room, players)
  const names = Object.fromEntries(players.map((id) => [id, looks[id]?.name ?? 'Player']))
  const secondsLeft = useSecondsLeft(room.play!.deadline)
  const own = useOwnDrawing(view)
  const send = (input: RoomInput) => void sendInput(room.code, self.uid, input)

  if (!players.includes(self.uid)) {
    return (
      <>
        <SketchShowdownTitle />
        <p className="cue-card__text">This game started before you joined. You'll be in the next one.</p>
      </>
    )
  }

  if (!view) {
    return (
      <>
        <SketchShowdownTitle />
        <p className="room-status" role="status">
          Picking teams
        </p>
      </>
    )
  }

  const shown: PlayerView = own.strokes ? { ...view, drawings: view.team === 0 ? [own.strokes, null] : [null, own.strokes] } : view
  return (
    <>
      {isHost && shared.phase !== 'over' && <EndGameEarly room={room} onSave={() => send({ type: 'end-game' })} />}
      <PhoneScreen
        view={shown}
        player={self.uid}
        names={names}
        teammates={shared.teams[view.team]}
        isHost={isHost}
        secondsLeft={view.phase === 'reveal' || view.phase === 'over' ? null : secondsLeft}
        onPick={(option) => send({ type: 'pick', option })}
        onStroke={(stroke) => {
          own.change((strokes) => [...strokes, stroke])
          send({ type: 'stroke', stroke })
        }}
        onUndo={() => {
          own.change((strokes) => strokes.slice(0, -1))
          send({ type: 'undo' })
        }}
        onClear={() => {
          own.change(() => [])
          send({ type: 'clear' })
        }}
        onGuess={(text) => send({ type: 'guess', text })}
        onVote={(nominee) => send({ type: 'vote', nominee })}
        onNext={() => send({ type: 'next' })}
        raceAction={isHost && <EndRound onEnd={() => send({ type: 'end' })} />}
        summaryAction={
          <>
            {shared.gallery && <Gallery items={shared.gallery} />}
            {isPractice(players) && <PracticeNote room={room} over />}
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

/** The host ends the round with nobody getting it: one tap asks, a second confirms. */
function EndRound({ onEnd }: { onEnd: () => void }) {
  const [asking, setAsking] = useState(false)
  return (
    <button
      type="button"
      className="phone-link phone-link--quiet"
      data-testid="sst-end-round"
      onClick={() => {
        if (asking) onEnd()
        setAsking(!asking)
      }}
      onBlur={() => setAsking(false)}
    >
      {asking ? 'Tap again to end the round' : 'End round'}
    </button>
  )
}

/** A random sequence for one bot on one round, so a host that reloads gets the same moments. */
function botRandom(code: string, state: SketchShowdownState, what: string): () => number {
  return seededRandom(`${code}-${state.rounds.length}-${what}`)
}

/**
 * Bots whose moment has come move: a bot drawer picks a clue, and a team of bots guesses the clue at the moment its plan
 * says (if it solves it at all). Bot drawers never draw; their team is all bots, so nobody is left watching an empty canvas.
 */
function botsMove(code: string, rules: Rules, state: SketchShowdownState, deadline: number | null): SketchShowdownState {
  const round = currentRound(state)
  const now = Date.now()
  if (state.phase === 'pick' && deadline !== null) {
    let next = state
    for (const drawer of round.drawers.filter((id) => botFor(id) && !(id in round.picks))) {
      const random = botRandom(code, state, `${drawer}-pick`)
      const [earliest, latest] = BOT_PICK_SHARE
      const pickAt = deadline - PICK_SECONDS * 1000 + PICK_SECONDS * 1000 * (earliest + (latest - earliest) * random())
      if (now < pickAt) continue
      next = rules.onInput(next, drawer, { type: 'pick', option: Math.floor(random() * OPTIONS_PER_PICK) }, context())
    }
    return next
  }
  if (state.phase === 'race' && round.winner === null && round.startedAt !== null && round.clue) {
    for (const team of TEAM_INDEXES) {
      const guessers = state.teams[team].filter((id) => id !== round.drawers[team])
      if (guessers.length === 0 || !guessers.every((id) => botFor(id))) continue
      const plan = botRacePlan(botFor(guessers[0])!.skill, botRandom(code, state, `team-${team}`))
      if (!plan.solves || now < round.startedAt + RACE_SECONDS[state.settings.pace] * 1000 * plan.share) continue
      return rules.onInput(state, guessers[0], { type: 'guess', text: round.clue.answer }, context())
    }
  }
  return state
}

/**
 * Runs on the host's phone only: applies every move, moves on when time runs out or the host taps Next or End round,
 * plays the bots, and publishes each change. After a reload it picks the full game back up from the host's save.
 */
function HostRunner({ room }: { room: Room }) {
  const latest = useRef<{ state: SketchShowdownState; deadline: number | null } | null>(null)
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
    const push = latestPublisher(() => seen.current)

    function save(state: SketchShowdownState) {
      const current = latest.current
      if (!current || state === current.state) return
      const samePhase = state.phase === current.state.phase && state.rounds.length === current.state.rounds.length
      const deadline = samePhase ? current.deadline : deadlineFor(state)
      latest.current = { state, deadline }
      push(state, deadline)
    }

    // The word list can fail to load on a weak signal; the runner keeps trying so the game doesn't hang.
    let retry: ReturnType<typeof setTimeout> | undefined
    const begin = () =>
      void Promise.all([loadDictionary(), readHostGame(code)]).then(([dictionary, saved]) => {
      if (stopped || !saved) return
      const rules = sketchShowdownRules((word) => dictionary.has(word))
      latest.current = { state: saved as SketchShowdownState, deadline: seen.current.play?.deadline ?? null }

      stopInputs = takeInputs(code, (by, input) => {
        const current = latest.current
        if (!current) return
        const move = input as RoomInput
        if (move.type === 'end-game') {
          if (by === host && !rules.isOver(current.state)) save({ ...current.state, phase: 'over' })
          return
        }
        if (move.type === 'next' || move.type === 'end') {
          const phase = move.type === 'next' ? 'reveal' : 'race'
          if (by === host && current.state.phase === phase) save(rules.onTimer(current.state, context()))
          return
        }
        if (teamOf(current.state, by) === null) return
        save(rules.onInput(current.state, by, move, context()))
      })

      timer = setInterval(() => {
        const current = latest.current
        if (!current || rules.isOver(current.state)) return
        const moved = botsMove(code, rules, current.state, current.deadline)
        if (moved !== current.state) {
          save(moved)
          return
        }
        if (current.deadline !== null && Date.now() >= current.deadline) save(rules.onTimer(current.state, context()))
      }, 500)
    }).catch((error) => {
      console.error('Starting the game on the host failed', error)
      if (!stopped) retry = setTimeout(begin, 3000)
    })
    begin()

    return () => {
      stopped = true
      clearTimeout(retry)
      stopInputs()
      if (timer) clearInterval(timer)
    }
  }, [hasPlay, code, host])

  return null
}
