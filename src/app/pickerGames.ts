// ABOUTME: What each game in the picker can do right now: pickable "in testing" games and what picking one offers.
// ABOUTME: A game is pickable when it has a Solo play or room page and this player may use Solo play; nothing here marks a game playable.
import type { Room } from '../engine/net/rooms'
import { LINEUP, type LineupGame } from '../games/lineup'
import { roomPageFor } from '../games/room/roomPages'
import type { PickerState } from '../ui/gameTileStates'
import { PLAYTESTS } from './playtests'

export function pickerState(game: LineupGame, canPlaytest: boolean): PickerState {
  if (canPlaytest && (game.id in PLAYTESTS || roomPageFor(game.id))) return 'ready'
  return game.phase === 'development' || game.phase === 'solo-test' || game.phase === 'group-test'
    ? 'development'
    : 'coming-soon'
}

/**
 * The games a room can vote on and play: released games, plus the games in testing when a playtester opened the room.
 * A game an admin has switched off (`closed`) is left out for everyone.
 */
export function roomGames(room: Room, closed: ReadonlySet<string>): LineupGame[] {
  return LINEUP.filter((game) => roomPageFor(game.id) && !closed.has(game.id) && (game.status === 'playable' || room.testing))
}

export interface PickAction {
  label: string
  /** The Solo play page (#/playtest/<page>) the action opens. */
  page: string
}

/** Buttons offered once a game is picked. Games not listed get a single "Play solo" for their own page. */
const ACTIONS: Record<string, PickAction[]> = {
  'pin-drop': [
    { label: 'Play solo with bots', page: 'pin-drop' },
    { label: 'Start a room', page: 'pin-drop-together' },
  ],
  'dial-it-in': [
    { label: 'Play solo with bots', page: 'dial-it-in' },
    { label: 'Start a room', page: 'dial-it-in-together' },
  ],
  'dont-jinx-it': [
    { label: 'Play solo with bots', page: 'dont-jinx-it' },
    { label: 'Start a room', page: 'dont-jinx-it-together' },
  ],
  'sketch-showdown': [
    { label: 'Draw with bots', page: 'sketch-showdown' },
    { label: 'Start a room', page: 'sketch-showdown-together' },
  ],
  'zero-in': [
    { label: 'Play solo with bots', page: 'zero-in' },
    { label: 'Start a room', page: 'zero-in-together' },
  ],
  dibs: [
    { label: 'Try it solo', page: 'dibs' },
    { label: 'Start a room', page: 'dibs-together' },
  ],
  'no-filler': [
    { label: 'Try it solo', page: 'no-filler' },
    { label: 'Start a room', page: 'no-filler-together' },
  ],
  chainword: [
    { label: 'Play solo', page: 'chainword' },
    { label: 'Start a room', page: 'chainword-together' },
  ],
  'pop-quiz': [
    { label: 'Practice solo', page: 'pop-quiz' },
    { label: 'Start a room', page: 'pop-quiz-together' },
  ],
}

export function pickActions(gameId: string): PickAction[] {
  return ACTIONS[gameId] ?? [{ label: 'Play solo', page: gameId }]
}

/** Six tiles fill the picker; more games go on further pages. */
export const TILES_PER_PAGE = 6
