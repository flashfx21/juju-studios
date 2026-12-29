// ABOUTME: Sketch Showdown's instructions on a room's TV before the game starts: the steps from its How to play page and who's in, with their team.
// ABOUTME: Display only: the host picks the settings and starts the game on their phone.
import { playerIds, type Room } from '../../engine/net/rooms'
import { TvInstructions } from '../room/TvInstructions'
import { howToPlay } from './howToPlay'
import { playsBots } from './roomTeams'
import { TEAM_LOOKS } from './teams'
import { manifest } from './manifest'

export function Instructions({ room }: { room: Room }) {
  // Against bots nobody picks a team, so no team shows beside a name.
  const teams = playsBots(playerIds(room), room.teams.bots) ? undefined : { looks: TEAM_LOOKS, picks: room.teams.picks }
  return (
    <TvInstructions room={room} title={manifest.title} steps={howToPlay.steps} scoring="The team that wins more rounds wins the game." teams={teams} />
  )
}
