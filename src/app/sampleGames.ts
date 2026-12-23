// ABOUTME: The games with sample screens for the admin Screens page, plus the shared pieces that belong to no one game.
// ABOUTME: Each game's samples load only when opened, so they stay out of the main download.
import { useEffect, useState } from 'react'
import type { ScreenSample } from '../games/screenSamples'

export type SampleView = 'phone' | 'tv'

/** The id the shared pieces are listed under, beside the games. */
export const SHARED_PIECES = 'shared'

export const SAMPLE_GAMES: Record<string, () => Promise<ScreenSample[]>> = {
  'no-filler': () => import('../games/no-filler/samples').then((module) => module.SAMPLES),
  'dial-it-in': () => import('../games/dial-it-in/samples').then((module) => module.SAMPLES),
  'zero-in': () => import('../games/zero-in/samples').then((module) => module.SAMPLES),
  'pop-quiz': () => import('../games/pop-quiz/samples').then((module) => module.SAMPLES),
  chainword: () => import('../games/chainword/samples').then((module) => module.SAMPLES),
  'sketch-showdown': () => import('../games/sketch-showdown/samples').then((module) => module.SAMPLES),
  'pin-drop': () => import('../games/pin-drop/samples').then((module) => module.SAMPLES),
  'dont-jinx-it': () => import('../games/dont-jinx-it/samples').then((module) => module.SAMPLES),
  dibs: () => import('../games/dibs/samples').then((module) => module.SAMPLES),
  'fleet-hunt': () => import('../games/fleet-hunt/samples').then((module) => module.SAMPLES),
  [SHARED_PIECES]: () => import('../ui/samples').then((module) => module.SAMPLES),
}

/** A game's samples once loaded; null while loading, and an empty list for a game without any. */
export function useSamples(gameId: string): ScreenSample[] | null {
  const [loaded, setLoaded] = useState<{ gameId: string; samples: ScreenSample[] } | null>(null)
  useEffect(() => {
    let current = true
    const load = SAMPLE_GAMES[gameId]
    void (load ? load() : Promise.resolve([])).then((samples) => {
      if (current) setLoaded({ gameId, samples })
    })
    return () => {
      current = false
    }
  }, [gameId])
  return loaded?.gameId === gameId ? loaded.samples : null
}
