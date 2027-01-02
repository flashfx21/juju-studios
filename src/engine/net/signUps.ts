// ABOUTME: Letting in players who signed up with a password: their request (signUps/{uid}) and an admin's yes (approved/{uid}).
// ABOUTME: A password doesn't prove an email is theirs, so the database treats an admin's yes like a verified email.

import { onValue, ref, remove, serverTimestamp, set, update } from 'firebase/database'
import { firebaseBackend } from './firebase'

/** Someone waiting to be let in, as Admin lists them. */
export interface SignUpRequest {
  uid: string
  /** The address they signed up with. The database refuses any other. */
  email: string
  /** What they typed so the admin knows who is asking. */
  name: string
  at: number
}

type SavedRequest = Omit<SignUpRequest, 'uid'>

function asRequest(uid: string, saved: Partial<SavedRequest>): SignUpRequest {
  return { uid, email: String(saved.email ?? ''), name: String(saved.name ?? ''), at: typeof saved.at === 'number' ? saved.at : 0 }
}

/** Asks an admin to let this account in. Asking again replaces the earlier request. */
export function askToJoin(uid: string, email: string, name: string): Promise<void> {
  return set(ref(firebaseBackend().database, `signUps/${uid}`), { email, name, at: serverTimestamp() })
}

/** Calls back with whether an admin has let this account in, and again on every change. Returns a stop function. */
export function watchApproved(uid: string, onChange: (approved: boolean) => void): () => void {
  return onValue(
    ref(firebaseBackend().database, `approved/${uid}`),
    (snapshot) => onChange(snapshot.val() === true),
    () => onChange(false),
  )
}

/** Calls back with this account's own request (null when there is none), and again on every change. Returns a stop function. */
export function watchMyRequest(uid: string, onChange: (request: SignUpRequest | null) => void): () => void {
  return onValue(
    ref(firebaseBackend().database, `signUps/${uid}`),
    (snapshot) => onChange(snapshot.exists() ? asRequest(uid, snapshot.val() as Partial<SavedRequest>) : null),
    () => onChange(null),
  )
}

/** Admin only: everyone waiting to be let in, oldest first, kept up to date. Returns a stop function. */
export function watchSignUpRequests(onChange: (requests: SignUpRequest[]) => void, onError: (error: Error) => void): () => void {
  return onValue(
    ref(firebaseBackend().database, 'signUps'),
    (snapshot) => {
      const saved = (snapshot.val() ?? {}) as Record<string, Partial<SavedRequest>>
      onChange(
        Object.entries(saved)
          .map(([uid, request]) => asRequest(uid, request))
          .sort((a, b) => a.at - b.at),
      )
    },
    onError,
  )
}

/** Admin only: lets this account in and clears its request, in one step. */
export function approveSignUp(uid: string): Promise<void> {
  return update(ref(firebaseBackend().database), { [`approved/${uid}`]: true, [`signUps/${uid}`]: null })
}

/** Admin only: clears a request without letting the account in. They can ask again. */
export function declineSignUp(uid: string): Promise<void> {
  return remove(ref(firebaseBackend().database, `signUps/${uid}`))
}
