'use client'

import { useState, type CSSProperties } from 'react'
import { ranked as rankScores } from '../lib/score'
import {
  ArrowRight,
  CalendarPlus,
  ChevronRight,
  Crown,
  Gift,
  Plus,
  Snowflake,
  Sparkle,
  Trophy,
  X,
} from 'lucide-react'
import type { LiveEvent } from './data'
import s from './Public.module.css'

import { accents, MissionArt } from './MissionArt'

function Heading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className={s.heading}>
      <h1>{title}</h1>
      <p>{subtitle}</p>
    </div>
  )
}

function About() {
  const [open, setOpen] = useState(false)
  return (
    <div className={s.about}>
      <h1>
        <span className={s.aboutSeries}>About IEEE 5×5</span>
        Sleigh The Code
      </h1>
      <p>
        This Christmas, join us for five days of online competition. Take on a new mission each day, and
        earn extra points for fast, correct answers.
      </p>
      <ul>
        <li>
          <Snowflake />
          Five Challenges
        </li>
        <li>
          <Gift />
          Exciting Rewards
        </li>
        <li>
          <Crown />
          One Tech Champion
        </li>
      </ul>
      <button
        type="button"
        className={s.more}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="team"
      >
        {open ? 'Show Less' : 'Know More'} {open ? <X size={17} /> : <ArrowRight size={17} />}
      </button>
      <div hidden={!open} className={s.team} id="team">
        <h2>Our Organising Team</h2>
        <p>
          IEEE student volunteers design the daily challenges, review your entries and help participants
          throughout the week.
        </p>
        <a href="#challenges">
          Explore the missions <ArrowRight size={16} />
        </a>
      </div>
    </div>
  )
}

const faq = [
  [
    'Do I need to attend in person?',
    'No. Sleigh The Code is entirely online. You can complete all five missions and submit your work from your dashboard.',
  ],
  [
    'How do I register?',
    'Choose Enter Sleigh The Code and complete the registration form. Class is required. You can leave the VML number blank.',
  ],
  ['Is there a participation fee?', 'No. Registration and all five missions are free.'],
  [
    'How do I submit my work?',
    'Open your dashboard, start the activity and submit your answer before the timer ends. For reviewed activities, upload a file if needed and select it before submitting.',
  ],
  [
    'What happens if I face technical issues?',
    'Try refreshing the page in the same browser. Check your connection and make sure cookies are enabled. If the issue persists, contact the organising team with a screenshot.',
  ],
  ['Are there rewards?', 'The participant with the highest total approved score becomes Tech Champion.'],
]

function FAQ() {
  const [active, setActive] = useState<number | null>(null)
  return (
    <div className={s.faq}>
      <Heading title="Frequently Asked Questions" subtitle="Find answers to your queries." />
      <div className={s.questions}>
        {faq.map(([q, a], i) => (
          <div key={q}>
            <h2>
              <button
                aria-expanded={active === i}
                aria-controls={`answer-${i}`}
                onClick={() => setActive(active === i ? null : i)}
              >
                <Sparkle size={15} fill="currentColor" />
                {q}
                <Plus size={21} />
              </button>
            </h2>
            <p hidden={active !== i} id={`answer-${i}`}>
              {a}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}

export function missionFor(event: LiveEvent, day: number) {
  const activity = event.activities.find((a) => a.event_day === day)
  const title =
    ['Human vs AI', 'Algorithm Arena', 'Digital Heist', 'Prompt to Pixel', 'Glitch Hunt'][day - 1] ??
    activity?.title ??
    ''
  return { activity, title }
}

function Missions({ missions, event }: { missions: string[]; event: LiveEvent }) {
  return (
    <div className={s.missions}>
      <Heading title="The Five Missions" subtitle="Explore the challenges for each day." />
      <div className={s.cards}>
        {missions.map((name, i) => (
          <a
            key={i}
            className={s.card}
            href={`#mission-${i + 1}`}
            style={{ '--accent': accents[i % 5] } as CSSProperties}
          >
            <span className={s.category}>
              <Snowflake size={15} />
              {missionFor(event, i + 1).activity ? 'Announced' : 'Coming soon'}
            </span>
            <MissionArt index={i % 5} />
            <div>
              <span className={s.day}>Day {i + 1}</span>
              <h3>{name}</h3>
            </div>
            <ChevronRight className={s.mobileArrow} />
          </a>
        ))}
      </div>
      <a href="#register" className="btn">
        Start Your Journey <ArrowRight size={18} />
      </a>
    </div>
  )
}

function scheduleFile(event: LiveEvent) {
  const stamp = (t: number) => new Date(t).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'
  const entries = event.activities.flatMap((a) => [
    'BEGIN:VEVENT',
    'UID:sleigh-' + a.id + '@ieee.example',
    'DTSTAMP:' + stamp(a.opens),
    'DTSTART:' + stamp(a.opens),
    ...(a.closes ? ['DTEND:' + stamp(a.closes)] : []),
    'SUMMARY:' +
      [a.event_name, a.event_day && 'Day ' + a.event_day, a.title]
        .filter(Boolean)
        .join(' - ')
        .replace(/[\r\n,;\\]/g, ' '),
    'END:VEVENT',
  ])
  return (
    'data:text/calendar;charset=utf-8,' +
    encodeURIComponent(
      [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//IEEE//Sleigh The Code//EN',
        ...entries,
        'END:VCALENDAR',
        '',
      ].join('\r\n'),
    )
  )
}
function Schedule({ event, missions }: { event: LiveEvent; missions: string[] }) {
  const days = missions.map((_, i) => missionFor(event, i + 1).activity)
  return (
    <div className={s.schedule}>
      <Heading
        title="Event Schedule"
        subtitle={
          event.activities.length
            ? 'Opening times and submission deadlines in your local time zone.'
            : 'Dates will appear as missions are announced.'
        }
      />
      <div className={s.event}>
        <ol className={'panel ' + s.timeline}>
          {missions.map((m, i) => (
            <li key={i}>
              <a href={'#mission-' + (i + 1)}>
                <span className={s.flake}>
                  <Snowflake size={18} />
                </span>
                <span>
                  <small>
                    {days[i]
                      ? [
                          days[i].event_name,
                          days[i].event_day && 'Day ' + days[i].event_day,
                          new Date(days[i].opens).toLocaleString(),
                        ]
                          .filter(Boolean)
                          .join(' · ')
                      : 'Day ' + (i + 1)}
                  </small>
                  {m}
                  {days[i]?.closes && (
                    <small>Submit by {new Date(days[i].closes!).toLocaleString()}</small>
                  )}
                </span>
                <ChevronRight size={17} />
              </a>
            </li>
          ))}
        </ol>
        <aside className={'panel ' + s.dates}>
          <h2>{event.activities.length ? 'Event dates' : 'Five days of code'}</h2>
          {event.activities.length ? (
            <a className="btn" download="sleigh-the-code.ics" href={scheduleFile(event)}>
              <CalendarPlus size={17} /> Add to calendar
            </a>
          ) : (
            <a href="#register" className="btn">
              Join the event <ArrowRight size={16} />
            </a>
          )}
        </aside>
      </div>
    </div>
  )
}
function Avatar({ rank }: { rank: number }) {
  return (
    <svg aria-hidden width="58" height="58" viewBox="0 0 60 60" fill="none">
      <circle
        cx={30}
        cy={30}
        r="29"
        fill={rank === 2 ? '#132744' : '#5e0d19'}
        stroke="currentColor"
        strokeWidth="2"
      />
      <path fill="#eee2df" d="M12 51Q30 26 48 51Q32 66 12 51" />
      <rect x="10" y="26" width="40" height="14" rx="5" fill="#edb458" />
      <rect x="13" y="17" width="34" height="30" rx="13" fill="#fff3e4" />
      <rect x="16" y="24" width="28" height="19" rx="9" fill="#180c1d" />
      {[24, 36].map((x) => (
        <ellipse key={x} cx={x} cy={33} rx="2.5" ry="4" fill={rank === 2 ? '#75dcff' : '#ffbe69'} />
      ))}
      <path d="M13 23Q15 0 43 8L50 15L41 12L45 21Z" fill={rank === 2 ? '#2159b4' : '#df1e32'} />
      <path d="M15 23Q25 19 44 21" stroke="white" strokeLinecap="round" strokeWidth="6" />
      <circle cx="50" cy="14" r="4" fill="white" />
      <path d="M20 47Q30 52 40 47" stroke="#bd132b" strokeLinecap="round" strokeWidth="6" />
    </svg>
  )
}

function Leaderboard({ event }: { event: LiveEvent }) {
  const [selected, choose] = useState(0)
  const totals = new Map<
    number,
    { owner: number; name: string; points: number; elapsed: number; completed: number }
  >()
  for (const r of event.scores) {
    if (selected && r.activity !== selected) continue
    const row = totals.get(r.owner) ?? {
      owner: r.owner,
      name: r.name,
      points: 0,
      elapsed: 0,
      completed: 0,
    }
    row.points += r.points
    row.elapsed += r.elapsed
    row.completed += r.completed
    totals.set(r.owner, row)
  }
  const ranked = rankScores([...totals.values()])
  return (
    <div className={s.board}>
      <Heading
        title="Leaderboard"
        subtitle={
          event.offline
            ? 'Standings temporarily unavailable.'
            : 'Higher scores win. Faster time breaks ties. Identical scores and times share a rank.'
        }
      />
      {event.activities.length > 0 && (
        <select
          aria-label="Filter leaderboard"
          value={selected}
          onChange={(e) => choose(Number(e.target.value))}
        >
          <option value={0}>All activities</option>
          {event.activities.map((a) => (
            <option key={a.id} value={a.id}>
              {a.title}
            </option>
          ))}
        </select>
      )}
      {!ranked.length ? (
        <div className="emptyBoard">
          <Trophy size={54} strokeWidth={1.3} />
          <h2>Who will take the lead?</h2>
          <p>The first approved results will appear here.</p>
          <a href="#challenges">
            Explore the missions <ArrowRight size={16} />
          </a>
        </div>
      ) : (
        <>
          <div className={s.podium}>
            {ranked.slice(0, 3).map(({ name, points, owner, rank }) => (
              <div key={owner} className={s.winner}>
                <div className={s.badge}>
                  {rank === 1 ? <Trophy size={70} strokeWidth={1.35} /> : <Avatar rank={rank} />}
                </div>
                <strong>{rank}</strong>
                <h3>{name}</h3>
                <span>{points} pts</span>
              </div>
            ))}
          </div>
          <div className={'panel ' + s.table}>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Participant</th>
                  <th>Completed</th>
                  <th>Points</th>
                </tr>
              </thead>
              <tbody>
                {ranked.map((r) => (
                  <tr key={r.owner}>
                    <td>{r.rank}</td>
                    <td>
                      {r.name}
                      <small style={{ display: 'block' }}>{(r.elapsed / 1000).toFixed(3)} s</small>
                    </td>
                    <td>{r.completed}</td>
                    <td>{r.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
export default function Public({ page, event }: { page: string; event: LiveEvent }) {
  const missions = Array.from({ length: 5 }, (_, i) => missionFor(event, i + 1).title)
  switch (page) {
    case 'about':
      return <About />
    case 'challenges':
      return <Missions missions={missions} event={event} />
    case 'schedule':
      return <Schedule missions={missions} event={event} />
    case 'leaderboard':
      return <Leaderboard event={event} />
    case 'faq':
      return <FAQ />
    default:
      return null
  }
}
