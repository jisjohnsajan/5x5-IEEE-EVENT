import { useState, type FormEvent } from 'react'
export default function Recovery({ token, back }: { token: string; back: (success: boolean) => void }) {
  const [message, say] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const body = new FormData(e.currentTarget)
    if (token) {
      if (body.get('password') !== body.get('confirm')) return say('Passwords do not match.')
      body.set('token', token)
    }
    setBusy(true)
    say('')
    try {
      const r = await fetch('/api/account?action=' + (token ? 'reset' : 'forgot'), {
        method: 'POST',
        headers: { 'X-Sleigh-The-Code': '1' },
        body,
      })
      const data = await r.json()
      if (!r.ok) return say(data.error || 'Please try again.')
      if (token) back(true)
      else setSent(true)
    } catch {
      say('Could not connect. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <h2 id="dialogTitle">
        {token ? 'Choose a new password' : sent ? 'Check your inbox' : 'Forgot password?'}
      </h2>
      {sent ? (
        <p>
          If the email is registered, a reset link will arrive shortly. It expires in 15 minutes. Check
          your spam folder too.
        </p>
      ) : (
        <form className="fields" onSubmit={submit}>
          {token ? (
            <>
              <p>
                Your scores and progress will stay intact. You’ll need to sign in again on all devices.
              </p>
              <label>
                New password
                <input
                  type="password"
                  name="password"
                  required
                  minLength={8}
                  maxLength={256}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                />
              </label>
              <label>
                Confirm new password
                <input
                  type="password"
                  name="confirm"
                  required
                  minLength={8}
                  maxLength={256}
                  autoComplete="new-password"
                />
              </label>
            </>
          ) : (
            <>
              <p>Enter your registered email address to receive a single-use reset link.</p>
              <label>
                Email address
                <input type="email" name="email" autoComplete="email" maxLength={254} required />
              </label>
            </>
          )}
          <button className="btn" disabled={busy}>
            {busy ? 'Please wait…' : token ? 'Reset password' : 'Send reset link'}
          </button>
        </form>
      )}
      {message && <p role="alert">{message}</p>}
      <p>
        <button disabled={busy} onClick={() => back(false)}>
          Back to login
        </button>
      </p>
    </>
  )
}
