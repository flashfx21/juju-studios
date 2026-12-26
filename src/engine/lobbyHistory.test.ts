// ABOUTME: Tests for grouping saved games into past lobbies and adding up a lobby's points.
// ABOUTME: Run with `npm test`.
import { describe, expect, it } from 'vitest'
import { lobbyTotals, pastLobbies, SAME_LOBBY_MS } from './lobbyHistory'

const HOUR = 60 * 60 * 1000
const game = (id: string, room: string, at: number, points: Record<string, number> = { ana: 80, bo: 20 }) => ({
  id,
  game: 'dibs',
  room,
  at,
  players: Object.fromEntries(Object.entries(points).map(([uid, p], i) => [uid, { place: i + 1, points: p }])),
})

describe('pastLobbies', () => {
  it('puts games from one room on one night together, oldest game first, newest lobby first', () => {
    const lobbies = pastLobbies([game('b', 'QWER', 2 * HOUR), game('x', 'ZXCV', 50 * HOUR), game('a', 'QWER', 1 * HOUR), game('c', 'QWER', 3 * HOUR)])
    expect(lobbies.map((lobby) => [lobby.room, lobby.games.map((g) => g.id)])).toEqual([
      ['ZXCV', ['x']],
      ['QWER', ['a', 'b', 'c']],
    ])
    expect(lobbies[1]).toMatchObject({ id: `QWER-${HOUR}`, startedAt: HOUR, endedAt: 3 * HOUR })
  })

  it('splits the same room code when the games are a long break apart', () => {
    const lobbies = pastLobbies([game('a', 'QWER', HOUR), game('b', 'QWER', HOUR + SAME_LOBBY_MS), game('c', 'QWER', HOUR + 2 * SAME_LOBBY_MS + 1)])
    expect(lobbies.map((lobby) => lobby.games.map((g) => g.id))).toEqual([['c'], ['a', 'b']])
  })

  it('has no lobbies without saved games', () => {
    expect(pastLobbies([])).toEqual([])
  })
})

describe('lobbyTotals', () => {
  it("adds up each player's points and games, most points first", () => {
    const [lobby] = pastLobbies([game('a', 'QWER', HOUR, { ana: 80, bo: 20 }), game('b', 'QWER', 2 * HOUR, { bo: 67, cy: 33 })])
    expect(lobbyTotals(lobby)).toEqual([
      { uid: 'bo', points: 87, games: 2 },
      { uid: 'ana', points: 80, games: 1 },
      { uid: 'cy', points: 33, games: 1 },
    ])
  })
})
