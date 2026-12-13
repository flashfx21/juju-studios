// ABOUTME: The team roster shown after the host taps Start in a team game: both teams with every player's color and symbol,
// ABOUTME: on each phone (your own team called out; the host starts the game or goes back) and on the room's TV.
import type { ComponentType, CSSProperties, ReactNode } from 'react'
import type { PlayerId } from '../types'
import { PlayerDot } from './RoomPage'
import { rosterTeamOf, TEAM_INDEXES, type TeamLook } from './teamPicks'
import { TvFrame } from './TvFrame'
import type { PlayerLook } from './usePlayerLooks'
import './Teams.css'

type Roster = readonly [readonly PlayerId[], readonly PlayerId[]]

function teamColors(look: TeamLook): CSSProperties {
  return { '--team': look.color, '--team-ink': look.ink } as CSSProperties
}

/** A team's badge shape and name on its color. */
export function TeamBadge({ look }: { look: TeamLook }) {
  return (
    <span className="team-badge" style={teamColors(look)}>
      <span aria-hidden="true">{look.badge}</span> {look.name}
    </span>
  )
}

interface TeamCardProps {
  look: TeamLook
  /** How many players are on the team. */
  count: number
  /** One list item per player. */
  children: ReactNode
  /** Under the players, such as a Join button. */
  footer?: ReactNode
}

/** One team on a phone: its badge and name with a head count over its players. */
export function TeamCard({ look, count, children, footer }: TeamCardProps) {
  return (
    <section className="team-card" style={teamColors(look)} aria-label={`${look.name}: ${count} ${count === 1 ? 'player' : 'players'}`}>
      <p className="team-card__name">
        <span aria-hidden="true">{look.badge}</span> {look.name}
        <span className="team-card__count" aria-hidden="true">
          {count}
        </span>
      </p>
      <ul className="team-card__players">
        {children}
        {count === 0 && <li className="team-card__empty">Nobody yet</li>}
      </ul>
      {footer}
    </section>
  )
}

/** A player in a team list: their dot and name, with "(you)" on this phone's own player. */
export function TeamPlayer({ look, isMe }: { look: PlayerLook | undefined; isMe: boolean }) {
  return (
    <>
      {look && <PlayerDot look={look} />}
      <span className={isMe ? 'team-card__who team-card__who--me' : 'team-card__who'}>
        {look?.name ?? 'Player'}
        {isMe ? ' (you)' : ''}
      </span>
    </>
  )
}

interface TeamRosterProps {
  Title: ComponentType
  teamLooks: readonly [TeamLook, TeamLook]
  roster: Roster
  looks: Record<PlayerId, PlayerLook>
  /** This phone's player. */
  me: PlayerId
  isHost: boolean
  /** Why the game can't start from this roster, when it can't. */
  problem?: string
  onStart: () => void
  onBack: () => void
}

/** The roster on a phone. Only the host gets the buttons. */
export function TeamRoster({ Title, teamLooks, roster, looks, me, isHost, problem, onStart, onBack }: TeamRosterProps) {
  const mine = rosterTeamOf(roster, me)
  return (
    <div className="team-roster" data-testid="team-roster">
      <Title />
      <p className="team-roster__mine" role="status" data-testid="team-roster-mine">
        {mine === null ? (
          "Teams were set before you joined. You'll be in the next game."
        ) : (
          <>
            You are on <TeamBadge look={teamLooks[mine]} />
          </>
        )}
      </p>
      <div className="team-cards">
        {TEAM_INDEXES.map((team) => (
          <TeamCard key={team} look={teamLooks[team]} count={roster[team].length}>
            {roster[team].map((id) => (
              <li key={id} className="team-card__player" data-testid={`team-roster-player-${id}`}>
                <TeamPlayer look={looks[id]} isMe={id === me} />
              </li>
            ))}
          </TeamCard>
        ))}
      </div>
      {isHost ? (
        <>
          <button type="button" className="phone-button" data-testid="team-roster-start" onClick={onStart}>
            Start the game
          </button>
          <button type="button" className="phone-link phone-link--quiet" data-testid="team-roster-back" onClick={onBack}>
            Back to change teams
          </button>
          {problem && (
            <p className="room-status" role="alert" data-testid="team-roster-problem">
              {problem}
            </p>
          )}
        </>
      ) : (
        <p className="room-status" role="status">
          Waiting for the host to start the game
        </p>
      )}
    </div>
  )
}

interface TvTeamRosterProps {
  /** The game's name, in the TV's header. */
  title: string
  teamLooks: readonly [TeamLook, TeamLook]
  roster: Roster
  looks: Record<PlayerId, PlayerLook>
}

/** The roster on the room's TV. Display only: the host starts the game on their phone. */
export function TvTeamRoster({ title, teamLooks, roster, looks }: TvTeamRosterProps) {
  return (
    <TvFrame title={title} aside="Teams" status="Find your team. The host starts the game on their phone">
      <div className="tv-roster" data-testid="tv-team-roster">
        {TEAM_INDEXES.map((team) => (
          <section key={team} className="tv-roster__team" style={teamColors(teamLooks[team])} aria-label={teamLooks[team].name}>
            <p className="tv-roster__name">
              <span aria-hidden="true">{teamLooks[team].badge}</span> {teamLooks[team].name}
            </p>
            <ul className="tv-roster__players">
              {roster[team].map((id) => (
                <li key={id} className="tv-roster__player" data-testid={`tv-roster-player-${id}`}>
                  {looks[id] && <PlayerDot look={looks[id]} size={46} />}
                  <span className="tv-roster__who">{looks[id]?.name ?? 'Player'}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </TvFrame>
  )
}
