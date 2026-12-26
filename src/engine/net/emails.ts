// ABOUTME: Each player's sign-in email, in the Realtime Database at emails/{uid}, so an admin can help someone back into their account.
// ABOUTME: A player writes only their own, and only the address they are signed in with; only that player and admins can read it.

import { onValue, ref, set } from 'firebase/database'
import { firebaseBackend } from './firebase'

/** Records the address this player is signed in with. The database refuses any other address. */
export function rememberEmail(uid: string, email: string): Promise<void> {
  return set(ref(firebaseBackend().database, `emails/${uid}`), email)
}

/** Admin only: every recorded sign-in email by player id, kept up to date. Returns a stop function. */
export function watchEmails(onChange: (emails: Record<string, string>) => void, onError: (error: Error) => void): () => void {
  return onValue(ref(firebaseBackend().database, 'emails'), (snapshot) => onChange((snapshot.val() as Record<string, string> | null) ?? {}), onError)
}
