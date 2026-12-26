// ABOUTME: Dibs words and numbers for screens: claim times as "4.2 s", why a player scored what they did in a round,
// ABOUTME: and a challenge in words: who challenged and why, who has voted which way so far, and what the verdict means for everyone.
import type { PlayerId } from '../types'
import { failedChallengeCost, type Challenge, type ChallengeMode, type ChallengeReason, type Claim, type DibsSettings, type PlayerResult, type Round } from './rules'

export const CHALLENGE_MODE_NAMES: Record<ChallengeMode, string> = { civilized: 'Civilized', chaos: 'Chaos' }

export const REASON_NAMES: Record<ChallengeReason, string> = {
  'doesnt-fit': "Doesn't fit",
  'made-up': 'Made up',
  padding: 'Padding',
  duplicate: 'Duplicate',
}

const ORDINALS = ['1st', '2nd', '3rd']

function ordinal(n: number): string {
  return ORDINALS[n - 1] ?? `${n}th`
}

function pointsText(points: number): string {
  return `${points} ${points === 1 ? 'point' : 'points'}`
}

/** Milliseconds after the letter dropped, as "4.2 s". */
export function secondsAt(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`
}

/** Why a player scored what they did this round, as "2nd good answer: 4 points. Dibs on it: +1". */
export function reasonText(result: PlayerResult): string {
  let text: string
  if (result.answer === null) text = 'No answer: 0 points'
  else if (!result.valid) text = 'Voted out: 0 points'
  else if (result.speedRank !== null && result.speedRank <= ORDINALS.length)
    text = `${ordinal(result.speedRank)} good answer: ${pointsText(result.points)}`
  else text = `Good answer: ${pointsText(result.points)}`
  if (result.dibsBonus > 0) text = `${text}. Dibs on it: +${result.dibsBonus}`
  return result.penalty > 0 ? `${text}. Failed challenge: -${result.penalty}` : text
}

/** The claim's "Taken" callouts, one per player who tried the same answer after it: "0.3 s before Wife". */
export function bounceText(round: Round, claim: Claim, names: Record<PlayerId, string>): string[] {
  return round.bounces
    .filter((bounce) => bounce.owner === claim.player)
    .map((bounce) => `${secondsAt(bounce.at - claim.at)} before ${names[bounce.player]}`)
}

/** "Juju", "Juju and JMohawk", "Juju, JMohawk and Angie". */
function listed(items: string[]): string {
  return items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`
}

/** Who challenged an answer, each with their reason when they gave one: "Juju (Doesn't fit), JMohawk (Duplicate)". */
export function challengersText(challenge: Challenge, names: Record<PlayerId, string>): string {
  return challenge.challengers
    .map((id) => {
      const reason = challenge.reasons?.[id]
      return reason ? `${names[id]} (${REASON_NAMES[reason]})` : names[id]
    })
    .join(', ')
}

/** How many of the voters have voted: "4 of 6 votes in". */
export function votesInText(challenge: Challenge, voters: readonly PlayerId[]): string {
  return `${Object.keys(challenge.votes).length} of ${voters.length} votes in`
}

/** A vote by name: who voted Valid and who voted Not valid, each in the order they voted, and the voters still to vote. */
export interface VoteSides {
  valid: PlayerId[]
  notValid: PlayerId[]
  waiting: PlayerId[]
}

export function voteSides(challenge: Challenge, voters: readonly PlayerId[]): VoteSides {
  const voted = Object.keys(challenge.votes)
  return {
    valid: voted.filter((id) => challenge.votes[id] === 'valid'),
    notValid: voted.filter((id) => challenge.votes[id] === 'not-valid'),
    waiting: voters.filter((id) => !(id in challenge.votes)),
  }
}

/** What a decided challenge means, in words: who scores 0, who loses points, and what happens to the challenge itself. */
export function verdictText(challenge: Challenge, settings: DibsSettings, names: Record<PlayerId, string>): string {
  const kept = challenge.outcome === 'valid'
  const several = challenge.challengers.length > 1
  const cost = failedChallengeCost(settings)
  if (settings.challenges === 'chaos') {
    const challengers = challenge.challengers.map((id) => names[id]).join(', ')
    return kept
      ? `The answer stands. ${challengers} ${several ? 'each lose' : 'loses'} ${pointsText(cost)}.`
      : `${names[challenge.author]} scores 0 this round. Everyone after moves up.`
  }
  const challengers = listed(challenge.challengers.map((id) => names[id]))
  if (kept) {
    return several
      ? `The answer stands. ${challengers}'s challenges failed: -${pointsText(cost)} each, challenges spent.`
      : `The answer stands. ${challengers}'s challenge failed: -${pointsText(cost)}, challenge spent.`
  }
  return `Voted out. ${names[challenge.author]} scores 0 this round. ${challengers} ${several ? 'get their challenges back' : 'gets the challenge back'}.`
}
