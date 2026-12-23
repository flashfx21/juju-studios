// ABOUTME: Pop Quiz's cartridge label: title, pitch, player counts and the host's pace setting.
// ABOUTME: The host runs the quiz and never plays, so the player counts leave the host out. Source: docs/games/15-pop-quiz.md.
import type { GameManifest } from '../types'

export const manifest: GameManifest = {
  id: 'pop-quiz',
  title: 'Pop Quiz',
  pitch: 'Quirky questions, four choices each. Know it or guess it. Closest guess breaks a tie.',
  tag: 'Trivia',
  players: { min: 2, max: 10 },
  minutes: 10,
  modes: ['individual'],
  status: 'coming-soon',
  settings: [{ id: 'pace', label: 'Pace', options: ['quick', 'normal', 'relaxed'], default: 'normal' }],
}
