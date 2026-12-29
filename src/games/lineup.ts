// ABOUTME: The full game lineup shown in the game picker, in lineup-number order, with each game's phase and status.
// ABOUTME: Ids match docs/games/<nn>-<id>.md, where nn is the game's lineup number. A game becomes "playable" only after its tests pass and a local playtest.
import { manifest as chainword } from './chainword/manifest'
import { manifest as dialItIn } from './dial-it-in/manifest'
import { manifest as dibs } from './dibs/manifest'
import { manifest as dontJinxIt } from './dont-jinx-it/manifest'
import { manifest as fleetHunt } from './fleet-hunt/manifest'
import { manifest as noFiller } from './no-filler/manifest'
import { manifest as pinDrop } from './pin-drop/manifest'
import { manifest as popQuiz } from './pop-quiz/manifest'
import { manifest as sketchShowdown } from './sketch-showdown/manifest'
import { manifest as zeroIn } from './zero-in/manifest'
import type { GameManifest } from './types'

export type GameStatus = 'playable' | 'coming-soon'

/** The phases in docs/games/README.md. Keep each game's phase in step with its spec. */
export type GamePhase = 'not-started' | 'design' | 'development' | 'solo-test' | 'group-test' | 'production'

export interface LineupGame {
  id: string
  /** The two-digit lineup number from docs/games ("06"). */
  number: string
  phase: GamePhase
  title: string
  tag: string
  pitch: string
  status: GameStatus
  /** The marquee coming-soon game gets a larger teaser tile. */
  teaser?: boolean
}

/** A game with a folder: its id, title, tag, pitch and status are written once, in its manifest. */
function built(manifest: GameManifest, number: string, phase: GamePhase): LineupGame {
  return { id: manifest.id, number, phase, title: manifest.title, tag: manifest.tag, pitch: manifest.pitch, status: manifest.status }
}

/** In lineup-number order; the picker shows them six to a page. Games without a folder yet carry their words here. */
export const LINEUP: LineupGame[] = [
  built(noFiller, '01', 'development'),
  built(dialItIn, '02', 'development'),
  built(zeroIn, '03', 'development'),
  built(chainword, '04', 'development'),
  built(sketchShowdown, '05', 'development'),
  built(pinDrop, '06', 'development'),
  {
    id: 'hidden-traitor',
    number: '07',
    phase: 'design',
    title: 'Hidden traitor game',
    tag: 'Bluff',
    pitch: 'Grow the prize pot together while secret traitors sabotage. Banish them.',
    status: 'coming-soon',
    teaser: true,
  },
  {
    id: 'word-agents',
    number: '08',
    phase: 'design',
    title: 'Word Agents',
    tag: 'Teams',
    pitch: 'Two teams, one grid of words, spymasters give one-word clues.',
    status: 'coming-soon',
  },
  {
    id: 'board-game',
    number: '09',
    phase: 'design',
    title: 'Curated board game',
    tag: 'Family',
    pitch: 'Race start to finish with life choices, careers and events along the way.',
    status: 'coming-soon',
  },
  {
    id: 'maze-chase',
    number: '10',
    phase: 'not-started',
    title: 'Maze chase',
    tag: 'Action',
    pitch: 'A chase through a maze on the TV; steer from your phone.',
    status: 'coming-soon',
  },
  {
    id: 'snake-arena',
    number: '11',
    phase: 'not-started',
    title: 'Snake arena',
    tag: 'Action',
    pitch: 'Everyone steers a snake on one shared screen.',
    status: 'coming-soon',
  },
  built(dontJinxIt, '12', 'development'),
  built(dibs, '13', 'development'),
  built(fleetHunt, '14', 'development'),
  built(popQuiz, '15', 'development'),
]

/** A game's on-screen title, or its id for a game the lineup doesn't list. */
export function gameTitle(id: string): string {
  return LINEUP.find((game) => game.id === id)?.title ?? id
}
