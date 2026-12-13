// ABOUTME: Fleet Hunt's cartridge label: title (a working title), pitch, player counts and the host's pace and boats settings.
// ABOUTME: Player count and length come from docs/games/14-fleet-hunt.md (length is from the simulator, not playtested).
import type { GameManifest } from '../types'

export const manifest: GameManifest = {
  id: 'fleet-hunt',
  title: 'Fleet Hunt',
  pitch: 'One ship each on a hidden grid. Every round: fire at a rival, or move to hide.',
  tag: 'Strategy',
  players: { min: 2, max: 8 },
  minutes: 5,
  modes: ['individual'],
  status: 'coming-soon',
  settings: [
    { id: 'pace', label: 'Pace', options: ['quick', 'normal', 'relaxed'], default: 'normal' },
    { id: 'boats', label: 'Boats', options: ['frigate-only', 'full-roster'], default: 'frigate-only' },
  ],
}
