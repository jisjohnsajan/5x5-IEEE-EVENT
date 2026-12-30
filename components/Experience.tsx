'use client'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  CloudUpload,
  FileText,
  LogOut,
  MessageCircle,
  Snowflake,
  X,
} from 'lucide-react'
import Home from './Home'
import Header from './Header'
import Recovery from './Recovery'
import Public, { missionFor } from './Public'
import Activities from './Activities'
import { useEvent } from './data'
import { maxFileBytes, uploadMB } from '../lib/uploads'
import './portal.css'

const sections = {
  about: 'about',
  challenges: 'missions',
  leaderboard: 'winter',
  schedule: 'schedule',
  faq: 'faq',
}
type Profile = {
  admin: boolean
  whatsappGroup?: string
  name: string
  admission: string
  files: { id: number; name: string; created: number; status: string }[]
}
export default function Experience() {
  const { event, update } = useEvent()
  const [user, setUser] = useState<Profile | null>(null)
  const [resetToken, saveToken] = useState('')
  const [mode, setMode] = useState('')
  const [message, report] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const dialog = useRef<HTMLDialogElement>(null)
  const version = useRef(0)
  const sessionEnded = useCallback(() => {
    version.current++
    setLoading(false)
    setUser(null)
    setMode((current) => (current === 'register' ? 'login' : current))
    report('Your session ended. Sign in again to refresh your access.')
  }, [])
  useEffect(() => {
    async function refresh() {
      const n = ++version.current
      try {
        const response = await fetch('/api/account', { cache: 'no-store' })
        if (!response.ok) throw Error()
        const data = await response.json()
        if (n === version.current) setUser(data)
      } catch {
        if (n === version.current) {
          setUser(null)
          report('Could not check your session. Please try again.')
        }
      } finally {
        if (n === version.current) setLoading(false)
      }
    }
    refresh()
    function openHash() {
      const hash = location.hash
      if (hash.startsWith('#reset=')) {
        saveToken(hash.slice(7))
        history.replaceState(null, '', location.pathname + location.search)
        report('')
        setMode('reset')
        return
      }
      if (hash === '#login' || hash === '#register') setMode(hash.slice(1))
    }
    openHash()
    window.addEventListener('hashchange', openHash)
    function open(event: MouseEvent) {
      const hash = (event.target as Element).closest('a')?.hash
      if (!hash || !/^#(login|register|mission-[0-9]+)$/.test(hash)) return
      event.preventDefault()
      report('')
      setMode(hash.slice(1))
      if (dialog.current?.dataset.signed === 'true') {
        setLoading(true)
        refresh()
      }
    }
    document.addEventListener('click', open)
    return () => {
      window.removeEventListener('hashchange', openHash)
      version.current++
      document.removeEventListener('click', open)
    }
  }, [])
  useEffect(() => {
    if (mode) {
      dialog.current?.showModal()
      dialog.current?.scrollTo(0, 0)
    } else dialog.current?.close()
  }, [mode])
  async function submit(action: string, event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    const form = event?.currentTarget
    const body = form ? new FormData(form) : undefined
    if (busy || loading) return
    if (action === 'upload') {
      const file = body?.get('file')
      if (!(file instanceof File) || !file.size || file.size > maxFileBytes) {
        report(`Choose a nonempty file up to ${uploadMB} MB.`)
        return
      }
    }
    setBusy(true)
    report('')
    try {
      const response = await fetch('/api/account?action=' + action, {
        method: 'POST',
        headers: { 'X-Sleigh-The-Code': '1' },
        body,
      })
      const data = await response.json()
      if (response.status === 401 || (action === 'upload' && response.status === 409)) {
        setUser(null)
        setMode('login')
      }
      if (data?.files || response.ok) setUser(data)
      if (!response.ok) {
        report(data.error || 'Please try again.')
        return
      }
      if (action === 'logout') setMode('')
      if (action === 'upload') {
        form?.reset()
        report('File uploaded to Google Drive.')
      } else {
        dialog.current?.scrollTo(0, 0)
      }
    } catch {
      report('Connection interrupted. Reopen the dashboard to check your status.')
    } finally {
      setBusy(false)
    }
  }
  const register = mode === 'register'
  const day = Number(mode.split('-')[1])
  const mission = missionFor(event, day)
  const guide = [
    'Decide whether each of five passages and five photos was created by a human or AI. Each correct answer earns 10 points.',
    'Solve five logic and algorithm puzzles. Choose one answer per puzzle. Each correct answer earns 20 points.',
    'Type your first answer in CAPITAL LETTERS only. Select one answer for each of the remaining four security puzzles. Each correct answer earns 20 points.',
    'Imagine it. Prompt it. Create it. Match images to prompts and spot conflicting details. Five questions, 10 points each. Faster completion breaks ties. No external tools needed.',
    'Spot the error. Fix the glitch. Master the tech. Ten questions, seven points each. No negative marking. Faster completion breaks ties.',
  ][day - 1]
  return (
    <>
      <Header signed={!!user} />
      {user && !user.admin && !mode && (
        <Activities
          key={user.admission}
          user={user}
          onChange={update}
          onExpired={sessionEnded}
          compact
        />
      )}
      <main>
        <section id="home" className="stage landing">
          <Home signed={!!user} paused={!!mode} />
        </section>
        {Object.entries(sections).map(([page, art]) => (
          <section
            key={page}
            id={page}
            className={'stage ' + page}
            style={{ '--scene': 'url(/' + art + '.webp)' } as React.CSSProperties}
          >
            <Public page={page} event={event} />
          </section>
        ))}
      </main>
      <footer className="siteFooter">
        <a href="/privacy">Privacy policy</a>
      </footer>
      <dialog
        className={'portal panel ' + (user && !day ? 'wide' : '')}
        ref={dialog}
        data-signed={!!user}
        aria-labelledby="dialogTitle"
        onCancel={(e) => {
          e.preventDefault()
          if (!busy) setMode('')
        }}
      >
        {mode && (
          <>
            <button
              disabled={busy}
              className="closePortal"
              aria-label="Close"
              onClick={() => setMode('')}
            >
              <X />
            </button>
            <div className="eyebrow">
              <Snowflake size={16} /> IEEE 5×5 · SLEIGH THE CODE
            </div>
            {mode === 'forgot' || mode === 'reset' ? (
              <Recovery
                key={mode}
                token={mode === 'reset' ? resetToken : ''}
                back={(success) => {
                  saveToken('')
                  if (success) {
                    version.current++
                    setLoading(false)
                    setUser(null)
                  }
                  report(success ? 'Password updated. Sign in with your new password.' : '')
                  setMode('login')
                }}
              />
            ) : day ? (
              <>
                <h2 id="dialogTitle">{missionFor(event, day).title || 'Day ' + day}</h2>
                <p>{guide || 'Instructions will appear when the organizer announces this mission.'}</p>
                {guide && (
                  <p>
                    One attempt · {day === 5 ? 8 : day === 4 ? 5 : 60} minutes from Start. Review all
                    answers before submitting. The event deadline applies even if your timer has time
                    left.
                  </p>
                )}
                <p>
                  {mission.activity
                    ? 'Opens ' +
                      new Date(mission.activity.opens).toLocaleString() +
                      (mission.activity.closes
                        ? ' · Submit by ' + new Date(mission.activity.closes).toLocaleString()
                        : '')
                    : day === 3
                      ? 'Planned for 28 December at 00:01 IST. Awaiting publication.'
                      : ''}
                </p>
                <button className="btn" onClick={() => setMode('register')}>
                  {user ? 'Open dashboard' : 'Join the event'} <ArrowRight size={18} />
                </button>
              </>
            ) : loading ? (
              <h2 id="dialogTitle">Checking session…</h2>
            ) : user ? (
              <>
                <h2 id="dialogTitle">Welcome, {user.name}</h2>
                <div className="identity">
                  {user.admin ? 'Organizer' : 'Participant'} &middot; {user.admission}
                  <button disabled={busy} onClick={() => submit('logout')}>
                    <LogOut size={15} /> Sign out
                  </button>
                </div>
                {!user.admin && user.whatsappGroup && (
                  <aside className="groupInvite" aria-label="Event updates">
                    <div>
                      <strong>
                        <MessageCircle size={18} aria-hidden /> WhatsApp group
                      </strong>
                      Join the group for event updates and announcements.
                    </div>
                    <a href={user.whatsappGroup} target="_blank" rel="noopener noreferrer">
                      Open WhatsApp <ArrowUpRight size={16} aria-hidden />
                    </a>
                  </aside>
                )}
                <Activities user={user} onChange={update} onExpired={sessionEnded} />
                {!user.admin && (
                  <>
                    <h3>File uploads</h3>
                    <form className="submission" onSubmit={(e) => submit('upload', e)}>
                      <input type="hidden" name="admission" value={user.admission} />
                      <label>
                        <CloudUpload /> Choose a file <small>Up to {uploadMB} MB</small>
                        <input type="file" required name="file" disabled={busy} />
                      </label>
                      <button className="btn" disabled={busy}>
                        {busy ? 'Please wait…' : 'Upload'} <ArrowRight size={17} />
                      </button>
                    </form>
                    <h3>My submissions ({user.files.length})</h3>
                    {!user.files.length ? (
                      <p>No files uploaded yet.</p>
                    ) : (
                      <ul>
                        {user.files.map((file) => (
                          <li key={file.id}>
                            <FileText size={20} />
                            <div>
                              {file.name}
                              <time>{new Date(file.created).toLocaleString()}</time>
                            </div>
                            <strong data-state={file.status}>{file.status}</strong>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </>
            ) : (
              <>
                <h2 id="dialogTitle">{register ? 'Join Sleigh The Code' : 'Welcome back'}</h2>
                {register && (
                  <p>
                    Only VML is optional. When you earn points, your name and score will appear on the
                    public leaderboard.
                  </p>
                )}
                {!register && (
                  <p>
                    Participants and organizers sign in here. Your account opens the right dashboard.
                  </p>
                )}
                <form
                  key={mode}
                  className={register ? 'fields pair' : 'fields'}
                  onSubmit={(e) => submit(mode, e)}
                >
                  {register ? (
                    <>
                      <label>
                        Full Name
                        <input name="name" autoComplete="name" maxLength={100} required />
                      </label>
                      <label>
                        Admission Number
                        <input name="admission" maxLength={40} required />
                      </label>
                      <label>
                        VML Number (optional)
                        <input name="vml" maxLength={50} />
                      </label>
                      <label>
                        Email ID
                        <input type="email" name="email" maxLength={254} autoComplete="email" required />
                      </label>
                      <label>
                        Phone Number
                        <input type="tel" name="phone" maxLength={24} autoComplete="tel" required />
                      </label>
                      <label>
                        Class / section
                        <input name="className" required maxLength={80} placeholder="e.g. S3 CSE A" />
                      </label>
                    </>
                  ) : (
                    <label>
                      Email ID or Admission Number
                      <input name="identifier" maxLength={254} autoComplete="username" required />
                    </label>
                  )}
                  <label>
                    Password
                    <input
                      type="password"
                      name="password"
                      autoComplete={register ? 'new-password' : 'current-password'}
                      minLength={register ? 8 : 1}
                      maxLength={256}
                      placeholder={register ? 'At least 8 characters' : ''}
                      required
                    />
                  </label>
                  <button className="btn" disabled={busy}>
                    {busy ? 'Please wait…' : register ? 'Register' : 'Log in'} <ArrowRight size={17} />
                  </button>
                </form>
                <p>
                  {!register && (
                    <>
                      <button
                        disabled={busy}
                        onClick={() => {
                          report('')
                          setMode('forgot')
                        }}
                      >
                        Forgot password?
                      </button>
                      <br />
                    </>
                  )}
                  {register ? 'Already registered?' : 'New to Sleigh The Code?'}{' '}
                  <button
                    disabled={busy}
                    onClick={() => {
                      report('')
                      setMode(register ? 'login' : 'register')
                    }}
                  >
                    {register ? 'Log in' : 'Register'}
                  </button>
                </p>
              </>
            )}
            {message && <p role="status">{message}</p>}
          </>
        )}{' '}
      </dialog>
    </>
  )
}
