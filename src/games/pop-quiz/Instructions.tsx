// ABOUTME: Pop Quiz's instructions on a room's TV before the game starts: the steps from its How to play page and who's in,
// ABOUTME: with the host marked apart from the players. Display only: the host starts the game on their phone.
import type { Room } from '../../engine/net/rooms'
import { TvInstructions } from '../room/TvInstructions'
import { howToPlay } from './howToPlay'
import { manifest } from './manifest'

export function Instructions({ room }: { room: Room }) {
  return (
    <TvInstructions
      room={room}
      title={manifest.title}
      steps={howToPlay.steps}
      scoring="1 point for every right answer. A tie for first goes to the closest-guess tiebreaker at the end of the quiz."
      hostPlays={false}
    />
  )
}
