// ABOUTME: Sign-in for players and hosts: Google (a popup), an email and password, or a one-time link emailed to them, and sign out.
// ABOUTME: Screens call these instead of Firebase directly; each returns a plain outcome the screen can word.

import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  signInWithEmailAndPassword,
  signInWithEmailLink,
  signInWithPopup,
  signOut,
  updatePassword,
  type User,
} from 'firebase/auth'
import { FirebaseError } from 'firebase/app'
import { firebaseBackend } from './firebase'

export interface SignedInPlayer {
  uid: string
  email: string
  /** True once the email is proven theirs: Google, or a link from an email. A password alone doesn't prove it. */
  verified: boolean
  /** True when this account signs in with Google, so it has no password of its own to set. */
  google: boolean
}

export type GoogleSignInOutcome = 'signed-in' | 'cancelled' | 'popup-blocked' | 'failed'
export type SendLinkOutcome = 'sent' | 'daily-limit' | 'failed'
export type FinishLinkOutcome = 'signed-in' | 'expired' | 'wrong-email' | 'failed'
export type PasswordSignUpOutcome = 'signed-in' | 'email-taken' | 'weak-password' | 'failed'
export type PasswordSignInOutcome = 'signed-in' | 'no-match' | 'too-many-tries' | 'failed'
export type SendResetOutcome = 'sent' | 'reset-limit' | 'failed'
export type SetPasswordOutcome = 'saved' | 'sign-in-again' | 'weak-password' | 'failed'

function errorCode(error: unknown): string {
  return error instanceof FirebaseError ? error.code : ''
}

function asPlayer(user: User): SignedInPlayer {
  return {
    uid: user.uid,
    email: user.email ?? '',
    verified: user.emailVerified,
    google: user.providerData.some((provider) => provider.providerId === GoogleAuthProvider.PROVIDER_ID),
  }
}

/** Calls back now with who is signed in on this device (null for nobody), and again on every change. Returns a stop function. */
export function watchSignedInPlayer(onChange: (player: SignedInPlayer | null) => void): () => void {
  return onAuthStateChanged(firebaseBackend().auth, (user) => {
    onChange(user ? asPlayer(user) : null)
  })
}

/** Who is signed in on this device right now, or null. Settled once watchSignedInPlayer has called back. */
export function signedInPlayer(): SignedInPlayer | null {
  const user = firebaseBackend().auth.currentUser
  return user ? asPlayer(user) : null
}

/** Opens Google's account picker. Call it straight from a tap, or the browser may block the popup. */
export async function signInWithGoogle(): Promise<GoogleSignInOutcome> {
  try {
    await signInWithPopup(firebaseBackend().auth, new GoogleAuthProvider())
    return 'signed-in'
  } catch (error) {
    const code = errorCode(error)
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return 'cancelled'
    if (code === 'auth/popup-blocked') return 'popup-blocked'
    console.error('Google sign-in failed', error)
    return 'failed'
  }
}

/** The page a sign-in link opens: the front of this site, wherever it is served from. */
function linkLandingPage(): string {
  return new URL(import.meta.env.BASE_URL, window.location.origin).href
}

/** Emails a one-time sign-in link. The free plan allows only a few of these a day for the whole site. */
export async function emailSignInLink(email: string): Promise<SendLinkOutcome> {
  try {
    await sendSignInLinkToEmail(firebaseBackend().auth, email, { url: linkLandingPage(), handleCodeInApp: true })
    return 'sent'
  } catch (error) {
    if (errorCode(error) === 'auth/quota-exceeded') return 'daily-limit'
    console.error('Sending the sign-in link failed', error)
    return 'failed'
  }
}

/** True if this address is a sign-in link from the email. */
export function isEmailSignInLink(address: string): boolean {
  return isSignInWithEmailLink(firebaseBackend().auth, address)
}

/** Signs in with the link from the email. The email must be the one the link was sent to. */
export async function finishEmailSignIn(email: string, link: string): Promise<FinishLinkOutcome> {
  try {
    await signInWithEmailLink(firebaseBackend().auth, email, link)
    return 'signed-in'
  } catch (error) {
    const code = errorCode(error)
    if (code === 'auth/invalid-action-code' || code === 'auth/expired-action-code') return 'expired'
    if (code === 'auth/invalid-email') return 'wrong-email'
    console.error('Finishing the sign-in link failed', error)
    return 'failed'
  }
}

/** Makes an account from an email and password and signs it in. Its email is unproven, so an admin lets it in (signUps.ts). */
export async function signUpWithPassword(email: string, password: string): Promise<PasswordSignUpOutcome> {
  try {
    await createUserWithEmailAndPassword(firebaseBackend().auth, email, password)
    return 'signed-in'
  } catch (error) {
    const code = errorCode(error)
    if (code === 'auth/email-already-in-use') return 'email-taken'
    if (code === 'auth/weak-password') return 'weak-password'
    console.error('Signing up with a password failed', error)
    return 'failed'
  }
}

/** Signs in with an email and password. A wrong password and an unknown email give the same outcome on purpose. */
export async function signInWithPassword(email: string, password: string): Promise<PasswordSignInOutcome> {
  try {
    await signInWithEmailAndPassword(firebaseBackend().auth, email, password)
    return 'signed-in'
  } catch (error) {
    const code = errorCode(error)
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') return 'no-match'
    if (code === 'auth/too-many-requests') return 'too-many-tries'
    console.error('Signing in with a password failed', error)
    return 'failed'
  }
}

/**
 * Emails a link to a page where the account's owner picks a password, whether or not the account has one yet.
 * An email with no account gets nothing and still reports 'sent', so this never tells a stranger who has signed up.
 */
export async function emailPasswordReset(email: string): Promise<SendResetOutcome> {
  try {
    await sendPasswordResetEmail(firebaseBackend().auth, email, { url: linkLandingPage() })
    return 'sent'
  } catch (error) {
    const code = errorCode(error)
    if (code === 'auth/user-not-found') return 'sent'
    if (code === 'auth/quota-exceeded' || code === 'auth/too-many-requests') return 'reset-limit'
    console.error('Sending the password email failed', error)
    return 'failed'
  }
}

/** Sets the signed-in account's password. Firebase allows it only soon after signing in: otherwise 'sign-in-again'. */
export async function setMyPassword(password: string): Promise<SetPasswordOutcome> {
  const user = firebaseBackend().auth.currentUser
  if (!user) return 'sign-in-again'
  try {
    await updatePassword(user, password)
    return 'saved'
  } catch (error) {
    const code = errorCode(error)
    if (code === 'auth/requires-recent-login') return 'sign-in-again'
    if (code === 'auth/weak-password') return 'weak-password'
    console.error('Setting the password failed', error)
    return 'failed'
  }
}

export function signOutOfThisDevice(): Promise<void> {
  return signOut(firebaseBackend().auth)
}
