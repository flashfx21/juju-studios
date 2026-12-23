// ABOUTME: How long each pace gives in Pop Quiz: a normal question, a long one (some arithmetic, say) and a tiebreaker.
// ABOUTME: Kept apart from the rules so a page that only shows the times doesn't load the rules.
import type { Pace } from '../../engine/pace'

/** Seconds to answer at each pace, by what is being asked. */
export const PACE_SECONDS: Record<'normal' | 'long' | 'tiebreaker', Record<Pace, number>> = {
  normal: { quick: 15, normal: 25, relaxed: 40 },
  long: { quick: 45, normal: 60, relaxed: 90 },
  tiebreaker: { quick: 20, normal: 30, relaxed: 45 },
}
