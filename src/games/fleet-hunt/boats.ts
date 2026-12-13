// ABOUTME: Fleet Hunt's boats as data: hit points, how far each moves, which shots it can fire, its ability and the wait between uses.
// ABOUTME: Only the Frigate is defined; tuning a boat is editing its numbers here, not the rules.

export type ShotType = 'precision' | 'wide-net'
export const SHOT_TYPES: readonly ShotType[] = ['precision', 'wide-net']

export interface Boat {
  name: string
  /** Hit points at the start of the game. */
  hp: number
  /** The most orthogonal steps one Move action takes. */
  move: number
  shots: readonly ShotType[]
  /** The id of the boat's ability, or null for a boat without one. No ability is built. */
  ability: string | null
  /** Rounds to wait between uses of the ability; 0 for a boat without one. */
  cooldown: number
}

export type BoatId = 'frigate'

export const BOATS: Record<BoatId, Boat> = {
  frigate: { name: 'Frigate', hp: 3, move: 2, shots: ['precision', 'wide-net'], ability: null, cooldown: 0 },
}

/** The boat every ship is while the host's Boats setting is "Frigate only". */
export const BASELINE_BOAT: BoatId = 'frigate'
