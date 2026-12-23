// ABOUTME: The words around Pop Quiz's TV screens: the label in the header and the status in the bar along the bottom.
// ABOUTME: The host moves the game on from their phone, so the bar tells them when.
import { nextLabel } from './format'
import type { PublicView } from './roomViews'

/** "Quiz open", "Question 3 of 12", "Tiebreaker" or "Game over". */
export function popQuizLabel(view: PublicView): string {
  if (view.phase === 'title') return 'Getting ready'
  if (view.phase === 'quiz') return 'Quiz open'
  if (view.phase === 'over') return 'Game over'
  if (view.phase === 'tiebreak') return 'Tiebreaker'
  return `Question ${view.reviewIndex + 1} of ${view.questionCount}`
}

/** Where the game is, and that the host moves it on from their phone. */
export function popQuizStatus(view: PublicView): string {
  if (view.phase === 'over') return 'Game over. The answers are on your phone'
  if (view.phase === 'quiz') return `${view.submitted.length} of ${view.players.length} submitted. Answer on your phone`
  return `Host: tap ${nextLabel(view)} on your phone`
}
