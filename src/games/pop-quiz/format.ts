// ABOUTME: How Pop Quiz writes things out: a tiebreaker number with its unit, points, places with ties, and lists of names.
// ABOUTME: Shared by the phone and TV screens so both say the same words.
import type { FinishingOrder, PlayerId } from '../types'
import type { TiebreakView } from './roomViews'

/** "4,200 pounds", or "1969" when there is no unit (a year). */
export function amountText(value: number, unit: string): string {
  return unit === '' ? String(value) : `${value.toLocaleString('en-US')} ${unit}`
}

/** The typed text tidied as the player types: digits only, up to 9, with commas unless the answer is a year. */
export function tidyTyped(typed: string, unit: string): string {
  const digits = typed
    .replace(/\D/g, '')
    .replace(/^0+(?=\d)/, '')
    .slice(0, 9)
  if (digits === '') return ''
  return unit === '' ? digits : Number(digits).toLocaleString('en-US')
}

/** "1 point", "3 points". */
export function pointsText(points: number): string {
  return `${points} ${points === 1 ? 'point' : 'points'}`
}

/** "Ana", "Ana and Ben", "Ana, Ben and Cy". */
export function nameList(names: readonly string[]): string {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}

export interface Standing {
  player: PlayerId
  /** 1 for first; two tied for 1st are followed by 3rd. */
  rank: number
  tied: boolean
}

/** Everyone in finishing order with their place. */
export function standings(order: FinishingOrder): Standing[] {
  let rank = 1
  return order.flatMap((place) => {
    const rows = place.map((player) => ({ player, rank, tied: place.length > 1 }))
    rank += place.length
    return rows
  })
}

/** What the host's button does after a reveal, and so what the room is waiting for. */
export function nextLabel(view: {
  phase: string
  questionIndex: number
  questionCount: number
  scores: Record<PlayerId, number>
  tiebreak: { result: { another: boolean } | null } | null
}): string {
  if (view.phase === 'title') return 'Start the quiz'
  if (view.phase === 'tiebreak-reveal') return view.tiebreak?.result?.another ? 'Next tiebreaker' : 'Final standings'
  if (view.questionIndex + 1 < view.questionCount) return 'Next question'
  const points = Object.values(view.scores)
  const best = Math.max(...points)
  return points.filter((score) => score === best).length > 1 ? 'Tiebreaker' : 'Final standings'
}

/** What a tiebreaker settled, in one line. */
export function tiebreakOutcome(tiebreak: TiebreakView, names: Record<PlayerId, string>): string {
  const result = tiebreak.result!
  const closest = nameList(result.closest.map((id) => names[id]))
  if (result.closest.length === 1) return `${closest} wins the tiebreaker`
  return result.another ? `Still level: ${closest} go again` : `Still level: ${closest} share first place`
}
