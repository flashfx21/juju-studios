// ABOUTME: How long each pace gives in Pop Quiz: one clock for the whole quiz, since everyone works through it on their own.
// ABOUTME: Kept apart from the rules so a page that only shows the times doesn't load the rules.
import type { Pace } from '../../engine/pace'

/** Seconds for the whole quiz at each pace: 2, 5 or 10 minutes. */
export const PACE_SECONDS: Record<Pace, number> = { quick: 120, normal: 300, relaxed: 600 }
