// ABOUTME: Fleet Hunt playtest on one phone: you against 1, 3 or 5 bots, no room or server, with the host's choices at the start.
// ABOUTME: The round clock is real, bots lock in a few seconds into each round, and a dev box can hurry either along.
import { useEffect, useState } from 'react'
import { DEFAULT_PACE, PACES, paceLabels, type Pace } from '../../engine/pace'
import { OptionRow } from '../../ui/OptionRow'
import { PhoneFrame } from '../../ui/PhoneFrame'
import { botFor, botIds } from '../room/bots'
import { useSecondsLeft } from '../room/useSecondsLeft'
import type { PlayerId, RulesContext } from '../types'
import { botAction, botPlacement, type BotKind } from './bots'
import { PACE_SECONDS } from './paceSeconds'
import { FleetHuntTitle, PhoneScreen } from './PhoneScreen'
import { afloat, DEFAULT_SETTINGS, phaseSeconds, playerView, rules, type FleetHuntState } from './rules'
import '../../ui/PhoneForm.css'
import '../../ui/PlaytestDev.css'
import { manifest } from './manifest'

const YOU = 'you'
const BOT_COUNTS = [1, 3, 5] as const
type BotCount = (typeof BOT_COUNTS)[number]
const BOT_COUNT_NAMES: Record<BotCount, string> = { 1: '1 bot', 3: '3 bots', 5: '5 bots' }

/** Which kinds of bot sit at the table, dealt round the seats in this order. */
const BOT_MIXES = ['mixed', 'hunters', 'searchers'] as const
type BotMix = (typeof BOT_MIXES)[number]
const BOT_MIX_NAMES: Record<BotMix, string> = { mixed: 'Mixed', hunters: 'Hunters', searchers: 'Searchers' }
const BOT_MIX_KINDS: Record<BotMix, BotKind[]> = { mixed: ['hunter', 'runner', 'searcher'], hunters: ['hunter'], searchers: ['searcher'] }

/** How long into a round the bots lock in, so the round doesn't resolve the instant you do. */
const BOTS_LOCK_IN_MS = 3000

interface Game {
  state: FleetHuntState
  /** Each bot's kind, by player id. */
  bots: Record<PlayerId, BotKind>
  names: Record<PlayerId, string>
}

function context(): RulesContext {
  return { now: Date.now(), random: Math.random }
}

/** A new game with the bots' ships already placed. Searchers take the casual bots' names, the others the sharp ones'. */
function newGame(count: BotCount, mix: BotMix, pace: Pace): Game {
  const kinds = Array.from({ length: count }, (_, seat) => BOT_MIX_KINDS[mix][seat % BOT_MIX_KINDS[mix].length])
  const sharp = botIds(count, 'sharp')
  const casual = botIds(count, 'casual')
  const ids = kinds.map((kind) => (kind === 'searcher' ? casual.shift()! : sharp.shift()!))
  const bots = Object.fromEntries(ids.map((id, seat) => [id, kinds[seat]]))
  const names = Object.fromEntries([[YOU, 'You'], ...ids.map((id) => [id, botFor(id)!.look.name])])
  let state = rules.setup([YOU, ...ids], { ...DEFAULT_SETTINGS, pace }, context())
  for (const id of ids) state = rules.onInput(state, id, { type: 'place', tile: botPlacement(playerView(state, id), Math.random) }, context())
  return { state, bots, names }
}

/** Bots afloat that have not locked in an action this round. */
function botsWaiting(game: Game): PlayerId[] {
  if (game.state.phase !== 'choosing') return []
  return afloat(game.state).filter((id) => id in game.bots && !(id in game.state.actions))
}

/** Every waiting bot chooses from its own view of the game and locks in. */
function botsLockIn(game: Game): Game {
  let state = game.state
  for (const id of botsWaiting(game)) {
    if (state.phase !== 'choosing') break
    state = rules.onInput(state, id, { type: 'act', action: botAction(game.bots[id], playerView(state, id), Math.random) }, context())
  }
  return { ...game, state }
}

export function Playtest() {
  const [game, setGame] = useState<Game | null>(null)
  const [count, setCount] = useState<BotCount>(3)
  const [mix, setMix] = useState<BotMix>('mixed')
  const [pace, setPace] = useState<Pace>(DEFAULT_PACE)

  const seconds = game ? phaseSeconds(game.state) : null
  const startedAt = game?.state.phaseStartedAt ?? null
  const deadline = seconds !== null && startedAt !== null ? startedAt + seconds * 1000 : null
  const secondsLeft = useSecondsLeft(deadline)
  const phase = game?.state.phase

  // The engine's timer: when the clock runs out, ships not placed are placed and captains without an action hold.
  useEffect(() => {
    if (deadline === null) return
    const timer = setTimeout(
      () => setGame((now) => (now && now.state.phaseStartedAt === startedAt ? { ...now, state: rules.onTimer(now.state, context()) } : now)),
      Math.max(0, deadline - Date.now()),
    )
    return () => clearTimeout(timer)
  }, [deadline, startedAt])

  // The other phones: the bots lock in a few seconds into each round.
  useEffect(() => {
    if (phase !== 'choosing') return
    const timer = setTimeout(() => setGame((now) => (now && now.state.phaseStartedAt === startedAt ? botsLockIn(now) : now)), BOTS_LOCK_IN_MS)
    return () => clearTimeout(timer)
  }, [phase, startedAt])

  const change = (next: (state: FleetHuntState) => FleetHuntState) => setGame((now) => now && { ...now, state: next(now.state) })

  return (
    <PhoneFrame label={`${manifest.title} playtest`} cardTag="Playtest" fit={game !== null}>
      {game ? (
        <>
          <PhoneScreen
            view={playerView(game.state, YOU)}
            names={game.names}
            isHost
            secondsLeft={secondsLeft}
            onPlace={(tile) => change((state) => rules.onInput(state, YOU, { type: 'place', tile }, context()))}
            onAct={(action) => change((state) => rules.onInput(state, YOU, { type: 'act', action }, context()))}
            onNext={() => change((state) => rules.onTimer(state, context()))}
            summaryAction={
              <button type="button" className="phone-button" data-testid="fh-play-again" onClick={() => setGame(null)}>
                Play again
              </button>
            }
          />
          <DevBox game={game} onChange={setGame} />
        </>
      ) : (
        <>
          <FleetHuntTitle />
          <p className="cue-card__text">
            Interface test: you against bots, Frigates only. The round clock is real. The Dev box stands in for the other phones and the timer.
          </p>
          <OptionRow label="Opponents" options={BOT_COUNTS} names={BOT_COUNT_NAMES} value={count} onChoose={setCount} />
          <OptionRow label="Bots" options={BOT_MIXES} names={BOT_MIX_NAMES} value={mix} onChoose={setMix} />
          <OptionRow label="Pace" options={PACES} names={paceLabels(PACE_SECONDS)} value={pace} onChoose={setPace} />
          <button type="button" className="phone-button" data-testid="fh-start" onClick={() => setGame(newGame(count, mix, pace))}>
            Start
          </button>
          <p className="preview-note">Playtest: nothing is saved.</p>
        </>
      )}
    </PhoneFrame>
  )
}

/** Controls a real game gets from other phones and the engine timer. */
function DevBox({ game, onChange }: { game: Game; onChange: (game: Game) => void }) {
  const { phase } = game.state
  if (phase !== 'placement' && phase !== 'choosing') return null
  return (
    <section className="playtest-dev" aria-label="Playtest controls">
      <h2 className="playtest-dev__heading">Dev</h2>
      <div className="playtest-dev__buttons">
        {botsWaiting(game).length > 0 && (
          <button type="button" className="playtest-dev__button" data-testid="fh-dev-bots" onClick={() => onChange(botsLockIn(game))}>
            Bots lock in
          </button>
        )}
        <button
          type="button"
          className="playtest-dev__button"
          data-testid="fh-dev-timer"
          onClick={() => onChange({ ...game, state: rules.onTimer(game.state, context()) })}
        >
          Time's up
        </button>
      </div>
    </section>
  )
}
