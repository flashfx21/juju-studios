// ABOUTME: Pop Quiz on a room's TV: before the game, how to play and who's in (or Class Not In Session while the game is
// ABOUTME: switched off); during it, the TV screens from the room's public view. Display only: the host's phone runs the game.
import { usePopQuizSwitch } from '../../app/useClosedGames'
import { popQuizOpen } from '../../engine/net/popQuiz'
import type { Room } from '../../engine/net/rooms'
import { TvFrame } from '../room/TvFrame'
import { usePlayerLooks } from '../room/usePlayerLooks'
import { useSecondsLeft } from '../room/useSecondsLeft'
import { Instructions } from './Instructions'
import type { PublicView } from './roomViews'
import { TvScreen } from './TvScreen'
import { popQuizLabel, popQuizStatus } from './tvText'
import { manifest } from './manifest'

export function TvGame({ room }: { room: Room }) {
  const view = room.play ? (JSON.parse(room.play.state) as PublicView) : null
  const looks = usePlayerLooks(room, view?.players ?? [])
  const secondsLeft = useSecondsLeft(view?.phase === 'quiz' ? (room.play?.deadline ?? null) : null)

  const settings = usePopQuizSwitch()

  if (!view) {
    if (settings === null) return null
    if (popQuizOpen(settings)) return <Instructions room={room} />
    return (
      <TvFrame title={manifest.title} status="Class Not In Session">
        <p className="pq-tv-closed" data-testid="pq-tv-not-in-session">
          Class Not In Session
        </p>
      </TvFrame>
    )
  }

  return (
    <TvFrame title={manifest.title} aside={popQuizLabel(view)} status={popQuizStatus(view)}>
      <TvScreen view={view} looks={looks} host={looks[room.host]} secondsLeft={secondsLeft} />
    </TvFrame>
  )
}
