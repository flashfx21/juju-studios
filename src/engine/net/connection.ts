// ABOUTME: Whether this device is in touch with the database right now. A phone that drops off Wi-Fi keeps its screen
// ABOUTME: but stops getting the game and holds what the player taps until it is back, so the room page can say so.

import { onValue, ref } from 'firebase/database'
import { firebaseBackend } from './firebase'

/** Calls back with whether the database is reachable, and again on every change. Returns a stop function. */
export function watchConnected(onChange: (connected: boolean) => void): () => void {
  return onValue(ref(firebaseBackend().database, '.info/connected'), (snapshot) => onChange(snapshot.val() === true))
}
