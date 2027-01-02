// ABOUTME: Admin, Players tab: people who signed up with an email and password and are waiting to be let in, each with Approve and Decline.
// ABOUTME: Shown only while someone is waiting. Approving is the admin vouching that the email belongs to that person.
import { useEffect, useState } from 'react'
import { approveSignUp, declineSignUp, watchSignUpRequests, type SignUpRequest } from '../engine/net/signUps'
import { ConfirmButton } from '../ui/ConfirmButton'

type Run = (action: () => Promise<void>, failure: string) => Promise<boolean>

function whenText(at: number): string {
  return at ? new Date(at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''
}

export function SignUpRequests({ run }: { run: Run }) {
  const [requests, setRequests] = useState<SignUpRequest[]>([])
  useEffect(() => watchSignUpRequests(setRequests, (error) => console.error('Reading sign-up requests failed', error)), [])

  if (requests.length === 0) return null
  return (
    <section className="admin-section" aria-labelledby="admin-sign-ups-heading" data-testid="admin-sign-ups">
      <h3 className="admin-heading" id="admin-sign-ups-heading">
        Waiting to be let in ({requests.length})
      </h3>
      <p className="admin-note">
        These people signed up with an email and password. Approve only someone you know: it lets that account play as if its email were proven.
      </p>
      <table className="admin-table">
        <caption className="visually-hidden">Sign-ups waiting to be let in</caption>
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Email</th>
            <th scope="col">Asked</th>
            <th scope="col">Let in?</th>
          </tr>
        </thead>
        <tbody>
          {requests.map((request) => {
            const short = request.uid.slice(0, 6)
            return (
              <tr key={request.uid} data-testid={`admin-sign-up-${short}`}>
                <th scope="row">{request.name}</th>
                <td>{request.email}</td>
                <td className="admin-table__when">{whenText(request.at)}</td>
                <td>
                  <div className="admin-actions">
                    <button
                      type="button"
                      className="admin-button admin-button--main"
                      aria-label={`Approve ${request.name}`}
                      data-testid={`admin-approve-${short}`}
                      onClick={() => void run(() => approveSignUp(request.uid), `${request.name} wasn't approved`)}
                    >
                      Approve
                    </button>
                    <ConfirmButton
                      label="Decline"
                      confirmLabel="Tap again to decline"
                      className="admin-button"
                      testId={`admin-decline-${short}`}
                      onConfirm={() => void run(() => declineSignUp(request.uid), `${request.name} wasn't declined`)}
                    />
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}
