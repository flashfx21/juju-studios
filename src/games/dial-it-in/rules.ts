// ABOUTME: Dial It In rules: each round a rotating clue giver sees a hidden target and picks one of two spectrum cards,
// ABOUTME: then everyone else guesses a number privately and scores by closeness. Pure logic, no screens.

import spectrumPack from '../../../packs/dial-it-in/spectrums.json'
import { freshFirst } from '../../engine/recentlyDealt'
import type { FinishingOrder, GameRules, PlayerId } from '../types'
import { manifest } from './manifest'

/** A pair of opposites. The dial runs from left (1) to right (the top of the range). */
export interface SpectrumCard {
  id: string
  left: string
  right: string
}

export const SPECTRUM_CARDS: SpectrumCard[] = spectrumPack

/** How wide the dial is: 1 to 50 is easier, 1 to 100 is the standard game. */
export type DialRange = 50 | 100

export const DIAL_RANGES: readonly DialRange[] = [50, 100]

export type TurnsEach = 1 | 2 | 3
export const TURNS_EACH: readonly TurnsEach[] = [1, 2, 3]

export interface DialItInSettings {
  range: DialRange
  /** Players who take turns giving the clue, in turn order. Leave out to have everyone give clues (bots can't). */
  clueGivers?: readonly PlayerId[]
  /** How many times the clue goes round each clue giver. Leave out for once each. */
  turnsEach?: TurnsEach
}

export const DEFAULT_SETTINGS: DialItInSettings = { range: 100 }

export interface Round {
  clueGiver: PlayerId
  /** The two cards the clue giver picks between, so a pair of opposites that doesn't suit the target can be passed over. */
  options: readonly [SpectrumCard, SpectrumCard]
  /** The card in play: null until the clue giver has picked one of the options. Nobody can guess before that. */
  card: SpectrumCard | null
  /** Secret until the reveal. Only the clue giver's phone may show it during guessing. */
  target: number
  /** Guesses by player id. A guess holds once submitted, unless the guesser unlocks it to change it. */
  guesses: Record<string, number>
  /** Guessers who unlocked their guess and haven't locked in again. Their guess counts as it stands if time runs out. */
  changing: PlayerId[]
  /** Points by guesser id, filled in at the reveal. Guessers who never answered score 0. */
  points: Record<string, number>
}

/** guessing: the clue giver picks a card, then guessers enter numbers. reveal: target and points on screen. over: every clue-giving turn is done. */
export type Phase = 'guessing' | 'reveal' | 'over'

export interface DialItInState {
  /** Turn order, which is also the clue-giver rotation. */
  players: readonly PlayerId[]
  range: DialRange
  /** One round per player, dealt at setup, in clue-giver order. */
  rounds: Round[]
  roundIndex: number
  phase: Phase
}

export type DialItInInput = { type: 'guess'; value: number } | { type: 'unlock' } | { type: 'choose'; option: number }

export const BULLSEYE_POINTS = 10

/**
 * 10 for a bullseye, one point less per step away, never below 0.
 * A step is 2 numbers on the 1 to 100 dial and 1 number on the 1 to 50 dial,
 * so both ranges score within the closest fifth of the dial.
 */
export function closenessPoints(guess: number, target: number, range: DialRange): number {
  const step = range / 50
  const stepsAway = Math.floor(Math.abs(guess - target) / step)
  return Math.max(0, BULLSEYE_POINTS - stepsAway)
}

export function currentRound(state: DialItInState): Round {
  return state.rounds[state.roundIndex]
}

/** The card a round is played on: the clue giver's pick, or the first option when the round ended before they picked. */
export function cardInPlay(round: Round): SpectrumCard {
  return round.card ?? round.options[0]
}

/** Whether this guesser has a guess in and isn't changing it. */
export function isLockedIn(round: Round, player: PlayerId): boolean {
  return player in round.guesses && !round.changing.includes(player)
}

/** Everyone except this round's clue giver. */
export function guessersFor(state: DialItInState, round: Round): PlayerId[] {
  return state.players.filter((player) => player !== round.clueGiver)
}

/** Each player's points across all revealed rounds, by player id. */
export function totalScores(state: DialItInState): Record<string, number> {
  const totals: Record<string, number> = {}
  for (const player of state.players) totals[player] = 0
  for (const round of state.rounds) {
    for (const [playerId, points] of Object.entries(round.points)) {
      totals[playerId] += points
    }
  }
  return totals
}

function isValidGuess(value: unknown, range: DialRange): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= range
}

function revealRound(state: DialItInState): DialItInState {
  const round = currentRound(state)
  const points: Record<string, number> = {}
  for (const guesser of guessersFor(state, round)) {
    const guess = round.guesses[guesser]
    points[guesser] = guess === undefined ? 0 : closenessPoints(guess, round.target, state.range)
  }
  const rounds = state.rounds.map((r, i) => (i === state.roundIndex ? { ...r, card: cardInPlay(r), points } : r))
  return { ...state, rounds, phase: 'reveal' }
}

function startNextRound(state: DialItInState): DialItInState {
  const nextIndex = state.roundIndex + 1
  if (nextIndex >= state.rounds.length) return { ...state, phase: 'over' }
  return { ...state, roundIndex: nextIndex, phase: 'guessing' }
}

export const rules: GameRules<DialItInState, DialItInSettings, DialItInInput> = {
  /** Players arrive in turn order; that order (or the clue givers named in settings) is the clue-giver rotation. */
  setup(players, settings, ctx) {
    if (players.length < manifest.players.min) {
      throw new Error(`${manifest.title} needs at least ${manifest.players.min} players.`)
    }
    const givers = (settings.clueGivers ?? players).filter((player) => players.includes(player))
    if (givers.length === 0) throw new Error(`${manifest.title} needs at least one clue giver.`)
    const order = Array.from({ length: settings.turnsEach ?? 1 }, () => givers).flat()
    if (order.length > SPECTRUM_CARDS.length) {
      throw new Error(`The spectrum pack has only ${SPECTRUM_CARDS.length} cards for ${order.length} rounds.`)
    }
    const cards = freshFirst(SPECTRUM_CARDS, (card) => card.id, ctx.recent ?? [], ctx.random)
    // Each round's second option comes from the cards after everyone's first, going round the pack again in a long game.
    const second = (i: number) => {
      const index = (order.length + i) % cards.length
      return cards[index === i ? (i + 1) % cards.length : index]
    }
    const rounds = order.map((player, i): Round => ({
      clueGiver: player,
      options: [cards[i], second(i)],
      card: null,
      target: 1 + Math.floor(ctx.random() * settings.range),
      guesses: {},
      changing: [],
      points: {},
    }))
    return { players, range: settings.range, rounds, roundIndex: 0, phase: 'guessing' }
  },

  /**
   * choose: the clue giver picks one of the round's two cards, once. guess: an in-range guess from a guesser who isn't
   * locked in, once the card is picked. unlock: while the round is still open, a locked-in guesser may change their guess;
   * the earlier one counts if time runs out first. The round reveals once every guesser is locked in.
   */
  onInput(state, player, input) {
    if (state.phase !== 'guessing') return state
    const round = currentRound(state)
    const withRound = (change: Partial<Round>): DialItInState => ({
      ...state,
      rounds: state.rounds.map((r, i) => (i === state.roundIndex ? { ...r, ...change } : r)),
    })
    if (input.type === 'choose') {
      const picked = input.option === 0 || input.option === 1 ? round.options[input.option] : undefined
      return player === round.clueGiver && round.card === null && picked ? withRound({ card: picked }) : state
    }
    const guessers = guessersFor(state, round)
    if (!guessers.includes(player) || round.card === null) return state

    if (input.type === 'unlock') {
      return isLockedIn(round, player) ? withRound({ changing: [...round.changing, player] }) : state
    }
    if (input.type !== 'guess' || isLockedIn(round, player)) return state
    if (!isValidGuess(input.value, state.range)) return state

    const updated = withRound({
      guesses: { ...round.guesses, [player]: input.value },
      changing: round.changing.filter((id) => id !== player),
    })
    const everyoneLockedIn = guessers.every((guesser) => isLockedIn(currentRound(updated), guesser))
    return everyoneLockedIn ? revealRound(updated) : updated
  },

  /** Guessing time up: reveal (on the first card if the clue giver never picked). Reveal time up: next clue giver, or the game ends. */
  onTimer(state) {
    if (state.phase === 'guessing') return revealRound(state)
    if (state.phase === 'reveal') return startNextRound(state)
    return state
  },

  isOver(state) {
    return state.phase === 'over'
  },

  finishingOrder(state) {
    const totals = totalScores(state)
    const byScore = new Map<number, PlayerId[]>()
    for (const player of state.players) {
      const score = totals[player]
      byScore.set(score, [...(byScore.get(score) ?? []), player])
    }
    const places: FinishingOrder = [...byScore.entries()]
      .sort(([a], [b]) => b - a)
      .map(([, ids]) => ids)
    return places
  },
}
