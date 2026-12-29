// ABOUTME: Fleet Hunt on a captain's phone, a placeholder look: place your ship, pick Move, Precision, Wide net or Hold each round,
// ABOUTME: aim on an opponent's grid drawn with your own intel, read the round's news, watch once sunk, and the final order.
import { useState, type CSSProperties, type ReactNode } from 'react'
import { PhoneClock } from '../room/PhoneClock'
import { RoundSummary } from '../room/RoundSummary'
import type { PlayerId } from '../types'
import { BOATS, type ShotType } from './boats'
import {
  actionText,
  agoText,
  hitsOnMe,
  hpText,
  markAt,
  markText,
  myActionResult,
  QUARTER_NAMES,
  recentSighting,
  roundNews,
  tileMarks,
  tileName,
  type TileMark,
} from './format'
import {
  isOpen,
  openSize,
  openTiles,
  quarterTiles,
  sameTile,
  SHOT_DAMAGE,
  shotsAvailable,
  stepsBetween,
  wideNetTiles,
  type Action,
  type PlayerView,
  type Tile,
} from './rules'
import '../../ui/PhoneForm.css'
import './PhoneScreen.css'
import { manifest } from './manifest'

/** What the captain has picked so far this round, before locking it in. */
export interface Choice {
  action: Action['type'] | null
  /** The steps of a move so far. */
  path: Tile[]
  /** The opponent whose grid is shown for a shot. */
  target: PlayerId | null
  /** The tile a shot is aimed at: the tile itself for precision, the center for a wide net. */
  aim: Tile | null
}

const NO_CHOICE: Choice = { action: null, path: [], target: null, aim: null }

interface PhoneScreenProps {
  /** Everything this phone may know. The screen never gets the full game. */
  view: PlayerView
  /** Display names by player id. */
  names: Record<PlayerId, string>
  /** The host's phone gets the button that moves on from the round's news. */
  isHost: boolean
  /** Seconds left to place or to choose. Null or missing when nothing is timed. */
  secondsLeft?: number | null
  onPlace: (tile: Tile) => void
  onAct: (action: Action) => void
  onNext: () => void
  /** Shown under the final order, such as Play again. */
  summaryAction?: ReactNode
  /** What the action picker opens on. Sample screens use it to show a half-made choice. */
  startChoice?: Choice
}

export function FleetHuntTitle() {
  return (
    <div className="phone-top">
      <span className="phone-top__logo" aria-hidden="true">
        {manifest.title}
      </span>
      <h1 className="phone-top__title">{manifest.title}</h1>
    </div>
  )
}

function nameOf(view: PlayerView, names: Record<PlayerId, string>, player: PlayerId): string {
  return player === view.me ? 'You' : (names[player] ?? 'Player')
}

function afloatIds(view: PlayerView): PlayerId[] {
  return view.players.filter((player) => view.ships[player].sunkInRound === null)
}

/** A small boat, drawn so the mark does not depend on a font. */
function ShipMark() {
  return (
    <svg className="fh-ship-mark" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M3 15h18l-3 5H6z" fill="currentColor" />
      <path d="M11 3v10h7z" fill="currentColor" />
      <path d="M9.5 6v7H5z" fill="currentColor" />
    </svg>
  )
}

/** How one tile is drawn and read out. */
interface TileLook {
  /** ship: your own. step: part of your move. reach: your move can go here. aim: where your shot is aimed. net: under your wide net. */
  kind?: 'ship' | 'step' | 'reach' | 'aim' | 'net'
  /** A letter or number on the tile. */
  text?: string
  /** What your earlier shots found here. */
  mark?: TileMark
  /** Added to the tile's name in its spoken label. */
  says?: string
  /** Shown, but can't be tapped right now. */
  off?: boolean
}

interface GridProps {
  shrinks: number
  label: string
  look: (tile: Tile) => TileLook
  /** Left out for a grid that is only shown. */
  onTap?: (tile: Tile) => void
  /** Tiles to outline as one block, such as the quarter a ship was seen in. */
  outlined?: Tile[]
}

/** One grid of open tiles. Tiles are buttons when they can be tapped; state is marked by letters and shapes as well as color. */
function Grid({ shrinks, label, look, onTap, outlined }: GridProps) {
  const size = openSize(shrinks)
  const place = (tile: Tile) => ({ gridRow: tile.row - shrinks + 1, gridColumn: tile.col - shrinks + 1 })
  const rows = outlined?.map((tile) => tile.row) ?? []
  const cols = outlined?.map((tile) => tile.col) ?? []
  return (
    <div className="fh-board">
      <div className="fh-grid" role="group" aria-label={label} style={{ gridTemplateColumns: `repeat(${size}, 1fr)`, gridTemplateRows: `repeat(${size}, 1fr)` }}>
        {openTiles(shrinks).map((tile) => {
          const { kind, text, mark, says, off } = look(tile)
          const spoken = [tileName(tile), says, mark && markText(mark)].filter(Boolean).join(', ')
          const inside = (
            <>
              {kind === 'ship' && <ShipMark />}
              {text && <span className="fh-cell__text">{text}</span>}
              {mark && !text && kind !== 'ship' && (
                <span className="fh-cell__mark" data-mark={mark.kind}>
                  {mark.kind === 'hit' ? 'X' : mark.kind === 'area' ? '?' : ''}
                </span>
              )}
            </>
          )
          const shared = {
            className: 'fh-cell',
            style: place(tile),
            'data-kind': kind,
            'data-mark': mark?.kind,
            'data-faded': mark && mark.age >= 2 ? true : undefined,
          }
          if (!onTap) {
            return (
              <div key={`${tile.row}-${tile.col}`} {...shared} role="img" aria-label={spoken}>
                {inside}
              </div>
            )
          }
          return (
            <button
              key={`${tile.row}-${tile.col}`}
              type="button"
              {...shared}
              aria-label={spoken}
              aria-disabled={off || undefined}
              data-testid={`fh-tile-${tile.row}-${tile.col}`}
              onClick={() => !off && onTap(tile)}
            >
              <span aria-hidden="true">{inside}</span>
            </button>
          )
        })}
        {outlined && outlined.length > 0 && (
          <div
            className="fh-grid__outline"
            aria-hidden="true"
            style={{
              gridRow: `${Math.min(...rows) - shrinks + 1} / ${Math.max(...rows) - shrinks + 2}`,
              gridColumn: `${Math.min(...cols) - shrinks + 1} / ${Math.max(...cols) - shrinks + 2}`,
            }}
          />
        )}
      </div>
    </div>
  )
}

interface FleetProps {
  view: PlayerView
  names: Record<PlayerId, string>
  /** The captain whose grid is on screen. */
  viewing?: PlayerId
  /** Left out when the ships are only listed. */
  onView?: (player: PlayerId) => void
}

/** Every ship with its hit points, yours first. Tapping one shows that captain's grid. */
function Fleet({ view, names, viewing, onView }: FleetProps) {
  const order = [view.me, ...view.players.filter((player) => player !== view.me)]
  return (
    <ul className="fh-fleet" aria-label="Ships" style={{ '--fh-fleet-columns': order.length <= 5 ? order.length : Math.ceil(order.length / 2) } as CSSProperties}>
      {order.map((player) => {
        const ship = view.ships[player]
        const sunk = ship.sunkInRound !== null
        const full = BOATS[ship.boat].hp
        const ready = view.ready.includes(player)
        const name = nameOf(view, names, player)
        const spoken = `${name}, ${sunk ? 'sunk' : `${ship.hp} of ${full} hit points`}${ready ? ', ready' : ''}`
        const inside = (
          <>
            <span className="fh-chip__name">{name}</span>
            {sunk ? (
              <span className="fh-chip__sunk">Sunk</span>
            ) : (
              <span className="fh-chip__hp" aria-hidden="true">
                {Array.from({ length: full }, (_, i) => (
                  <span key={i} className="fh-chip__pip" data-left={i < ship.hp || undefined} />
                ))}
                {ready && <span className="fh-chip__ready" />}
              </span>
            )}
          </>
        )
        return (
          <li key={player} className="fh-fleet__item">
            {onView ? (
              <button
                type="button"
                className="fh-chip"
                aria-label={spoken}
                aria-pressed={viewing === player}
                data-me={player === view.me || undefined}
                data-sunk={sunk || undefined}
                data-testid={`fh-ship-${player}`}
                onClick={() => onView(player)}
              >
                {inside}
              </button>
            ) : (
              <div className="fh-chip" role="img" aria-label={spoken} data-me={player === view.me || undefined} data-sunk={sunk || undefined} data-testid={`fh-ship-${player}`}>
                {inside}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function Placement({ view, onPlace }: PhoneScreenProps) {
  const [picked, setPicked] = useState<Tile | null>(null)
  const placed = view.myTile
  const spot = picked ?? placed
  const waitingFor = view.players.length - view.ready.length
  return (
    <>
      <p className="fh-headline">Place your ship</p>
      <Grid
        shrinks={view.shrinks}
        label="Your grid"
        onTap={setPicked}
        look={(tile) => (spot && sameTile(tile, spot) ? { kind: 'ship', says: placed && sameTile(tile, placed) ? 'your ship' : 'your ship, not placed yet' } : {})}
      />
      <p className="fh-hint" role="status" data-testid="fh-hint">
        {picked
          ? `${tileName(picked)}. Nobody else sees it.`
          : placed
            ? `Placed. Waiting for ${waitingFor} ${waitingFor === 1 ? 'captain' : 'captains'}.`
            : 'Tap any tile. Nobody else sees it.'}
      </p>
      <button
        type="button"
        className="phone-button fh-lock"
        aria-disabled={!picked || undefined}
        data-testid="fh-place"
        onClick={() => {
          if (!picked) return
          onPlace(picked)
          setPicked(null)
        }}
      >
        {placed ? 'Move ship here' : 'Place ship'}
      </button>
    </>
  )
}

const SHOT_NAMES: Record<ShotType, string> = { precision: 'Precision', 'wide-net': 'Wide net' }
const SHOT_NOTES: Record<ShotType, string> = { precision: `${SHOT_DAMAGE.precision} dmg`, 'wide-net': `3x3, ${SHOT_DAMAGE['wide-net']} dmg` }

/** The finished action a choice stands for, or null while it is still missing a step. */
function actionOf(choice: Choice): Action | null {
  if (choice.action === 'hold') return { type: 'hold' }
  if (choice.action === 'move') return choice.path.length > 0 ? { type: 'move', path: choice.path } : null
  if (!choice.target || !choice.aim) return null
  if (choice.action === 'precision') return { type: 'precision', target: choice.target, tile: choice.aim }
  if (choice.action === 'wide-net') return { type: 'wide-net', target: choice.target, center: choice.aim }
  return null
}

function choiceOf(action: Action): Choice {
  if (action.type === 'move') return { ...NO_CHOICE, action: 'move', path: action.path }
  if (action.type === 'precision') return { action: 'precision', path: [], target: action.target, aim: action.tile }
  if (action.type === 'wide-net') return { action: 'wide-net', path: [], target: action.target, aim: action.center }
  return { ...NO_CHOICE, action: 'hold' }
}

interface OwnGridProps {
  view: PlayerView
  path: Tile[]
  /** How many steps a move may still add; 0 shows the grid without anything to tap. */
  stepsLeft: number
  onTap?: (tile: Tile) => void
}

/** Your own grid: your ship, the steps of a move, and where the next step can go. */
function OwnGrid({ view, path, stepsLeft, onTap }: OwnGridProps) {
  const ship = view.myTile
  const head = path.at(-1) ?? ship
  return (
    <Grid
      shrinks={view.shrinks}
      label="Your grid"
      onTap={onTap}
      look={(tile) => {
        const step = path.findIndex((other) => sameTile(other, tile))
        if (ship && sameTile(tile, ship)) return { kind: 'ship', says: path.length > 0 ? 'your ship, tap to clear the move' : 'your ship', off: !onTap || path.length === 0 }
        if (step >= 0) return { kind: 'step', text: String(step + 1), says: `step ${step + 1} of your move` }
        if (onTap && head && stepsLeft > 0 && stepsBetween(head, tile) === 1) return { kind: 'reach', says: 'can move here' }
        return { off: true }
      }}
    />
  )
}

interface TargetGridProps {
  view: PlayerView
  names: Record<PlayerId, string>
  target: PlayerId
  shot: ShotType | null
  aim: Tile | null
  onTap?: (tile: Tile) => void
}

/** An opponent's grid as this captain knows it: marks from their own recent shots, the quarter the ship was last seen in, and the shot being aimed. */
function TargetGrid({ view, names, target, shot, aim, onTap }: TargetGridProps) {
  const intel = view.intel[target]
  const marks = tileMarks(intel, view.round)
  const seen = recentSighting(intel, view.round)
  const net = shot === 'wide-net' && aim ? wideNetTiles(aim, view.shrinks) : []
  return (
    <Grid
      shrinks={view.shrinks}
      label={`${names[target] ?? 'Player'}'s grid`}
      onTap={onTap}
      outlined={seen ? quarterTiles(seen.quarter, view.shrinks) : undefined}
      look={(tile) => {
        const mark = markAt(marks, tile)
        if (aim && sameTile(tile, aim)) return { kind: 'aim', text: '+', mark, says: shot === 'wide-net' ? 'center of your wide net' : 'your aim' }
        if (net.some((other) => sameTile(other, tile))) return { kind: 'net', mark, says: 'under your wide net' }
        return { mark }
      }}
    />
  )
}

/** Explains the marks on an opponent's grid, and where the ship was last seen. */
function IntelKey({ view, target }: { view: PlayerView; target: PlayerId }) {
  const seen = recentSighting(view.intel[target], view.round)
  return (
    <p className="fh-key" data-testid="fh-key">
      <span className="fh-key__mark">
        <b>X</b> hit
      </span>
      <span className="fh-key__mark">
        <b>?</b> hit under a net
      </span>
      <span className="fh-key__mark">
        <span className="fh-key__miss" aria-hidden="true" /> miss
      </span>
      {seen && (
        <span>
          Dashes: seen in the {QUARTER_NAMES[seen.quarter]} quarter {agoText(view.round - seen.round)}
        </span>
      )}
    </p>
  )
}

function Choosing(props: PhoneScreenProps) {
  const { view, names, onAct, startChoice } = props
  const [choice, setChoice] = useState<Choice>(startChoice ?? NO_CHOICE)
  const [changing, setChanging] = useState(false)
  const me = view.ships[view.me]
  const boat = BOATS[me.boat]
  const shots = shotsAvailable(me.boat, view.shrinks)
  const opponents = afloatIds(view).filter((player) => player !== view.me)
  const locked = view.myAction !== null && !changing
  const shown = locked ? choiceOf(view.myAction!) : choice
  const isShot = shown.action === 'precision' || shown.action === 'wide-net'
  const target = isShot ? (shown.target ?? opponents[0] ?? null) : null
  const ready = actionOf({ ...shown, target })

  function pick(action: Choice['action']) {
    setChoice((before) => ({ action, path: [], target: before.target && opponents.includes(before.target) ? before.target : (opponents[0] ?? null), aim: null }))
  }

  /** Tapping a ship shows its grid: your own for a move, an opponent's for a shot. */
  function viewShip(player: PlayerId) {
    if (locked) return
    if (player === view.me) return setChoice((before) => (before.action === 'move' || before.action === 'hold' ? before : { ...NO_CHOICE, action: 'move', target: before.target }))
    if (!opponents.includes(player)) return
    setChoice((before) => ({
      action: before.action === 'precision' || before.action === 'wide-net' ? before.action : (shots.at(-1) ?? null),
      path: [],
      target: player,
      aim: before.target === player ? before.aim : null,
    }))
  }

  function tapOwn(tile: Tile) {
    setChoice((before) => {
      if (view.myTile && sameTile(tile, view.myTile)) return { ...before, path: [] }
      const at = before.path.findIndex((step) => sameTile(step, tile))
      if (at >= 0) return { ...before, path: before.path.slice(0, at + 1) }
      const head = before.path.at(-1) ?? view.myTile
      if (!head || before.path.length >= boat.move || stepsBetween(head, tile) !== 1 || !isOpen(tile, view.shrinks)) return before
      return { ...before, path: [...before.path, tile] }
    })
  }

  let hint: string
  if (locked) hint = `${view.ready.length} of ${afloatIds(view).length} locked in. Yours is secret.`
  else if (shown.action === null) hint = 'Pick an action. Moves go before shots.'
  else if (shown.action === 'hold') hint = 'Stay put and fire nothing.'
  else if (shown.action === 'move') hint = shown.path.length === 0 ? `Tap up to ${boat.move} steps. Turns are fine.` : `${shown.path.length} of ${boat.move} steps. Tap your ship to redo.`
  else if (!target) hint = 'No ship left to fire at.'
  else if (!shown.aim) hint = shown.action === 'precision' ? `Tap the tile ${names[target]} will be on.` : 'Tap the center of the 3x3 net.'
  else hint = `${tileName(shown.aim)} on ${names[target]}'s grid.`

  const viewing = isShot && target ? target : view.me
  return (
    <>
      <Fleet view={view} names={names} viewing={viewing} onView={viewShip} />
      {locked ? (
        <p className="fh-headline" data-testid="fh-locked">
          Locked in: {actionText(view.myAction, names)}
        </p>
      ) : (
        <div className="fh-actions" role="group" aria-label="Action">
          <ActionButton id="move" name="Move" note={`up to ${boat.move}`} chosen={shown.action === 'move'} onPick={() => pick('move')} />
          {BOATS[me.boat].shots.map((shot) => {
            const gone = !shots.includes(shot)
            const nobody = opponents.length === 0
            return (
              <ActionButton
                key={shot}
                id={shot}
                name={SHOT_NAMES[shot]}
                note={gone ? `Not on ${openSize(view.shrinks)}x${openSize(view.shrinks)}` : SHOT_NOTES[shot]}
                off={gone ? `${SHOT_NAMES[shot]} can't be fired once the grid is ${openSize(view.shrinks)}x${openSize(view.shrinks)}.` : nobody ? 'No ship left to fire at.' : undefined}
                chosen={shown.action === shot}
                onPick={() => pick(shot)}
              />
            )
          })}
          <ActionButton id="hold" name="Hold" note="stay put" chosen={shown.action === 'hold'} onPick={() => pick('hold')} />
        </div>
      )}
      {isShot && target ? (
        <TargetGrid
          view={view}
          names={names}
          target={target}
          shot={shown.action as ShotType}
          aim={shown.aim}
          onTap={locked ? undefined : (tile) => setChoice((before) => ({ ...before, target, aim: tile }))}
        />
      ) : (
        <OwnGrid view={view} path={shown.path} stepsLeft={shown.action === 'move' ? boat.move - shown.path.length : 0} onTap={!locked && shown.action === 'move' ? tapOwn : undefined} />
      )}
      {isShot && target && <IntelKey view={view} target={target} />}
      <p className="fh-hint" role="status" data-testid="fh-hint">
        {hint}
      </p>
      {locked ? (
        <button
          type="button"
          className="phone-button phone-button--secondary fh-lock"
          data-testid="fh-change"
          onClick={() => {
            setChoice(choiceOf(view.myAction!))
            setChanging(true)
          }}
        >
          Change action
        </button>
      ) : (
        <button
          type="button"
          className="phone-button fh-lock"
          aria-disabled={!ready || undefined}
          data-testid="fh-lock-in"
          onClick={() => {
            if (!ready) return
            onAct(ready)
            setChanging(false)
          }}
        >
          {ready ? `Lock in: ${actionText(ready, names)}` : 'Lock in'}
        </button>
      )}
    </>
  )
}

interface ActionButtonProps {
  id: string
  name: string
  note: string
  chosen: boolean
  /** Why the action can't be picked right now. The button stays in place, so the reason can be read. */
  off?: string
  onPick: () => void
}

function ActionButton({ id, name, note, chosen, off, onPick }: ActionButtonProps) {
  return (
    <button
      type="button"
      className="fh-action"
      aria-pressed={chosen}
      aria-disabled={off ? true : undefined}
      aria-label={off ? `${name}. ${off}` : `${name}, ${note}`}
      title={off}
      data-testid={`fh-action-${id}`}
      onClick={() => !off && onPick()}
    >
      <span className="fh-action__name">{name}</span>
      <span className="fh-action__note">{note}</span>
    </button>
  )
}

/** A sunk captain's screen while the others choose: the ships, who is ready, and any grid with what this captain knew. */
function Watching({ view, names }: PhoneScreenProps) {
  const [viewing, setViewing] = useState<PlayerId>(view.me)
  return (
    <>
      <p className="fh-headline" data-testid="fh-watching">
        Sunk in round {view.ships[view.me].sunkInRound}. You are watching.
      </p>
      <Fleet view={view} names={names} viewing={viewing} onView={setViewing} />
      {viewing === view.me ? (
        <OwnGrid view={view} path={[]} stepsLeft={0} />
      ) : (
        <TargetGrid view={view} names={names} target={viewing} shot={null} aim={null} />
      )}
      {viewing !== view.me && <IntelKey view={view} target={viewing} />}
      <p className="fh-hint" role="status" data-testid="fh-hint">
        {view.ready.length} of {afloatIds(view).length} locked in. Tap a ship to look.
      </p>
    </>
  )
}

function HostNext({ isHost, onNext, label }: { isHost: boolean; onNext: () => void; label: string }) {
  if (isHost) {
    return (
      <button type="button" className="phone-button fh-lock" data-testid="fh-next" onClick={onNext}>
        {label}
      </button>
    )
  }
  return (
    <p className="fh-hint" role="status">
      Waiting for the host
    </p>
  )
}

/** The round's news: who hit you and from where, what your own action did, your hit points, then what everyone saw. */
function Summary({ view, names, isHost, onNext }: PhoneScreenProps) {
  const summary = view.summaries.at(-1)!
  const me = view.ships[view.me]
  const hits = hitsOnMe(view, summary.round, names)
  const mine = myActionResult(view, summary.round, names)
  const lost = summary.hpLost[view.me] ?? 0
  const sankEarlier = me.sunkInRound !== null && me.sunkInRound < summary.round
  const left = afloatIds(view).length
  return (
    <>
      <RoundSummary
        testId="fh-result"
        answer={{ label: 'Hit by', value: hits ? hits.who : 'Nobody', note: hits ? `${hits.damage} damage. ${hits.from}` : undefined }}
        mine={sankEarlier ? { label: 'You', value: 'Watching' } : { label: 'You', value: mine.did, note: mine.result }}
        earned={String(me.hp)}
        earnedLabel="Your HP"
        detail={me.sunkInRound === summary.round ? 'Your ship sank' : lost > 0 ? `Lost ${lost} this round` : sankEarlier ? `Sunk in round ${me.sunkInRound}` : 'No damage this round'}
        total={`${left} ${left === 1 ? 'ship' : 'ships'} afloat`}
      />
      <Fleet view={view} names={names} />
      <ul className="fh-news" aria-label={`Round ${summary.round} news`} data-testid="fh-news">
        {roundNews(summary, view, names).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <HostNext isHost={isHost} onNext={onNext} label={left <= 1 ? 'Final result' : 'Next round'} />
    </>
  )
}

/** 1 plus everyone in better places, so two tied for 1st are followed by 3rd. */
function rankOf(places: PlayerId[][], index: number): number {
  return 1 + places.slice(0, index).reduce((sum, place) => sum + place.length, 0)
}

function Over({ view, names, summaryAction }: PhoneScreenProps) {
  const places = view.finishingOrder ?? []
  const winners = places[0] ?? []
  const others = winners.filter((player) => player !== view.me).map((player) => names[player] ?? 'Player')
  let headline: string
  if (winners.includes(view.me)) headline = winners.length === 1 ? 'You win' : `Shared win with ${others.join(' and ')}`
  else headline = winners.length === 1 ? `${others[0]} wins` : `Shared win: ${others.join(' and ')}`
  return (
    <>
      <p className="fh-headline" role="status" data-testid="fh-result-headline">
        {headline}
      </p>
      <ol className="fh-order" aria-label="Finishing order">
        {places.map((place, i) =>
          place.map((player) => {
            const ship = view.ships[player]
            return (
              <li key={player} className="fh-order__row" data-me={player === view.me || undefined} data-testid={`fh-place-${player}`}>
                <span className="fh-order__place">{place.length > 1 ? `=${rankOf(places, i)}` : rankOf(places, i)}</span>
                <span className="fh-order__name">{nameOf(view, names, player)}</span>
                <span className="fh-order__how">{ship.sunkInRound === null ? `Afloat, ${hpText(ship.hp)}` : `Sunk, round ${ship.sunkInRound}`}</span>
              </li>
            )
          }),
        )}
      </ol>
      {summaryAction}
    </>
  )
}

export function PhoneScreen(props: PhoneScreenProps) {
  const { view, secondsLeft } = props
  const sunk = view.ships[view.me].sunkInRound !== null
  const size = openSize(view.shrinks)
  return (
    <div className="fh-phone">
      <div className="fh-top">
        <FleetHuntTitle />
        <span className="fh-top__round" data-testid="fh-round">
          {view.phase === 'placement' ? 'Setup' : view.phase === 'over' ? 'Game over' : `Round ${view.round}, ${size}x${size}`}
        </span>
        {secondsLeft !== undefined && secondsLeft !== null && (view.phase === 'placement' || view.phase === 'choosing') && (
          <PhoneClock secondsLeft={secondsLeft} lowAt={5} testId="fh-clock" />
        )}
      </div>
      {view.phase === 'placement' && <Placement {...props} />}
      {view.phase === 'choosing' && !sunk && <Choosing key={view.round} {...props} />}
      {view.phase === 'choosing' && sunk && <Watching key={view.round} {...props} />}
      {view.phase === 'summary' && <Summary {...props} />}
      {view.phase === 'over' && <Over {...props} />}
    </div>
  )
}
