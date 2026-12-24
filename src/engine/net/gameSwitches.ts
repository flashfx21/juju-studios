// ABOUTME: Which games an admin has switched off, in the Realtime Database: gamesOff/{gameId} is true while a game is off.
// ABOUTME: Anyone may read the list, so the lobby and the TV can leave those games out; only admins change it.

import { onValue, ref, remove, set } from 'firebase/database'
import { firebaseBackend } from './firebase'

function gamesOffRef(path = '') {
  return ref(firebaseBackend().database, path ? `gamesOff/${path}` : 'gamesOff')
}

/** Calls back with the ids of the games switched off, and again on every change. A list that can't be read counts as empty. Returns a stop function. */
export function watchGamesOff(onChange: (ids: string[]) => void): () => void {
  return onValue(
    gamesOffRef(),
    (snapshot) => {
      const value = (snapshot.val() as Record<string, unknown> | null) ?? {}
      onChange(Object.keys(value).filter((id) => value[id] === true))
    },
    () => onChange([]),
  )
}

/** Admin only: switches a game off, or back on. */
export function setGameOff(gameId: string, off: boolean): Promise<void> {
  return off ? set(gamesOffRef(gameId), true) : remove(gamesOffRef(gameId))
}
