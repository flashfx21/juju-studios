// ABOUTME: Dibs in a room: the public state every phone may read (the letter before it drops, answers during the race
// ABOUTME: and Taken bounces are all masked; votes are open, by name, as they come in), and each player's private view (their own answer and note).
import type { PlayerId } from '../types'
import { currentRound, type DibsState, type Note, type Round } from './rules'

/** What one player alone may see: their accepted answer and last bounce during the race. */
export interface PrivateView {
  roundIndex: number
  /** Which letter the note and answer belong to, so a Deal again drops them. */
  dealtAgain: number
  answer?: string
  note?: Note
}

function maskRound(round: Round): Round {
  return {
    ...round,
    category: { ...round.category, id: '', name: '' },
    letter: '',
  }
}

/**
 * The state with every secret masked: rounds not yet played show nothing; the letter stays hidden until it drops;
 * during the race answers show only who has answered; notes are private. Votes are public as they are cast: who voted Valid and who voted Not valid. Challengers and their reasons are public from the moment they challenge.
 */
export function publicState(state: DibsState): DibsState {
  return {
    ...state,
    rounds: state.rounds.map((round, i) => {
      if (i > state.roundIndex && state.phase !== 'over') return maskRound(round)
      if (i < state.roundIndex || state.phase === 'over') return { ...round, notes: {} }
      const shown: Round = { ...round, notes: {} }
      if (state.phase === 'category') shown.letter = ''
      if (state.phase === 'race') {
        shown.claims = round.claims.map((claim) => ({
          ...claim,
          text: '',
          at: 0,
        }))
        shown.bounces = []
      }
      return shown
    }),
  }
}

export function privateView(state: DibsState, player: PlayerId): PrivateView {
  const round = currentRound(state)
  const view: PrivateView = {
    roundIndex: state.roundIndex,
    dealtAgain: round.dealtAgain,
  }
  if (state.phase === 'race') {
    const claim = round.claims.find((c) => c.player === player)
    if (claim) view.answer = claim.text
    if (round.notes[player]) view.note = round.notes[player]
  }
  return view
}

/** What this phone shows: the public state with its own answer and note put back in. */
export function stateForPhone(shared: DibsState, mine: PrivateView | null, player: PlayerId): DibsState {
  if (!mine || mine.roundIndex !== shared.roundIndex) return shared
  const round = currentRound(shared)
  if (shared.phase === 'race' && mine.dealtAgain === round.dealtAgain) {
    const claims = round.claims.map((claim) => (claim.player === player && mine.answer ? { ...claim, text: mine.answer } : claim))
    const notes = mine.note ? { [player]: mine.note } : {}
    return withRound(shared, { ...round, claims, notes })
  }
  return shared
}

function withRound(state: DibsState, round: Round): DibsState {
  return {
    ...state,
    rounds: state.rounds.map((r, i) => (i === state.roundIndex ? round : r)),
  }
}
