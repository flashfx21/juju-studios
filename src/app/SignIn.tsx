// ABOUTME: Phone sign-in and sign-up: Google, or an email and password (a new password account then waits for an admin, WaitingForOk.tsx).
// ABOUTME: Also the emailed one-time link ("check your email", finishing the link, "link expired"), the emailed link to pick a password, and setting a password while signed in.
// ABOUTME: A phone stays signed in, so a signed-in visitor sees who they are and can carry on or sign out.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  emailPasswordReset,
  emailSignInLink,
  finishEmailSignIn,
  setMyPassword,
  signedInPlayer,
  signInWithGoogle,
  signInWithPassword,
  signOutOfThisDevice,
  signUpWithPassword,
} from '../engine/net/auth'
import { askToJoin } from '../engine/net/signUps'
import { MenuItems } from '../ui/FrameMenu'
import { GoogleButton } from '../ui/GoogleButton'
import '../ui/PhoneForm.css'
import { PhoneFrame } from '../ui/PhoneFrame'
import { TextField } from '../ui/TextField'
import type { LobbyStyleId } from '../ui/themes/lobbyStyles'
import { useLobbyStyle } from '../ui/themes/useLobbyStyle'
import { checkEmail, checkPassword, checkUsername, PASSWORD_HINT } from './formRules'
import { clearPendingEmail, loadPendingEmail, savePendingEmail } from './pendingEmail'
import { takeAfterSignIn } from './afterSignIn'
import { PlayerBadge } from './PlayerBadge'
import { SIGN_IN_EMAIL_SENDER, SIGN_IN_EMAIL_SUBJECT_START } from './signInEmail'
import { signInProblem } from './signInProblems'
import { saveSignUpName } from './signUpName'
import { goTo, href } from './useHashRoute'
import { useMe } from './useMe'

/** Seconds before "Resend link" can be used again (design placeholder). */
const RESEND_WAIT = 45

const EXPIRED_STAMP: Record<LobbyStyleId, string> = {
  'game-show': 'Expired',
  arcade: 'Link expired',
  'rec-room': 'Expired',
}

/** Where a freshly signed-in player goes: back to where they started (such as Join), or the home screen. */
function goOnSignedIn() {
  goTo(takeAfterSignIn())
}

/** Sign in and sign up share the Google button and the page around it; the email and password form differs. */
export function SignIn({ step, signingUp = false }: { step: string; signingUp?: boolean }) {
  const content =
    step === 'sent' ? (
      <LinkSent />
    ) : step === 'expired' ? (
      <LinkExpired />
    ) : step === 'finish' ? (
      <FinishLink />
    ) : step === 'reset' ? (
      <ResetPassword />
    ) : step === 'password' ? (
      <SetPassword />
    ) : (
      <SignInStart signingUp={signingUp} />
    )

  return (
    <PhoneFrame label={signingUp ? 'Sign up' : 'Sign in'} cardTag={signingUp ? 'Sign up' : 'Sign in'}>
      <PlayerBadge />
      <div className="phone-top">
        <span className="phone-top__logo" aria-hidden="true">
          JuJu
        </span>
        <h1 className="phone-top__title">{signingUp ? 'Sign up' : 'Sign in'}</h1>
        <p className="phone-top__tag">
          <span className="phone-top__tag-main">{signingUp ? 'New player' : 'Welcome back'}</span>
          <span className="phone-top__tag-note">{signingUp ? 'Under a minute' : 'Host or play'}</span>
        </p>
      </div>
      {content}
    </PhoneFrame>
  )
}

function SignInStart({ signingUp }: { signingUp: boolean }) {
  const me = useMe()
  if (me.kind === 'checking') return null
  return me.kind === 'signed-in' ? <SignedIn email={me.player.email} /> : <SignInForm signingUp={signingUp} />
}

function SignedIn({ email }: { email: string }) {
  return (
    <>
      <div className="cue-card cue-card--message cue-card--sent">
        <h2 className="cue-card__label">Signed in</h2>
        <p className="cue-card__text">This phone is signed in as</p>
        <p className="cue-card__email" data-testid="signed-in-email">
          {email}
        </p>
      </div>
      <div className="phone-actions">
        <button type="button" className="phone-button" data-testid="signed-in-continue" onClick={goOnSignedIn}>
          Continue
        </button>
        <button
          type="button"
          className="phone-link"
          data-testid="signed-in-sign-out"
          onClick={() => void signOutOfThisDevice()}
        >
          Not you? Sign out
        </button>
      </div>
    </>
  )
}

function SignInForm({ signingUp }: { signingUp: boolean }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState(loadPendingEmail)
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState({ name: '', email: '', password: '' })
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState<'google' | 'password' | 'link' | ''>('')

  async function continueWithGoogle() {
    setProblem('')
    setBusy('google')
    const outcome = await signInWithGoogle()
    setBusy('')
    if (outcome === 'signed-in') goOnSignedIn()
    else setProblem(signInProblem(outcome))
  }

  /** Shows each field's error and moves to the first bad field; true when all the fields given are fine. */
  function fieldsPass(found: { name?: string; email: string; password?: string }): boolean {
    setErrors({ name: found.name ?? '', email: found.email, password: found.password ?? '' })
    setProblem('')
    const firstBad = found.name ? 'name' : found.email ? 'email' : found.password ? 'password' : ''
    if (firstBad) document.getElementById(`sign-in-${firstBad}`)?.focus()
    return firstBad === ''
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const found = { name: signingUp ? checkUsername(name) : '', email: checkEmail(email), password: checkPassword(password) }
    if (!fieldsPass(found)) return
    setBusy('password')
    savePendingEmail(email.trim())
    const outcome = signingUp ? await signUpWithPassword(email.trim(), password) : await signInWithPassword(email.trim(), password)
    if (outcome !== 'signed-in') {
      setBusy('')
      setProblem(signInProblem(outcome))
      return
    }
    const me = signedInPlayer()
    if (signingUp && me) {
      saveSignUpName(name.trim())
      // If this doesn't save, the waiting screen asks for the name again.
      await askToJoin(me.uid, me.email, name.trim()).catch((error: unknown) => console.error('Asking to join failed', error))
    }
    setBusy('')
    goOnSignedIn()
  }

  async function emailALink() {
    if (busy || !fieldsPass({ email: checkEmail(email) })) return
    setBusy('link')
    savePendingEmail(email.trim())
    const outcome = await emailSignInLink(email.trim())
    setBusy('')
    if (outcome === 'sent') goTo('sign-in', 'sent')
    else setProblem(signInProblem(outcome))
  }

  function forgotPassword() {
    if (email.trim()) savePendingEmail(email.trim())
    goTo('sign-in', 'reset')
  }

  return (
    <form className="phone-form" noValidate onSubmit={submit}>
      <div className="cue-card">
        <h2 className="cue-card__label">{signingUp ? 'Make your account' : 'Sign in'}</h2>
        {signingUp && <p className="cue-card__text">Use Google, or an email and a password. Next you'll pick your name, color and symbol.</p>}
        <GoogleButton busy={busy === 'google'} testId="sign-in-google" onClick={continueWithGoogle} />
        <p className="sign-in-or">or</p>
        {signingUp && (
          <TextField id="sign-in-name" label="Your name" autoComplete="nickname" value={name} error={errors.name} testId="sign-in-name" onChange={setName} />
        )}
        <TextField
          id="sign-in-email"
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          error={errors.email}
          testId="sign-in-email"
          onChange={setEmail}
        />
        <TextField
          id="sign-in-password"
          label="Password"
          type="password"
          autoComplete={signingUp ? 'new-password' : 'current-password'}
          value={password}
          error={errors.password}
          testId="sign-in-password"
          onChange={setPassword}
        />
        {signingUp && (
          <p className="field__hint">{PASSWORD_HINT} With an email and password, whoever runs your game night lets you in before you can play.</p>
        )}
      </div>

      <div className="phone-actions">
        <button
          type="submit"
          className="phone-button"
          aria-disabled={busy !== '' || undefined}
          data-testid="sign-in-submit"
        >
          {busy === 'password' ? 'One moment' : signingUp ? 'Sign up' : 'Sign in'}
        </button>
        <p className="preview-note" role="alert" data-testid="sign-in-problem">
          {problem}
        </p>
        {signingUp ? (
          <a className="phone-link" href={href('sign-in')} data-testid="sign-up-to-sign-in">
            Already signed up? Sign in
          </a>
        ) : (
          <>
            <button type="button" className="phone-link" data-testid="forgot-password" onClick={forgotPassword}>
              Forgot your password, or never set one?
            </button>
            <button type="button" className="phone-link phone-link--quiet" data-testid="sign-in-link" onClick={() => void emailALink()}>
              {busy === 'link' ? 'Sending' : 'Email me a one-time sign-in link instead'}
            </button>
            <a className="phone-link phone-link--quiet" href={href('sign-up')} data-testid="sign-in-to-sign-up">
              New here? Sign up
            </a>
          </>
        )}
        <MenuItems>
          <a href={href('home')} data-testid="menu-home">
            Home
          </a>
        </MenuItems>
      </div>
    </form>
  )
}

function useCountdown(seconds: number) {
  const [left, setLeft] = useState(seconds)

  useEffect(() => {
    if (left <= 0) return
    const timer = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(timer)
  }, [left])

  return [left, () => setLeft(seconds)] as const
}

function LinkSent() {
  const email = loadPendingEmail()
  const [secondsLeft, restart] = useCountdown(RESEND_WAIT)
  const [problem, setProblem] = useState('')
  const [sending, setSending] = useState(false)
  const waiting = secondsLeft > 0 || sending || !email

  async function resend() {
    if (waiting) return
    setProblem('')
    setSending(true)
    const outcome = await emailSignInLink(email)
    setSending(false)
    if (outcome === 'sent') restart()
    else setProblem(signInProblem(outcome))
  }

  return (
    <>
      <div className="cue-card cue-card--message cue-card--sent">
        <h2 className="cue-card__label">Link sent</h2>
        <p className="cue-card__heading">Check your email</p>
        <p className="cue-card__text">We sent a sign-in link to</p>
        <p className="cue-card__email" data-testid="sent-email">
          {email || 'your email'}
        </p>
        <p className="cue-card__text">Open it on this phone. The link works once.</p>
      </div>
      <section className="link-help" aria-labelledby="link-help-heading" data-testid="link-help">
        <h2 className="link-help__heading" id="link-help-heading">
          Can't find it?
        </h2>
        <ul className="link-help__list">
          <li>Give it a minute or two.</li>
          <li>
            It comes from <strong className="link-help__sender">{SIGN_IN_EMAIL_SENDER}</strong> and the subject starts "{SIGN_IN_EMAIL_SUBJECT_START}". Search your mail
            for either.
          </li>
          <li>Look in Spam or Junk. In Gmail, look under Promotions and Updates too.</li>
          <li>Check the address above for a typo.</li>
          <li>Still nothing? Use a different email below and pick Google: no email needed.</li>
        </ul>
      </section>
      <div className="phone-actions">
        <button
          type="button"
          className="phone-button phone-button--secondary"
          aria-disabled={waiting || undefined}
          data-testid="resend-link"
          onClick={resend}
        >
          {secondsLeft > 0 ? `Resend link in 0:${String(secondsLeft).padStart(2, '0')}` : 'Resend link'}
        </button>
        <p className="preview-note" role="alert" data-testid="sent-problem">
          {problem}
        </p>
        <a className="phone-link" href={href('sign-in')} data-testid="different-email">
          Use a different email
        </a>
      </div>
    </>
  )
}

/** The page the emailed link opens. Signs in with the email this phone remembers, or asks for it. */
function FinishLink() {
  const [remembered] = useState(loadPendingEmail)
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [problem, setProblem] = useState('')
  const [working, setWorking] = useState(remembered !== '')
  const started = useRef(false)

  async function finish(address: string) {
    setProblem('')
    setWorking(true)
    const outcome = await finishEmailSignIn(address, window.location.href)
    setWorking(false)
    if (outcome === 'signed-in') {
      clearPendingEmail()
      window.history.replaceState(null, '', window.location.pathname + window.location.hash)
      // A password now means no email is needed the next time this player signs in.
      goTo('sign-in', 'password')
    } else if (outcome === 'expired') {
      window.history.replaceState(null, '', window.location.pathname + window.location.hash)
      goTo('sign-in', 'expired')
    } else {
      setProblem(signInProblem(outcome))
    }
  }

  useEffect(() => {
    if (started.current || !remembered) return
    started.current = true
    void finish(remembered)
  }, [remembered])

  function submit(event: FormEvent) {
    event.preventDefault()
    if (working) return
    const found = checkEmail(email)
    setError(found)
    if (found) {
      document.getElementById('finish-email')?.focus()
      return
    }
    void finish(email.trim())
  }

  if (working) {
    return (
      <div className="cue-card cue-card--message cue-card--sent" role="status">
        <h2 className="cue-card__label">Sign-in link</h2>
        <p className="cue-card__heading">Signing you in</p>
      </div>
    )
  }

  return (
    <form className="phone-form" noValidate onSubmit={submit}>
      <div className="cue-card">
        <h2 className="cue-card__label">Sign-in link</h2>
        <p className="cue-card__text">
          This browser didn't send the link, so type the email it went to. That proves the link is yours.
        </p>
        <TextField
          id="finish-email"
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          error={error}
          testId="finish-email"
          onChange={setEmail}
        />
      </div>
      <div className="phone-actions">
        <button type="submit" className="phone-button" data-testid="finish-submit">
          Sign in
        </button>
        <p className="preview-note" role="alert" data-testid="finish-problem">
          {problem}
        </p>
        <MenuItems>
          <a href={href('home')} data-testid="finish-home">
            Home
          </a>
        </MenuItems>
      </div>
    </form>
  )
}

/** Emails a link to a page where the player picks a password: for a forgotten one, or an account that never had one. */
function ResetPassword() {
  const [email, setEmail] = useState(loadPendingEmail)
  const [error, setError] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [sentTo, setSentTo] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const found = checkEmail(email)
    setError(found)
    setProblem('')
    if (found) {
      document.getElementById('reset-email')?.focus()
      return
    }
    setBusy(true)
    savePendingEmail(email.trim())
    const outcome = await emailPasswordReset(email.trim())
    setBusy(false)
    if (outcome === 'sent') setSentTo(email.trim())
    else setProblem(signInProblem(outcome))
  }

  if (sentTo) {
    return (
      <>
        <div className="cue-card cue-card--message cue-card--sent" role="status" data-testid="reset-sent">
          <h2 className="cue-card__label">Password link</h2>
          <p className="cue-card__heading">Check your email</p>
          <p className="cue-card__text">If this email has an account, a link to pick a password is on its way to</p>
          <p className="cue-card__email" data-testid="reset-sent-email">
            {sentTo}
          </p>
          <p className="cue-card__text">
            It comes from {SIGN_IN_EMAIL_SENDER} and may land in spam or junk. Open it, pick a password, then come back here and sign in.
          </p>
        </div>
        <div className="phone-actions">
          <a className="phone-button" href={href('sign-in')} data-testid="reset-to-sign-in">
            Back to sign in
          </a>
        </div>
      </>
    )
  }

  return (
    <form className="phone-form" noValidate onSubmit={submit}>
      <div className="cue-card">
        <h2 className="cue-card__label">Set a password</h2>
        <p className="cue-card__text">
          We'll email you a link to pick a password. It works whether you forgot yours or have only ever signed in with an emailed link.
        </p>
        <TextField id="reset-email" label="Email" type="email" autoComplete="email" value={email} error={error} testId="reset-email" onChange={setEmail} />
      </div>
      <div className="phone-actions">
        <button type="submit" className="phone-button" aria-disabled={busy || undefined} data-testid="reset-submit">
          {busy ? 'Sending' : 'Email me the link'}
        </button>
        <p className="preview-note" role="alert" data-testid="reset-problem">
          {problem}
        </p>
        <a className="phone-link" href={href('sign-in')} data-testid="reset-back">
          Back to sign in
        </a>
      </div>
    </form>
  )
}

/** A signed-in player picks a password, so signing in next time needs no email. Firebase allows it only soon after signing in. */
function SetPassword() {
  const me = useMe()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<'' | 'saved' | 'emailed'>('')
  const [needsEmail, setNeedsEmail] = useState(false)

  if (me.kind === 'checking') return null
  if (me.kind !== 'signed-in') return <SignInForm signingUp={false} />
  const email = me.player.email

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const found = checkPassword(password)
    setError(found)
    setProblem('')
    if (found) {
      document.getElementById('new-password')?.focus()
      return
    }
    setBusy(true)
    const outcome = await setMyPassword(password)
    setBusy(false)
    if (outcome === 'saved') setDone('saved')
    else {
      setNeedsEmail(outcome === 'sign-in-again')
      setProblem(signInProblem(outcome))
    }
  }

  async function emailTheLink() {
    if (busy) return
    setBusy(true)
    const outcome = await emailPasswordReset(email)
    setBusy(false)
    if (outcome === 'sent') setDone('emailed')
    else setProblem(signInProblem(outcome))
  }

  if (done) {
    return (
      <>
        <div className="cue-card cue-card--message cue-card--sent" role="status" data-testid={done === 'saved' ? 'password-saved' : 'password-emailed'}>
          <h2 className="cue-card__label">Password</h2>
          <p className="cue-card__heading">{done === 'saved' ? 'Password saved' : 'Check your email'}</p>
          <p className="cue-card__text">
            {done === 'saved'
              ? 'Next time, sign in with your email and this password. No email link needed.'
              : `A link to pick a password is on its way to ${email}, from ${SIGN_IN_EMAIL_SENDER}. It may land in spam or junk.`}
          </p>
        </div>
        <div className="phone-actions">
          <button type="button" className="phone-button" data-testid="password-continue" onClick={goOnSignedIn}>
            Continue
          </button>
        </div>
      </>
    )
  }

  return (
    <form className="phone-form" noValidate onSubmit={submit}>
      <div className="cue-card">
        <h2 className="cue-card__label">Set a password</h2>
        <p className="cue-card__text">Pick a password for {email}, and you can sign in next time without waiting for an email.</p>
        <TextField
          id="new-password"
          label="New password"
          type="password"
          autoComplete="new-password"
          value={password}
          error={error}
          testId="new-password"
          onChange={setPassword}
        />
        <p className="field__hint">{PASSWORD_HINT}</p>
      </div>
      <div className="phone-actions">
        <button type="submit" className="phone-button" aria-disabled={busy || undefined} data-testid="password-save">
          {busy ? 'One moment' : 'Save password'}
        </button>
        <p className="preview-note" role="alert" data-testid="password-problem">
          {problem}
        </p>
        {needsEmail && (
          <button type="button" className="phone-button phone-button--secondary" data-testid="password-email-link" onClick={() => void emailTheLink()}>
            Email me the link
          </button>
        )}
        <button type="button" className="phone-link" data-testid="password-skip" onClick={goOnSignedIn}>
          Not now
        </button>
      </div>
    </form>
  )
}

function LinkExpired() {
  const style = useLobbyStyle()
  const email = loadPendingEmail()
  const [problem, setProblem] = useState('')
  const [sending, setSending] = useState(false)

  async function sendNewLink() {
    if (!email) {
      goTo('sign-in')
      return
    }
    if (sending) return
    setProblem('')
    setSending(true)
    const outcome = await emailSignInLink(email)
    setSending(false)
    if (outcome === 'sent') goTo('sign-in', 'sent')
    else setProblem(signInProblem(outcome))
  }

  return (
    <>
      <div className="cue-card cue-card--message cue-card--danger">
        <span className="cue-card__stamp">{EXPIRED_STAMP[style]}</span>
        <h2 className="cue-card__label">Sign-in link</h2>
        <p className="cue-card__heading">This link has expired</p>
        <p className="cue-card__text">
          Sign-in links work once and don't last long. We can send a new one
          {email ? ` to ${email}.` : '.'}
        </p>
      </div>
      <div className="phone-actions">
        <button
          type="button"
          className="phone-button"
          aria-disabled={sending || undefined}
          data-testid="send-new-link"
          onClick={sendNewLink}
        >
          Send a new link
        </button>
        <p className="preview-note" role="alert" data-testid="expired-problem">
          {problem}
        </p>
        <MenuItems>
          <a href={href('home')} data-testid="menu-home">
            Home
          </a>
        </MenuItems>
      </div>
    </>
  )
}
