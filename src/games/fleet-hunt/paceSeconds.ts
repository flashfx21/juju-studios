// ABOUTME: How long each pace gives in Fleet Hunt.
// ABOUTME: Kept apart from the rules so a page that only shows the times doesn't load the rules.
import type { Pace } from '../../engine/pace'

/** Seconds to choose an action each round, at each pace. */
export const PACE_SECONDS: Record<Pace, number> = { quick: 15, normal: 20, relaxed: 30 }
