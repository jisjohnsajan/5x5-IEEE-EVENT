'use client'
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Clock3, RefreshCw, Trophy, ArrowRight, ChevronDown, MessageCircle, X } from 'lucide-react'
import { Heist, HeistEditor } from './Heist'
import { Arena, ArenaEditor } from './Arena'
import { HumanAI, QuizEditor, type Bank } from './HumanAI'
import { score, standings, type Timing } from '../lib/score'
const vmlLabel = (value?: string | null) =>
  value && /^vml/i.test(value) ? value : 'VML ' + (value || '—')
type Run = {
  started: number
  deadline: number
  submitted: number
  points: number
  verdict: string
}
type Activity = Timing &
  Run & {
    id: number
    title: string
    event_name: string
    event_day: number | null
    instructions: string
    opens: number
    closes: number | null
    target: string
    grading: string
    texts?: string[]
    tag?: string
  }
type Review = Run & {
  activity: number
  owner: number
  title: string
  name: string
  admission: string
  answer: string
  driveid: string
  filename: string
}
type State = {
  heistKey: string
  glitchKey: string
  pixelKey: string
  arenaKey: string
  quizTemplate?: Bank
  admin: boolean
  admission: string
  canRemoveAdmins: boolean
  admins: {
    id: number
    name: string
    admission: string
    email: string | null
    vml: string | null
    role: 'Owner' | 'Admin'
  }[]
  now: number
  activities: Activity[]
  participants: {
    id: number
    name: string
    admission: string
    phone: string
    email: string
    vml: string | null
  }[]
  history: { id: number; owner: number; class_name: string; changed: number }[]
  runs: Review[]
}
type Account = {
  admin: boolean
  whatsappGroup?: string
  admission: string
  files: { id: number; name: string; status: string; created: number }[]
}
const date = (ms: number) =>
  new Date(ms).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
function clock(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}
const status = (r: Run, now: number) =>
  r.verdict === 'running' && now > r.deadline ? 'expired' : r.verdict

function remaining(ms: number) {
  const seconds = Math.ceil(ms / 1000)
  const days = Math.floor(seconds / 86400)
  return (days ? days + 'd ' : '') + clock((seconds % 86400) * 1000)
}

function SubmissionClock({
  activities,
  now,
  compact,
}: {
  activities: Activity[]
  now: number
  compact: boolean
}) {
  const entries = activities
    .flatMap((a) => {
      if (a.verdict && a.verdict !== 'running') return []
      const due = a.verdict === 'running' ? Math.min(a.deadline, a.closes ?? Infinity) : a.closes
      if (due !== null && due <= now) return []
      return [{ a, due }]
    })
    .sort(
      (x, y) => (x.due ?? Infinity) - (y.due ?? Infinity) || x.a.opens - y.a.opens || x.a.id - y.a.id,
    )
  const first = entries[0]
  if (!first || (compact && first.due === null)) return null
  return (
    <details
      className={'deadlineClock ' + (compact ? 'floating' : 'inlineClock')}
      data-urgent={first.due !== null && first.due - now <= 60000}
    >
      <summary>
        <Clock3 size={19} aria-hidden />
        <span>
          <small>{first.due === null ? 'Submission timers' : 'Next submission'}</small>
          <b>{first.due === null ? 'No fixed deadline' : first.a.title}</b>
        </span>
        {first.due !== null && (
          <time role="timer" aria-label="Time left for next submission">
            {remaining(first.due - now)}
          </time>
        )}
        <ChevronDown size={18} aria-hidden />
      </summary>
      <div className="deadlineList">
        {entries.map(({ a, due }) => (
          <div className="deadlineItem" key={a.id}>
            <div>
              <small>
                {a.event_name}
                {a.event_day && ' · Day ' + a.event_day}
              </small>
              <b>{a.title}</b>
              <small>
                {now < a.opens
                  ? 'Opens ' + date(a.opens)
                  : a.verdict === 'running'
                    ? 'In progress'
                    : 'Ready to start'}
              </small>
              {due !== null && <small>Submit by {date(due)}</small>}
            </div>
            {due === null ? (
              <small>{a.duration / 60000} min after start</small>
            ) : (
              <time>{remaining(due - now)}</time>
            )}
          </div>
        ))}
        {compact && (
          <a href="#login">
            Open dashboard <ArrowRight size={15} />
          </a>
        )}
      </div>
    </details>
  )
}
type Controls = {
  state: State
  now: number
  busy: boolean
  submit: (e: FormEvent<HTMLFormElement>) => void
}
function GroupReminder({
  user,
  activities,
  now,
}: {
  user: Account
  activities: Activity[]
  now: number
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const key = 'sleigh:group-reminder:' + user.admission
  const [seen, setSeen] = useState(() => {
    try {
      return Number(localStorage.getItem(key)) || 0
    } catch {
      return 0
    }
  })
  const running = activities.some((a) => status(a, now) === 'running')
  // Group assignments that arrived together and never interrupt a timed attempt.
  const notice = activities.reduce<Activity | undefined>((current, a) => {
    if (a.started || (a.closes && a.closes <= now) || a.id <= seen) return current
    return !current || a.id > current.id ? a : current
  }, undefined)
  useEffect(() => {
    if (notice && !running && !dialog.current?.open) dialog.current?.showModal()
  }, [notice?.id, running])
  if (!notice || running) return null
  function dismiss() {
    if (!notice) return
    setSeen(notice.id)
    try {
      localStorage.setItem(key, String(notice.id))
    } catch {}
    dialog.current?.close()
  }
  return (
    <dialog
      ref={dialog}
      className="portal reminder"
      aria-labelledby="groupQuestion"
      aria-describedby="groupActivity"
      onCancel={(event) => {
        event.stopPropagation()
        event.preventDefault()
        dismiss()
      }}
    >
      <button className="closePortal" aria-label="Dismiss reminder" onClick={dismiss}>
        <X />
      </button>
      <div className="eyebrow">
        <MessageCircle size={16} /> New activity
      </div>
      <p id="groupActivity">
        {notice.event_name} · {notice.title}
      </p>
      <h2 id="groupQuestion">Have you joined the WhatsApp group?</h2>
      <p>Join for event updates and reminders from the organizers.</p>
      <a
        className="btn"
        href={user.whatsappGroup}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => {
          // Keep the anchor mounted until WebKit has dispatched the navigation.
          window.setTimeout(dismiss, 0)
        }}
      >
        Join WhatsApp group <ArrowRight size={16} />
      </a>
      <button className="skipReminder" onClick={dismiss}>
        Already joined
      </button>
    </dialog>
  )
}

export default function Activities({
  user,
  onChange,
  onExpired,
  compact = false,
}: {
  user: Account
  onChange: () => void
  onExpired: () => void
  compact?: boolean
}) {
  const [state, set] = useState<State>()
  const [now, tick] = useState(0)
  const [busy, pending] = useState(false)
  const [message, say] = useState('')
  const [scheduled, schedule] = useState(false)
  const [kind, quizMode] = useState('standard')
  const glitch = kind === 'glitch'
  const pixel = kind === 'pixel'
  const heist = kind === 'heist'
  const arena = kind === 'arena',
    quiz = kind !== 'standard'
  const [show, compose] = useState(false)
  const generation = useRef(0)
  const offset = useRef(0)
  const load = useCallback(
    async (body?: FormData) => {
      const version = ++generation.current
      if (body) {
        pending(true)
        say('')
        body.set('admission', user.admission)
      }
      try {
        const response = await fetch(
          '/api/event',
          body ? { method: 'POST', headers: { 'X-Sleigh-The-Code': '1' }, body } : { cache: 'no-store' },
        )
        const data = await response.json()
        if (version !== generation.current) return
        if (!response.ok || data.admin !== user.admin || data.admission !== user.admission) {
          if (response.status === 401 || response.ok) {
            onExpired()
            return
          }
          say(data.error || 'Session changed. Reopen your dashboard.')
          return
        }
        offset.current = data.now - performance.now()
        tick(data.now)
        set(data)
        if (body) {
          onChange()
          if (body.get('action') === 'class') say('Class history updated.')
          if (body.get('action') === 'promote')
            say('Admin access granted to ' + body.get('confirmAdmission') + '. They must sign in again.')
          if (body.get('action') === 'demote')
            say(
              'Admin access removed for ' +
                body.get('confirmAdmission') +
                '. They can sign in as a participant.',
            )
          if (body.get('action') === 'release') say('Activity is open now.')
          if (body.get('action') === 'publish') {
            compose(false)
            say(
              Date.parse(String(body.get('opens'))) > data.now
                ? 'Activity scheduled.'
                : 'Activity published.',
            )
            schedule(false)
          }
        }
      } catch {
        say('Unable to refresh activities. Check your connection and retry.')
      } finally {
        if (body) pending(false)
      }
    },
    [user.admission, user.admin, onChange, onExpired],
  )
  useEffect(() => {
    load()
    return () => {
      generation.current++
    }
  }, [load])
  useEffect(() => {
    if (!state) return
    const timer = setInterval(
      () => {
        if (!document.hidden) tick(performance.now() + offset.current)
      },
      state.admin ? 10000 : 1000,
    )
    return () => clearInterval(timer)
  }, [state])
  useEffect(() => {
    if (busy) return
    const refresh = () => {
      if (!document.hidden) load()
    }
    const poll = setInterval(refresh, 20000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(poll)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [busy, load])
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter)
    if (form.get('action') === 'promote' || form.get('action') === 'demote') {
      e.currentTarget.reset()
      e.currentTarget.closest('.tasks')?.scrollIntoView({ block: 'start' })
    }
    for (const k of ['opens', 'closes'])
      if (form.get(k)) form.set(k, new Date(String(form.get(k))).toISOString())
    load(form)
  }
  const reminder = state && !state.admin && user.whatsappGroup && (
    <GroupReminder key={user.admission} user={user} activities={state.activities} now={now} />
  )
  if (compact)
    return state && !state.admin ? (
      <>
        {reminder}
        <SubmissionClock activities={state.activities} now={now} compact />
      </>
    ) : null
  return (
    <section className="tasks">
      {reminder}
      {state && !state.admin && (
        <SubmissionClock activities={state.activities} now={now} compact={false} />
      )}
      <div className="taskRow">
        <h3>{user.admin ? 'Organizer console' : 'My activities'}</h3>
        <button
          disabled={busy}
          aria-label="Refresh activities"
          onClick={() => {
            say('')
            load()
          }}
        >
          <RefreshCw size={17} />
        </button>
      </div>
      {message && <p role="status">{message}</p>}
      {!state ? (
        !message && <p>Loading activities…</p>
      ) : state.admin ? (
        <>
          <Roster now={now} state={state} submit={submit} busy={busy} />
          <div className="taskRow">
            <small>
              {state.participants.length} participants · {state.activities.length} activities
            </small>
            <button className="btn" onClick={() => compose(!show)}>
              {show ? 'Cancel' : '+ New activity'}
            </button>
          </div>
          {show && (
            <form className="taskCard fields pair" onSubmit={submit}>
              <input type="hidden" name="action" value="publish" />
              <label>
                Event name
                <input
                  name="eventName"
                  required
                  maxLength={80}
                  list="event-names"
                  defaultValue="Sleigh The Code"
                />
                <datalist id="event-names">
                  {[...new Set(state.activities.map((a) => a.event_name))].map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
              </label>
              <label>
                Event day
                <input
                  key={kind}
                  name="eventDay"
                  type="number"
                  min="1"
                  max="366"
                  required
                  defaultValue={glitch ? 5 : pixel ? 4 : heist ? 3 : arena ? 2 : 1}
                />
              </label>
              <label className="span">
                Activity type
                <select name="kind" value={kind} onChange={(e) => quizMode(e.target.value)}>
                  <option value="standard">Standard response</option>
                  <option value="glitch">Glitch Hunt</option>
                  <option value="pixel">Prompt to Pixel</option>
                  <option value="heist">The Digital Heist</option>
                  <option value="arena">Algorithm Arena</option>
                  <option value="human-ai">Human vs AI</option>
                </select>
              </label>
              <label className="span">
                Activity title
                <input
                  key={kind}
                  defaultValue={
                    glitch
                      ? 'Glitch Hunt'
                      : pixel
                        ? 'Prompt to Pixel'
                        : heist
                          ? 'The Digital Heist'
                          : arena
                            ? 'Algorithm Arena'
                            : quiz
                              ? 'Human vs AI'
                              : ''
                  }
                  name="title"
                  required
                  maxLength={90}
                />
              </label>
              <label className="span">
                {quiz ? 'Instructions visible before starting' : 'Instructions shown after starting'}
                <textarea
                  key={kind}
                  defaultValue={
                    glitch
                      ? 'Spot the error. Fix the glitch. Master the tech. Choose one answer per question. Seven points each, no negative marking. Faster completion breaks ties.'
                      : pixel
                        ? 'Imagine it. Prompt it. Create it. Choose the best answer for each of five questions. No external tools needed. You have five minutes. Faster completion breaks ties.'
                        : heist
                          ? 'Type your answer to Question 1 in CAPITAL LETTERS only. Select one answer for each remaining question.'
                          : arena
                            ? 'Choose one answer per puzzle. Review all five before submitting.'
                            : quiz
                              ? 'Decide whether each passage and photo was created by a human or AI. Work independently, without search tools. Review all ten before submitting.'
                              : ''
                  }
                  name="instructions"
                  rows={4}
                  maxLength={5000}
                  required
                />
              </label>
              <label className="span">
                Assign to
                <select name="target">
                  <option value="">All participants, including future sign-ups</option>
                  {state.participants.map((p) => (
                    <option key={p.admission} value={p.admission}>
                      {p.name} · {vmlLabel(p.vml)} · {p.admission}
                    </option>
                  ))}
                </select>
              </label>
              {glitch ? (
                <ArenaEditor glitch answers={state.glitchKey} />
              ) : pixel ? (
                <ArenaEditor pixel answers={state.pixelKey} />
              ) : heist ? (
                <HeistEditor answer={state.heistKey} />
              ) : arena ? (
                <ArenaEditor answers={state.arenaKey} />
              ) : quiz ? (
                <QuizEditor bank={state.quizTemplate} />
              ) : (
                <>
                  <label className="span">
                    Correct answer (optional)
                    <input
                      name="solution"
                      maxLength={300}
                      autoComplete="off"
                      placeholder="Leave blank for manual review"
                    />
                  </label>
                  <small className="span">
                    Exact answers ignore case and outer spaces. Manual review accepts written responses
                    with an optional file.
                  </small>
                  <label>
                    Time limit (minutes)
                    <input name="duration" type="number" min="1" max="1440" required defaultValue="20" />
                  </label>
                  <label>
                    Bonus window (minutes)
                    <input
                      name="fast"
                      type="number"
                      min="0.1"
                      step="0.1"
                      max="1439"
                      required
                      defaultValue="5"
                    />
                  </label>
                  <label>
                    Base points
                    <input name="base" type="number" min="1" max="10000" required defaultValue="100" />
                  </label>
                  <label>
                    Speed bonus
                    <input name="bonus" type="number" min="0" max="10000" required defaultValue="25" />
                  </label>
                </>
              )}
              <label>
                Opening date and time
                <input
                  type="datetime-local"
                  name="opens"
                  required={scheduled}
                  onChange={(e) => schedule(!!e.target.value)}
                />
              </label>
              <label>
                Submission deadline
                <input type="datetime-local" name="closes" />
              </label>
              <small className="span">
                Times use {Intl.DateTimeFormat().resolvedOptions().timeZone}. Day is a label. Pick
                calendar dates above or leave blank to open immediately{' '}
                {quiz ? 'for five days' : 'with no fixed deadline'}. The earlier of the timer and
                deadline applies. Set a future opening to schedule. You can publish early without moving
                the deadline.
              </small>
              <button className="btn" disabled={busy}>
                {scheduled ? 'Schedule activity' : 'Publish activity'} <ArrowRight size={17} />
              </button>
            </form>
          )}
          <Reviews {...{ state, now, busy, submit }} />
        </>
      ) : (
        <Participant {...{ state, now, busy, submit, user }} />
      )}
    </section>
  )
}
function Reviews({ state, now, busy, submit }: Controls) {
  const [limit, setLimit] = useState(25)
  const vml = useMemo(() => new Map(state.participants.map((p) => [p.id, p.vml])), [state.participants])
  return (
    <>
      <h4>Submissions & progress</h4>
      {!state.runs.length && <p>No attempts yet.</p>}
      {state.runs.slice(0, limit).map((r) => (
        <article key={r.activity + '-' + r.owner} className="taskCard">
          <div className="taskRow">
            <b>{r.title}</b>
            <strong>{status(r, now)}</strong>
          </div>
          <p>
            {r.name} · {vmlLabel(vml.get(r.owner))} · {r.admission}
          </p>
          {status(r, now) === 'expired' && <small>Time expired · 0 pts</small>}
          {r.submitted && (
            <small>
              {date(r.submitted)} · {clock(r.submitted - r.started)} elapsed · {r.points} pts{' '}
              {r.verdict === 'pending' ? 'if approved' : ''}
            </small>
          )}
          {r.answer && <p className="response">{r.answer}</p>}
          {r.driveid && (
            <a
              href={'https://drive.google.com/open?id=' + encodeURIComponent(r.driveid)}
              target="_blank"
              rel="noreferrer"
            >
              View {r.filename} in Drive ↗
            </a>
          )}
          {r.verdict === 'pending' && (
            <form onSubmit={submit} className="taskRow">
              <input type="hidden" name="action" value="review" />
              <input type="hidden" name="id" value={r.activity} />
              <input type="hidden" name="owner" value={r.owner} />
              <button name="decision" value="approved" disabled={busy} className="btn">
                Approve
              </button>
              <button name="decision" value="rejected" disabled={busy} className="btn secondary">
                Reject
              </button>
            </form>
          )}
        </article>
      ))}
      {limit < state.runs.length && (
        <button className="btn secondary" onClick={() => setLimit(limit + 25)}>
          Show more attempts ({limit} of {state.runs.length})
        </button>
      )}
      <h4>Scheduled and published activities</h4>
      {state.activities.map((a) => (
        <details className="taskCard" key={a.id}>
          <summary>
            {a.event_name} {a.event_day && '· Day ' + a.event_day} · {a.title} · {a.target || 'Everyone'}{' '}
            {a.opens > now && '· Scheduled'}
          </summary>
          <p>{a.instructions}</p>
          {a.opens > now && (
            <form
              onSubmit={(e) => {
                if (
                  window.confirm(
                    'Open ' +
                      a.title +
                      ' now for ' +
                      (a.target || 'all participants') +
                      '? The deadline will stay the same.',
                  )
                )
                  submit(e)
                else e.preventDefault()
              }}
            >
              <input type="hidden" name="action" value="release" />
              <input type="hidden" name="id" value={a.id} />
              <button className="btn" disabled={busy}>
                Publish now
              </button>
            </form>
          )}
          <small>
            {a.grading} · {a.duration / 60000} min · {a.base} + {a.bonus} pts · {date(a.opens)}
            {a.closes ? ' – ' + date(a.closes) : ''}
          </small>
        </details>
      ))}
    </>
  )
}
function Participant({ state, now, busy, submit, user }: Controls & { user: Account }) {
  const approved = state.activities.filter((a) => a.verdict === 'approved')
  return (
    <>
      <div className="taskRow">
        <strong>
          <Trophy size={16} /> {approved.reduce((n, a) => n + a.points, 0)} points
        </strong>
        <small>
          {approved.length} of {state.activities.length} approved
        </small>
      </div>
      {!state.activities.length && <p>Your organizer hasn’t assigned any activities yet.</p>}
      {state.activities.map((a) => {
        const isHeist = a.grading === 'The Digital Heist'
        const isGlitch = a.grading === 'Glitch Hunt'
        const isPixel = a.grading === 'Prompt to Pixel'
        const isArena = isGlitch || isPixel || isHeist || a.grading === 'Algorithm Arena'
        const isQuiz = isArena || a.grading === 'Human vs AI'
        const phase =
          status(a, now) ||
          (now < a.opens ? 'scheduled' : a.closes && now >= a.closes ? 'closed' : 'ready')
        const files = user.files.filter((f) => f.status === 'Uploaded' && f.created >= a.started)
        return (
          <article className="taskCard" key={a.id}>
            <div className="taskRow">
              <b>{a.title}</b>
              <strong>{phase}</strong>
            </div>
            <small>
              {a.grading} · {a.duration / 60000} min ·{' '}
              {isGlitch
                ? '10 × 7 pts · 70 max'
                : isPixel
                  ? '5 × 10 pts'
                  : isArena
                    ? '5 × 20 pts'
                    : isQuiz
                      ? '10 × 10 pts'
                      : a.base + ' pts + ' + a.bonus + ' bonus'}
            </small>
            <small>
              {a.event_name} {a.event_day && '· Day ' + a.event_day}
            </small>
            {['scheduled', 'ready'].includes(phase) && a.instructions && <p>{a.instructions}</p>}
            {phase === 'scheduled' && (
              <p>
                Opens {date(a.opens)} {a.closes && '· Submit by ' + date(a.closes)}
              </p>
            )}
            {['ready', 'running'].includes(phase) && (
              <>
                <p>
                  {isQuiz ? (
                    isGlitch ? (
                      'One attempt. Eight minutes from Start.'
                    ) : isPixel ? (
                      'One attempt. Five minutes from Start. Faster completion breaks ties.'
                    ) : (
                      'One attempt. The hour starts when you press Start. Work alone without search tools.'
                    )
                  ) : (
                    <>
                      Finish within {a.fast / 60000} min for the bonus. After that, points decrease until
                      time runs out. One attempt only.
                    </>
                  )}
                </p>
                {a.closes && <p>Closes {date(a.closes)}, even if your timer has time left.</p>}
              </>
            )}
            {phase === 'ready' && (
              <form onSubmit={submit}>
                <input type="hidden" name="action" value="start" />
                <input type="hidden" name="id" value={a.id} />
                <button className="btn" disabled={busy}>
                  Start activity <Clock3 size={16} />
                </button>
              </form>
            )}
            {phase === 'running' && isQuiz && (isArena || (a.texts && a.tag)) && (
              <form onSubmit={submit}>
                <input type="hidden" name="action" value="submit" />
                <input type="hidden" name="id" value={a.id} />
                <div className="timer">
                  <Clock3 size={18} />
                  {clock(a.deadline - now)}
                </div>
                <p>{a.instructions}</p>
                {isHeist ? (
                  <Heist
                    key={a.started}
                    storage={['heist', state.admission, a.id, a.started].join(':')}
                    busy={busy}
                  />
                ) : isArena ? (
                  <Arena
                    glitch={isGlitch}
                    pixel={isPixel}
                    key={a.started}
                    storage={['arena', state.admission, a.id, a.started].join(':')}
                    busy={busy}
                  />
                ) : (
                  <HumanAI key={a.tag} texts={a.texts!} tag={a.tag!} id={a.id} busy={busy} />
                )}
              </form>
            )}
            {phase === 'running' && !isQuiz && (
              <form onSubmit={submit}>
                <input type="hidden" name="action" value="submit" />
                <input type="hidden" name="id" value={a.id} />
                <div className="timer">
                  <Clock3 size={18} /> {clock(a.deadline - now)}{' '}
                  <small>{score(a, Math.max(0, now - a.started))} pts available</small>
                </div>
                <p className="response">{a.instructions}</p>
                <label>
                  Your answer
                  <textarea name="answer" required rows={3} maxLength={5000} />
                </label>
                {a.grading === 'Review' && (
                  <label>
                    Attachment (optional)
                    <select name="attachment">
                      <option value="">No attachment</option>
                      {files.map((f) => (
                        <option value={f.id} key={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                    <small>Upload below during this attempt, then select the file here.</small>
                  </label>
                )}
                <button className="btn" disabled={busy}>
                  Submit answer <ArrowRight size={16} />
                </button>
              </form>
            )}
            {phase === 'pending' && <p>Awaiting review · {a.points} points if approved</p>}
            {phase === 'approved' && (
              <p>
                {isQuiz ? (
                  <strong role="status">
                    Hooray, you did it!{' '}
                    {isGlitch
                      ? a.points / 7 + '/10'
                      : isPixel
                        ? a.points / 10 + '/5'
                        : isArena
                          ? a.points / 20 + '/5'
                          : a.points / 10 + '/10'}{' '}
                    correct · {a.points} points added to your account.
                  </strong>
                ) : (
                  <>+{a.points} points · </>
                )}{' '}
                Finished in {clock(a.submitted - a.started)}
              </p>
            )}
            {['expired', 'rejected', 'closed'].includes(phase) && (
              <p>{phase === 'rejected' ? 'Answer not accepted.' : 'Time is up.'} 0 points</p>
            )}
          </article>
        )
      })}
    </>
  )
}

function groupByOwner<T extends { owner: number }>(records: T[]) {
  const grouped: Record<number, T[]> = {}
  for (const row of records) (grouped[row.owner] ??= []).push(row)
  return grouped
}
type Person = State['participants'][number] | State['admins'][number]
function Roster({ state, busy, submit, now }: Controls) {
  const [query, search] = useState('')
  const { overall, perActivity } = useMemo(() => standings(state.runs), [state.runs])
  const runsByOwner = useMemo(() => groupByOwner(state.runs), [state.runs])
  const changesByOwner = useMemo(() => groupByOwner(state.history), [state.history])
  const [selected, select] = useState<number>()
  const [open, show] = useState(false)
  const [active, highlight] = useState(-1)
  const label = (p: Person) => [p.name, vmlLabel(p.vml), p.admission].join(' · ')
  const [error, report] = useState('')
  const [saving, setSaving] = useState(false)
  async function download() {
    setSaving(true)
    report('')
    try {
      const result = await fetch('/api/export', { cache: 'no-store' })
      if (!result.ok) throw Error()
      const link = document.createElement('a')
      link.href = URL.createObjectURL(await result.blob())
      link.download = 'Sleigh-The-Code-' + new Date().toISOString().slice(0, 10) + '.xlsx'
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    } catch {
      report('Export failed. Sign in again and retry.')
    } finally {
      setSaving(false)
    }
  }
  const [filter, setFilter] = useState('all')
  const people: Person[] =
    filter === 'admins'
      ? state.admins
      : filter === 'participants'
        ? state.participants
        : [...state.admins, ...state.participants]
  const matches = people.filter((p) =>
    selected !== undefined
      ? p.id === selected
      : [
          p.name,
          p.admission,
          p.email,
          p.vml,
          'role' in p ? p.role : [p.phone, changesByOwner[p.id]?.[0]?.class_name].join(' '),
        ]
          .join(' ')
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
  )
  const suggestions = matches.slice(0, 10)
  const expanded = open && !!query.trim() && selected === undefined && suggestions.length > 0
  function choose(p: Person) {
    select(p.id)
    search(label(p))
    show(false)
    highlight(-1)
  }
  useEffect(() => {
    if (expanded && active >= 0)
      document.getElementById('participant-option-' + active)?.scrollIntoView({ block: 'nearest' })
  }, [active, expanded])
  return (
    <>
      <button className="btn export" onClick={download} disabled={saving}>
        {saving ? 'Preparing report…' : 'Download Excel report'} <ArrowRight size={17} />
      </button>
      <small>
        Includes all marks, contact details, class history, attempts and uploads. Keep this file private.
      </small>
      {error && <p role="alert">{error}</p>}
      <details className="taskCard">
        <summary>All accounts ({state.participants.length + state.admins.length})</summary>
        <select
          aria-label="Filter accounts"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value)
            search('')
            select(undefined)
            highlight(-1)
            show(false)
          }}
        >
          <option value="all">Everyone ({state.participants.length + state.admins.length})</option>
          <option value="admins">Admins ({state.admins.length})</option>
          <option value="participants">Participants ({state.participants.length})</option>
        </select>
        <div className="participantSearch">
          <input
            type="search"
            role="combobox"
            autoComplete="off"
            aria-autocomplete="list"
            aria-expanded={expanded}
            aria-controls="participant-options"
            aria-activedescendant={
              expanded && suggestions[active] ? 'participant-option-' + active : undefined
            }
            aria-label="Search accounts"
            placeholder="Name, VML, admission, class, phone or email"
            value={query}
            onFocus={(e) => {
              show(true)
              if (selected !== undefined) e.currentTarget.select()
            }}
            onBlur={() => show(false)}
            onChange={(e) => {
              search(e.target.value)
              select(undefined)
              highlight(-1)
              show(true)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && (expanded || query)) {
                e.preventDefault()
                if (!expanded) {
                  search('')
                  select(undefined)
                }
                show(false)
                highlight(-1)
              } else if (e.key === 'Enter' && expanded) {
                e.preventDefault()
                choose(suggestions[active] || suggestions[0])
              } else if (['ArrowDown', 'ArrowUp'].includes(e.key) && suggestions.length) {
                e.preventDefault()
                show(true)
                const n = suggestions.length
                highlight(e.key === 'ArrowDown' ? (active + 1) % n : active <= 0 ? n - 1 : active - 1)
              }
            }}
          />
          <div id="participant-options" role="listbox" aria-label="Matching accounts" hidden={!expanded}>
            {expanded &&
              suggestions.map((p, i) => (
                <div
                  id={'participant-option-' + i}
                  key={p.id}
                  role="option"
                  aria-selected={active === i}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(p)}
                >
                  <b>{p.name}</b> · {vmlLabel(p.vml)} · {p.admission} ·{' '}
                  {'role' in p ? p.role : 'Participant'}
                </div>
              ))}
          </div>
        </div>
        {!matches.length && <p>No accounts found.</p>}
        {selected !== undefined && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              search('')
              select(undefined)
            }}
          >
            Clear search
          </button>
        )}
        {matches.map((p) => {
          if ('role' in p)
            return (
              <div className="rowDetails" key={'admin-' + p.id}>
                <strong>{label(p)}</strong>
                <p>
                  {p.role === 'Owner' ? 'Event owner · Admin' : 'Admin'}
                  {p.admission === state.admission && ' · You'}
                </p>
                {p.email && <p>{p.email}</p>}
                {state.canRemoveAdmins &&
                  p.role !== 'Owner' &&
                  p.admission !== state.admission &&
                  p.email && (
                    <RoleChange
                      participant={{ ...p, email: p.email }}
                      busy={busy}
                      submit={submit}
                      remove
                    />
                  )}
              </div>
            )
          const history = changesByOwner[p.id] ?? []
          const attempts = runsByOwner[p.id] ?? []
          const marks = attempts.reduce((n, r) => n + (r.verdict === 'approved' ? r.points : 0), 0)
          return (
            <details key={p.id} open={selected === p.id} className="rowDetails">
              <summary>
                {label(p)} · {marks} pts {overall.has(p.id) && '· Rank ' + overall.get(p.id)}
              </summary>
              <p>
                {p.email}
                <br />
                Participant · Phone · {p.phone}
                <br />
                VML · {p.vml || 'Not entered'}
              </p>
              {state.activities
                .filter((a) => !a.target || a.target === p.admission)
                .map((a) => {
                  const run = attempts.find((r) => r.activity === a.id)
                  return (
                    <div key={a.id} className="taskRow">
                      <small>{a.title}</small>
                      <strong>
                        {run?.verdict === 'approved'
                          ? run.points +
                            ' pts · Rank ' +
                            perActivity.get(a.id + '-' + p.id) +
                            ' · ' +
                            ((run.submitted - run.started) / 1000).toFixed(3) +
                            ' s'
                          : run
                            ? status(run, now) === 'expired'
                              ? 'Expired · 0 pts'
                              : status(run, now)
                            : 'Not started'}
                      </strong>
                    </div>
                  )
                })}
              <h4>Class history</h4>
              {history.length ? (
                history.map((h) => (
                  <p key={h.id}>
                    {h.class_name} · {date(h.changed)}
                  </p>
                ))
              ) : (
                <small>No class recorded.</small>
              )}
              <form onSubmit={submit}>
                <input type="hidden" name="action" value="class" />
                <input type="hidden" name="owner" value={p.id} />
                <label>
                  Class / section
                  <input
                    key={history.length}
                    required
                    maxLength={80}
                    name="className"
                    placeholder="New class or section"
                  />
                </label>
                <button className="btn" disabled={busy}>
                  Save class
                </button>
              </form>
              <RoleChange participant={p} busy={busy} submit={submit} />
            </details>
          )
        })}
      </details>
    </>
  )
}

function RoleChange({
  participant: p,
  remove = false,
  busy,
  submit,
}: Pick<Controls, 'submit' | 'busy'> & {
  participant: Omit<State['participants'][number], 'phone'>
  remove?: boolean
}) {
  const [confirming, setConfirming] = useState(false)
  if (!confirming)
    return (
      <button type="button" className="btn" disabled={busy} onClick={() => setConfirming(true)}>
        {remove ? 'Remove admin access' : 'Make admin'}
      </button>
    )
  return (
    <form className="taskCard" onSubmit={submit} autoComplete="off">
      <h4>{remove ? 'Return ' + p.name + ' to participant?' : 'Make ' + p.name + ' an admin?'}</h4>
      {remove ? (
        <p>
          This signs them out and ends their organizer access. Their previous submissions and scores are
          kept and will count in participant rankings again.
        </p>
      ) : (
        <p>
          Verify {p.email} and {vmlLabel(p.vml)} with the account owner first. They can publish
          activities, grade work, export contact details and marks, and appoint other admins. This signs
          them out and removes them from participant rankings. Only the event owner can undo this on the
          website.
        </p>
      )}
      <input type="hidden" name="action" value={remove ? 'demote' : 'promote'} />
      <input type="hidden" name="owner" value={p.id} />
      <label>
        Confirm admission number ({p.admission})
        <input name="confirmAdmission" required maxLength={40} autoComplete="off" />
      </label>
      <label>
        Your organizer password
        <input
          type="password"
          name="adminPassword"
          required
          maxLength={256}
          autoComplete="current-password"
        />
      </label>
      <div className="taskRow">
        <button type="button" disabled={busy} onClick={() => setConfirming(false)}>
          {remove ? 'Cancel removal' : 'Cancel promotion'}
        </button>
        <button type="submit" className="btn" disabled={busy}>
          {remove ? 'Confirm removal' : 'Confirm admin access'}
        </button>
      </div>
    </form>
  )
}
