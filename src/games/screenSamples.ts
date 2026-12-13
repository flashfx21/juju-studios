// ABOUTME: A game's sample screens for the admin Screens page: named moments of a game, each drawn by the real phone or TV screen.
// ABOUTME: Each game lists its own in samples.tsx; src/app/sampleGames.ts lists the games that have them.
import type { ComponentType } from 'react'

export interface ScreenSample {
  /** Short and URL-safe, such as "reveal". */
  id: string
  /** What the moment is, such as "Round result, round 3 of 7". */
  name: string
  /** The phone screen at this moment, without the phone frame around it. */
  Phone?: ComponentType
  /** The TV screen at this moment, with its TV frame. */
  Tv?: ComponentType
}
