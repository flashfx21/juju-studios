// ABOUTME: Groups saved games into the lobbies they were played in: the same room code, with no long break between games.
// ABOUTME: Pure. A lobby's id is its room code and the time of its first game, so a link to it stays good as games are added or deleted.

export interface PlayedGame {
  id: string
  game: string
  room: string
  at: number
  players: Record<string, { place: number; points: number }>
}

export interface PastLobby {
  id: string
  room: string
  /** When its first and last games were saved. */
  startedAt: number
  endedAt: number
  /** Its games, oldest first. */
  games: PlayedGame[]
}

/** A room code can come up again on another night: games in the same room more than this far apart are separate lobbies. */
export const SAME_LOBBY_MS = 6 * 60 * 60 * 1000

/** Every lobby with at least one saved game, newest first. */
export function pastLobbies(games: readonly PlayedGame[]): PastLobby[] {
  const lobbies: PastLobby[] = []
  const latest = new Map<string, PastLobby>()
  for (const game of [...games].sort((a, b) => a.at - b.at)) {
    const open = latest.get(game.room)
    if (open && game.at - open.endedAt <= SAME_LOBBY_MS) {
      open.games.push(game)
      open.endedAt = game.at
      continue
    }
    const lobby: PastLobby = { id: `${game.room}-${game.at}`, room: game.room, startedAt: game.at, endedAt: game.at, games: [game] }
    lobbies.push(lobby)
    latest.set(game.room, lobby)
  }
  return lobbies.sort((a, b) => b.startedAt - a.startedAt)
}

/** Each player's points and games across one lobby, most points first. */
export function lobbyTotals(lobby: PastLobby): { uid: string; points: number; games: number }[] {
  const totals = new Map<string, { uid: string; points: number; games: number }>()
  for (const game of lobby.games) {
    for (const [uid, result] of Object.entries(game.players)) {
      const row = totals.get(uid) ?? { uid, points: 0, games: 0 }
      row.points += result.points
      row.games += 1
      totals.set(uid, row)
    }
  }
  return [...totals.values()].sort((a, b) => b.points - a.points || a.uid.localeCompare(b.uid))
}
