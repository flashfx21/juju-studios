// ABOUTME: The games with sample screens for the admin Screens page, in lineup order.
// ABOUTME: Each game's samples load only when opened, so they stay out of the main download.
import { useEffect, useState } from 'react'
import type { ScreenSample } from '../games/screenSamples'

export type SampleView = 'phone' | 'tv'

export const SAMPLE_GAMES: Record<string, () => Promise<ScreenSample[]>> = {
  'pin-drop': () => import('../games/pin-drop/samples').then((module) => module.SAMPLES),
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
