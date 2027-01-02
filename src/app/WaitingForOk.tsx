// ABOUTME: What a player who signed up with a password sees until an admin lets them in: "waiting", or a form to ask when no request is on file.
// ABOUTME: It shows in place of every screen (App.tsx) and gives way by itself the moment the admin says yes.
import { useEffect, useState, type FormEvent } from 'react'
import { signOutOfThisDevice, type SignedInPlayer } from '../engine/net/auth'
import { askToJoin, watchMyRequest, type SignUpRequest } from '../engine/net/signUps'
import '../ui/PhoneForm.css'
import { PhoneFrame } from '../ui/PhoneFrame'
import { TextField } from '../ui/TextField'
import { checkUsername } from './formRules'
import { loadSignUpName, saveSignUpName } from './signUpName'

export function WaitingForOk({ player }: { player: SignedInPlayer }) {
  const [request, setRequest] = useState<SignUpRequest | null | undefined>(undefined)
  useEffect(() => watchMyRequest(player.uid, setRequest), [player.uid])

  return (
    <PhoneFrame label="Waiting to be let in" cardTag="Sign up">
      <div className="phone-top">
        <span className="phone-top__logo" aria-hidden="true">
          JuJu
        </span>
        <h1 className="phone-top__title">Almost in</h1>
      </div>
      {request === undefined ? null : request ? <Waiting email={player.email} /> : <AskForm player={player} />}
      <div className="phone-actions">
        <button type="button" className="phone-link" data-testid="waiting-sign-out" onClick={() => void signOutOfThisDevice()}>
          Not you? Sign out
        </button>
      </div>
    </PhoneFrame>
  )
}

function Waiting({ email }: { email: string }) {
  return (
    <div className="cue-card cue-card--message cue-card--sent" role="status" data-testid="waiting-for-ok">
      <h2 className="cue-card__label">Signed up</h2>
      <p className="cue-card__heading">Waiting for the OK</p>
      <p className="cue-card__text">You signed up as</p>
      <p className="cue-card__email" data-testid="waiting-email">
        {email}
      </p>
      <p className="cue-card__text">
        Whoever runs your game night lets new players in. Tell them you've signed up. This screen moves on by itself once they say yes.
      </p>
    </div>
  )
}

/** Asks (again) to be let in: for an account whose request was never saved, or was turned down. */
function AskForm({ player }: { player: SignedInPlayer }) {
  const [name, setName] = useState(loadSignUpName)
  const [error, setError] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const found = checkUsername(name)
    setError(found)
    setProblem('')
    if (found) {
      document.getElementById('waiting-name')?.focus()
      return
    }
    setBusy(true)
    try {
      saveSignUpName(name.trim())
      await askToJoin(player.uid, player.email, name.trim())
    } catch (error) {
      console.error('Asking to join failed', error)
      setProblem("That didn't send. Check you're online and try again.")
    }
    setBusy(false)
  }

  return (
    <form className="phone-form" noValidate onSubmit={submit}>
      <div className="cue-card">
        <h2 className="cue-card__label">Ask to join</h2>
        <p className="cue-card__text">You're signed up as {player.email}. Add your name so whoever runs your game night knows who is asking.</p>
        <TextField id="waiting-name" label="Your name" autoComplete="nickname" value={name} error={error} testId="waiting-name" onChange={setName} />
      </div>
      <div className="phone-actions">
        <button type="submit" className="phone-button" aria-disabled={busy || undefined} data-testid="waiting-ask">
          {busy ? 'Sending' : 'Ask to join'}
        </button>
        <p className="preview-note" role="alert" data-testid="waiting-problem">
          {problem}
        </p>
      </div>
    </form>
  )
}
