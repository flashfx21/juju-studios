// ABOUTME: The leaderboard (#/leaderboard): a plain table of every player's rank, games, average and total, overall or for one game.
// ABOUTME: Tap Total or Average to sort. Signed-in players only (scores live behind sign-in). Under 3 games sits apart when sorting by average.
import { useEffect, useState, type ReactNode } from 'react'
import { leaderboard, MIN_GAMES_FOR_AVERAGE, type LeaderboardSort, type Standing } from '../engine/leaderboard'
import { watchProfiles, type Profile } from '../engine/net/profiles'
import { watchScores, type Scores } from '../engine/net/scores'
import { LINEUP } from '../games/lineup'
import { ROOM_GAMES } from '../games/room/roomPages'
import { FrameTop, MenuItems } from '../ui/FrameMenu'
import { PLAYER_COLORS } from '../ui/playerColors'
import { useLobbyStyle } from '../ui/themes/useLobbyStyle'
import { PlayerBadge } from './PlayerBadge'
import { goBack, href } from './useHashRoute'
import { useSecretGames } from './useClosedGames'
import { useMe } from './useMe'
import './Leaderboard.css'

/** Games that can be played in a room, so can have scores, in lineup order. */
const BOARD_GAMES = LINEUP.filter((game) => ROOM_GAMES.includes(game.id))
const GAME_FILTERS = ['all', ...BOARD_GAMES.map((game) => game.id)]
const GAME_NAMES: Record<string, string> = Object.fromEntries([['all', 'All games'], ...BOARD_GAMES.map((game) => [game.id, game.title])])
const SORT_NAMES: Record<LeaderboardSort, string> = { total: 'Total', average: 'Average' }

function averageText(average: number | null): string {
  return average === null ? '-' : average.toFixed(1)
}

function BoardRow({ standing, profile, isMe }: { standing: Standing; profile: Profile | undefined; isMe: boolean }) {
  const style = useLobbyStyle()
  return (
    <tr data-rank={standing.rank ?? undefined} data-me={isMe || undefined} data-testid={`board-row-${standing.uid}`}>
      <td className="board-table__num">{standing.rank ?? '-'}</td>
      <th scope="row">
        <span className="board-table__who">
          <span className="board-table__dot" style={{ background: PLAYER_COLORS[style][profile?.color ?? 'silver'] }} aria-hidden="true" />
          <span className="board-table__name">{profile?.username ?? 'Former player'}</span>
          {isMe && <span className="board-table__you">you</span>}
        </span>
      </th>
      <td className="board-table__num">{standing.games}</td>
      <td className="board-table__num">{averageText(standing.average)}</td>
      <td className="board-table__num board-table__total" data-testid={`board-total-${standing.uid}`}>
        {Math.round(standing.total)}
      </td>
    </tr>
  )
}

/** A column heading that sorts the table by its column; the one in use says so to the eye and to a screen reader. */
function SortHeading({ column, sort, onSort }: { column: LeaderboardSort; sort: LeaderboardSort; onSort: (sort: LeaderboardSort) => void }) {
  const current = sort === column
  return (
    <th scope="col" className="board-table__num" aria-sort={current ? 'descending' : undefined}>
      <button type="button" className="board-table__sort" aria-pressed={current} data-testid={`board-sort-${column}`} onClick={() => onSort(column)}>
        {SORT_NAMES[column]}
        <span aria-hidden="true">{current ? ' ▼' : ''}</span>
      </button>
    </th>
  )
}

function Board({ uid }: { uid: string }) {
  const [scores, setScores] = useState<Scores | null>(null)
  const [profiles, setProfiles] = useState<Record<string, Profile>>({})
  const [problem, setProblem] = useState('')
  const [game, setGame] = useState('all')
  const [sort, setSort] = useState<LeaderboardSort>('total')
  const hidden = useSecretGames()

  useEffect(() => {
    const failed = (error: Error) => {
      console.error('Reading the leaderboard failed', error)
      setProblem("Couldn't load the leaderboard. Check you're online.")
    }
    const stopScores = watchScores(setScores, failed)
    const stopProfiles = watchProfiles(setProfiles, failed)
    return () => {
      stopScores()
      stopProfiles()
    }
  }, [])

  const board = scores ? leaderboard(scores.games, scores.adjustments, scores.resets, { game, sort }) : null
  const row = (standing: Standing) => <BoardRow key={standing.uid} standing={standing} profile={profiles[standing.uid]} isMe={standing.uid === uid} />
  const players = board ? board.ranked.length + board.unranked.length : 0

  return (
    <>
      <div className="board-filter">
        <label htmlFor="board-game">Game</label>
        <select id="board-game" value={game} data-testid="board-game" onChange={(event) => setGame(event.target.value)}>
          {GAME_FILTERS.filter((id) => !hidden.has(id)).map((id) => (
            <option key={id} value={id}>
              {GAME_NAMES[id]}
            </option>
          ))}
        </select>
        <span role="status" data-testid="board-facts">
          {board ? `${players} ${players === 1 ? 'player' : 'players'}, by ${SORT_NAMES[sort].toLowerCase()}` : ''}
        </span>
      </div>
      {problem && (
        <p className="board-problem" role="alert">
          {problem}
        </p>
      )}
      {!board && !problem && <p className="board-note">Loading the standings...</p>}
      {board && players === 0 && (
        <p className="board-note" data-testid="board-empty">
          No scores yet{game === 'all' ? '' : ` for ${GAME_NAMES[game]}`}. Play a game in a room with 3 or more people and the standings start here.
        </p>
      )}
      {board && players > 0 && (
        <table className="board-table" data-testid="board-table">
          <caption className="visually-hidden">
            {GAME_NAMES[game]}, by {SORT_NAMES[sort].toLowerCase()}
          </caption>
          <thead>
            <tr>
              <th scope="col" className="board-table__num">
                <abbr title="Rank">#</abbr>
              </th>
              <th scope="col">Player</th>
              <th scope="col" className="board-table__num">
                Games
              </th>
              <SortHeading column="average" sort={sort} onSort={setSort} />
              <SortHeading column="total" sort={sort} onSort={setSort} />
            </tr>
          </thead>
          {board.ranked.length > 0 && <tbody data-testid="board-ranked">{board.ranked.map(row)}</tbody>}
          {board.unranked.length > 0 && (
            <tbody data-testid="board-unranked">
              <tr className="board-table__group">
                <th scope="rowgroup" colSpan={5}>
                  Fewer than {MIN_GAMES_FOR_AVERAGE} games: not ranked by average yet
                </th>
              </tr>
              {board.unranked.map(row)}
            </tbody>
          )}
        </table>
      )}
      {board && players > 0 && <p className="board-note">Every game is worth 100 points. Average is points per game.</p>}
    </>
  )
}

/** The page around the table: wide, plain and left-aligned, with the same top-left menu as every phone screen. */
function BoardFrame({ children }: { children: ReactNode }) {
  return (
    <main className="board-page" aria-label="Leaderboard">
      <div className="board-page__inner">
        <FrameTop>{children}</FrameTop>
      </div>
    </main>
  )
}

export function Leaderboard() {
  const me = useMe()
  const signedIn = me.kind === 'signed-in' && me.profile

  return (
    <BoardFrame>
      <PlayerBadge />
      <h1 className="board-page__title">Leaderboard</h1>
      {me.kind === 'checking' ? null : signedIn ? (
        <Board uid={me.player.uid} />
      ) : (
        <>
          <p className="board-note">Sign in to see the standings.</p>
          <a className="board-button" href={href('sign-in')} data-testid="board-sign-in">
            Sign in
          </a>
        </>
      )}
      <MenuItems>
        <button type="button" data-testid="board-back" onClick={goBack}>
          Back
        </button>
        <a href={href('home')} data-testid="board-home">
          Home
        </a>
      </MenuItems>
    </BoardFrame>
  )
}
