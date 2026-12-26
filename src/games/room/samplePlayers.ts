// ABOUTME: The made-up players every game's sample screens share, so the Screens page shows the same seven people in every game.
// ABOUTME: Juju is the player whose phone is shown, and the host. Three more fill a ten-player room for samples that ask for one.
import { PLAYER_COLORS, type PlayerColorId } from '../../ui/playerColors'
import type { PlayerSymbolId } from '../../ui/playerSymbols'
import { useLobbyStyle } from '../../ui/themes/useLobbyStyle'
import type { PlayerId, RulesContext } from '../types'
import type { PlayerLook } from './usePlayerLooks'

interface SamplePlayer {
  id: PlayerId
  name: string
  initials: string
  color: PlayerColorId
  symbol: PlayerSymbolId
}

const PLAYERS: SamplePlayer[] = [
  { id: 'juju', name: 'Juju', initials: 'JUJ', color: 'teal', symbol: 'fox' },
  { id: 'kalibear', name: 'KaliBear', initials: 'KAL', color: 'pink', symbol: 'bear' },
  { id: 'rubyred', name: 'RubyRed', initials: 'RBY', color: 'red', symbol: 'star' },
  { id: 'sadrique', name: 'Sadrique', initials: 'SAD', color: 'blue', symbol: 'rocket' },
  { id: 'geegee', name: 'GeeGee', initials: 'GEE', color: 'gold', symbol: 'owl' },
  { id: 'jmohawk', name: 'JMohawk', initials: 'JMO', color: 'purple', symbol: 'wolf' },
  { id: 'angie', name: 'Angie', initials: 'ANG', color: 'orange', symbol: 'cat' },
  { id: 'unclemo', name: 'UncleMo', initials: 'MO', color: 'olive', symbol: 'lion' },
  { id: 'nanabee', name: 'NanaBee', initials: 'NAN', color: 'brown', symbol: 'bee' },
  { id: 'dexter', name: 'Dexter', initials: 'DEX', color: 'silver', symbol: 'robot' },
]

/** How many players a sample game has unless it asks for a fuller room. */
const USUAL_COUNT = 7

/** The player whose phone the samples show. Also the host. */
export const SAMPLE_ME: PlayerId = 'juju'

/** The first `count` sample players, Juju first: seven unless a sample asks for more (up to ten). */
export function samplePlayerIds(count = USUAL_COUNT): PlayerId[] {
  return PLAYERS.slice(0, count).map((player) => player.id)
}

export const SAMPLE_NAMES: Record<PlayerId, string> = Object.fromEntries(PLAYERS.map((player) => [player.id, player.name]))

/** Every sample player's look in the current style, as a room would give it. Arcade shows initials, not symbols. */
export function useSampleLooks(): Record<PlayerId, PlayerLook> {
  const style = useLobbyStyle()
  return Object.fromEntries(
    PLAYERS.map(({ id, name, initials, color, symbol }) => [
      id,
      { name, initials, color: PLAYER_COLORS[style][color], symbol: style === 'arcade' ? undefined : symbol },
    ]),
  )
}

/** What a sample's buttons pass to the rules, so tapping through a sample plays the real game from that moment. */
export function sampleContext(): RulesContext {
  return { now: Date.now(), random: Math.random }
}
