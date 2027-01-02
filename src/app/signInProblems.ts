// ABOUTME: What to tell someone when a sign-in step doesn't work, one message per outcome.
// ABOUTME: Shared by Sign in and Join so both word the same problem the same way.
import type {
  FinishLinkOutcome,
  GoogleSignInOutcome,
  PasswordSignInOutcome,
  PasswordSignUpOutcome,
  SendLinkOutcome,
  SendResetOutcome,
  SetPasswordOutcome,
} from '../engine/net/auth'

type Problem = Exclude<
  GoogleSignInOutcome | SendLinkOutcome | FinishLinkOutcome | PasswordSignUpOutcome | PasswordSignInOutcome | SendResetOutcome | SetPasswordOutcome,
  'signed-in' | 'sent' | 'saved'
>

const MESSAGES: Record<Problem, string> = {
  cancelled: '',
  'popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site, then try again.',
  'daily-limit':
    "Today's sign-in emails have run out (the free plan sends only a few a day). Use Google or your password, or try again tomorrow.",
  'email-taken': 'That email already has an account. Sign in instead. No password yet? Sign in has a link to set one.',
  'weak-password': 'Pick a longer or less common password.',
  'no-match': "That email and password don't match an account. Check both, or use the links below.",
  'too-many-tries': 'Too many tries. Wait a few minutes, or set a new password with the link below.',
  'reset-limit': "Today's password emails have run out. Try again tomorrow.",
  'sign-in-again': 'This phone signed in too long ago to change the password here. We can email you a link to set it instead.',
  'wrong-email': "That isn't the email this link was sent to. Check it and try again.",
  expired: 'That sign-in link has expired. Ask for a new one.',
  failed: "Something went wrong signing in. Check you're online and try again.",
}

export function signInProblem(outcome: Problem): string {
  return MESSAGES[outcome]
}
