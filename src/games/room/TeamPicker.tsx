// ABOUTME: The teams in a team game's waiting room: the host's choice of how teams are made (random, players pick, host assigns)
// ABOUTME: and both teams as they stand. Players join a team in pick mode; the host can move anyone and shuffle a random split.
import type { TeamMode } from '../../engine/net/rooms'
import { TEAM_MODES } from '../../engine/net/rooms'
import { OptionRow } from '../../ui/OptionRow'
import type { PlayerId } from '../types'
import { PlayerDot } from './RoomPage'
import { TeamCard, TeamPlayer } from './TeamRoster'
import { TEAM_INDEXES, type PickedTeams, type TeamIndex, type TeamLook } from './teamPicks'
import type { PlayerLook } from './usePlayerLooks'
import '../../ui/OptionRow.css'
import './Teams.css'

const MODE_NAMES: Record<TeamMode, string> = { random: 'Random', pick: 'Players pick', assign: 'Host assigns' }

/** What each mode asks of the host, and of everyone else. */
const MODE_NOTES: Record<TeamMode, { host: string; player: string }> = {
  random: {
    host: 'Teams are split at random. Shuffle for another split, or tap a player to move them.',
    player: 'Teams are split at random. The host can shuffle or move players.',
  },
  pick: {
    host: 'Everyone taps the team they want. Tap a player to move them.',
    player: 'Tap the team you want. You can switch until the host starts.',
  },
  assign: {
    host: 'Tap a player to move them to the other team.',
    player: 'The host is setting the teams.',
  },
}

interface TeamPickerProps extends PickedTeams {
  teamLooks: readonly [TeamLook, TeamLook]
  mode: TeamMode
  looks: Record<PlayerId, PlayerLook>
  /** This phone's player. */
  me: PlayerId
  isHost: boolean
  /** Why nobody picks a team in this game (such as playing the bots), shown in place of the teams. */
  fixed?: string
  /** Why these teams can't start yet, when they can't. */
  problem?: string | null
  onMode: (mode: TeamMode) => void
  /** Puts a player on a team: the host for anyone, a player for themselves in pick mode. */
  onPlace: (player: PlayerId, team: TeamIndex) => void
  onShuffle: () => void
}

export function TeamPicker({ teamLooks, mode, teams, unassigned, looks, me, isHost, fixed, problem, onMode, onPlace, onShuffle }: TeamPickerProps) {
  if (fixed) {
    return (
      <p className="room-status" data-testid="team-fixed-note">
        {fixed}
      </p>
    )
  }
  const mine = teams[0].includes(me) ? 0 : teams[1].includes(me) ? 1 : null
  const other = (team: TeamIndex): TeamIndex => (team === 0 ? 1 : 0)
  return (
    <div className="team-picker" data-testid="team-picker">
      {isHost && <OptionRow label="Teams" options={TEAM_MODES} names={MODE_NAMES} value={mode} onChoose={onMode} />}
      <p className="room-status" data-testid="team-mode-note">
        {isHost ? MODE_NOTES[mode].host : `Teams: ${MODE_NAMES[mode].toLowerCase()}. ${MODE_NOTES[mode].player}`}
      </p>
      <div className="team-cards">
        {TEAM_INDEXES.map((team) => (
          <TeamCard
            key={team}
            look={teamLooks[team]}
            count={teams[team].length}
            footer={
              mode === 'pick' && (
                <button
                  type="button"
                  className="option-row__button team-card__join"
                  aria-pressed={mine === team}
                  data-testid={`team-join-${team}`}
                  onClick={() => mine !== team && onPlace(me, team)}
                >
                  {mine === team ? `On ${teamLooks[team].name}` : `Join ${teamLooks[team].name}`}
                </button>
              )
            }
          >
            {teams[team].map((id) => (
              <li key={id}>
                {isHost ? (
                  <button
                    type="button"
                    className="team-card__player team-card__player--move"
                    aria-label={`Move ${looks[id]?.name ?? 'player'} to ${teamLooks[other(team)].name}`}
                    data-testid={`team-move-${id}`}
                    onClick={() => onPlace(id, other(team))}
                  >
                    <TeamPlayer look={looks[id]} isMe={id === me} />
                    <span className="team-card__arrow" aria-hidden="true">
                      {team === 0 ? '→' : '←'}
                    </span>
                  </button>
                ) : (
                  <span className="team-card__player" data-testid={`team-player-${id}`}>
                    <TeamPlayer look={looks[id]} isMe={id === me} />
                  </span>
                )}
              </li>
            ))}
          </TeamCard>
        ))}
      </div>
      {unassigned.length > 0 && (
        <div className="team-picker__unassigned" role="group" aria-labelledby="team-unassigned-label">
          <span className="option-row__label" id="team-unassigned-label">
            No team yet
          </span>
          <ul className="team-picker__waiting">
            {unassigned.map((id) => (
              <li key={id} className="team-picker__waiter" data-testid={`team-unassigned-${id}`}>
                <span className="team-card__player">
                  {looks[id] && <PlayerDot look={looks[id]} />}
                  <span className={id === me ? 'team-card__who team-card__who--me' : 'team-card__who'}>
                    {looks[id]?.name ?? 'Player'}
                    {id === me ? ' (you)' : ''}
                  </span>
                </span>
                {isHost &&
                  TEAM_INDEXES.map((team) => (
                    <button
                      key={team}
                      type="button"
                      className="team-picker__put"
                      style={{ background: teamLooks[team].color, color: teamLooks[team].ink }}
                      aria-label={`Put ${looks[id]?.name ?? 'player'} on ${teamLooks[team].name}`}
                      data-testid={`team-put-${id}-${team}`}
                      onClick={() => onPlace(id, team)}
                    >
                      <span aria-hidden="true">{teamLooks[team].badge}</span> {teamLooks[team].name}
                    </button>
                  ))}
              </li>
            ))}
          </ul>
        </div>
      )}
      {isHost && mode === 'random' && (
        <button type="button" className="option-row__button team-picker__shuffle" data-testid="team-shuffle" onClick={onShuffle}>
          Shuffle teams
        </button>
      )}
      {problem && (
        <p className="room-status team-picker__problem" role="status" data-testid="team-problem">
          {problem}
        </p>
      )}
    </div>
  )
}
