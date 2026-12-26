// ABOUTME: Plans merging one person's two accounts: which saved games and admin score changes move from the spare account to the one they keep.
// ABOUTME: Pure. Only what still counts for the spare moves; in a game both accounts played, the kept account's result stands and the spare's is dropped.
import { countsFrom, type ScoreAdjustment, type ScoreResets, type ScoredGame } from './leaderboard'

export interface MergePlan {
  /** Ids of saved games whose entry moves to the kept account. */
  games: string[]
  /** Ids of saved games both accounts are in: the kept account's entry stands and the spare's is dropped, since one person has one result a game. */
  shared: string[]
  /** Ids of admin score changes that move. */
  adjustments: string[]
  /** Points that move: from the games and the score changes together. */
  points: number
}

/** What moves from `from` to `into`. Games and changes from before the spare's last reset don't count for it, so they stay. */
export function planMerge(
  games: readonly (ScoredGame & { id: string })[],
  adjustments: readonly ScoreAdjustment[],
  resets: ScoreResets,
  from: string,
  into: string,
): MergePlan {
  const since = countsFrom(from, resets)
  const plan: MergePlan = { games: [], shared: [], adjustments: [], points: 0 }
  for (const game of games) {
    const mine = game.players[from]
    if (!mine || game.at <= since) continue
    if (game.players[into]) {
      plan.shared.push(game.id)
      continue
    }
    plan.games.push(game.id)
    plan.points += mine.points
  }
  for (const adjustment of adjustments) {
    if (adjustment.uid !== from || adjustment.at <= since) continue
    plan.adjustments.push(adjustment.id)
    plan.points += adjustment.points
  }
  return plan
}
