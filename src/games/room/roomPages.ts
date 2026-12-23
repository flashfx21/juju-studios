// ABOUTME: Which page each room game plays on, so Join, the lobby and a switching room know where to send a phone.
// ABOUTME: Pages are Solo play pages (#/playtest/<page>) while the games are in testing; the lobby has its own screen.

/** Game id to its room page. Games not listed can't be played in a room yet. */
const ROOM_PAGES: Record<string, string> = {
  'no-filler': 'no-filler-together',
  'pin-drop': 'pin-drop-together',
  chainword: 'chainword-together',
  'dial-it-in': 'dial-it-in-together',
  'dont-jinx-it': 'dont-jinx-it-together',
  'sketch-showdown': 'sketch-showdown-together',
  'zero-in': 'zero-in-together',
  dibs: 'dibs-together',
  'pop-quiz': 'pop-quiz-together',
}

export function roomPageFor(game: string): string | undefined {
  return ROOM_PAGES[game]
}

export const ROOM_GAMES = Object.keys(ROOM_PAGES)

/** The game a room page plays; undefined for a page that isn't a room's. */
export function gameOfRoomPage(page: string): string | undefined {
  return ROOM_GAMES.find((game) => ROOM_PAGES[game] === page)
}

/** Whether a Solo play page is a room's game page, which anyone in the room may open. */
export function isRoomPage(page: string): boolean {
  return Object.values(ROOM_PAGES).includes(page)
}
