'use client'
import { useEffect, useRef, useState } from 'react'
import { Menu, X, Volume2, VolumeX, UserRound, LoaderCircle, RotateCw } from 'lucide-react'
const links = ['Home', 'About', 'Challenges', 'Leaderboard', 'Schedule', 'FAQ']
function Music() {
  const track = useRef<HTMLAudioElement>(null)
  const request = useRef(0)
  const [status, setStatus] = useState<'paused' | 'loading' | 'playing' | 'failed'>('paused')
  const active = status === 'loading' || status === 'playing'

  async function toggleMusic() {
    const audio = track.current
    if (!audio) return
    const id = ++request.current
    if (active || (!audio.paused && !audio.error)) {
      audio.pause()
      setStatus('paused')
      return
    }

    setStatus('loading')
    try {
      if (audio.error) audio.load()
      audio.volume = 0.3
      await audio.play()
      // A tap during buffering can cancel or replace this play request.
      if (id === request.current && !audio.paused) setStatus('playing')
    } catch {
      if (id !== request.current) return
      audio.pause()
      setStatus('failed')
    }
  }

  const label = {
    paused: 'Play music',
    loading: 'Cancel music playback',
    playing: 'Pause music',
    failed: 'Retry music',
  }[status]
  const Icon = { paused: VolumeX, loading: LoaderCircle, playing: Volume2, failed: RotateCw }[status]
  return (
    <>
      <audio
        ref={track}
        src="/jingle-bell-jump.mp3"
        preload="metadata"
        loop
        onPlaying={({ currentTarget: audio }) => {
          if (!audio.paused && !audio.error) setStatus('playing')
        }}
        onWaiting={({ currentTarget: audio }) => {
          if (!audio.paused && audio.readyState < 3 && !audio.error) setStatus('loading')
        }}
        onPause={({ currentTarget: audio }) => {
          if (audio.paused && !audio.error)
            setStatus((previous) => (previous === 'failed' ? previous : 'paused'))
        }}
        onError={({ currentTarget: audio }) => {
          if (audio.error) setStatus('failed')
        }}
      />
      <button
        type="button"
        className="music"
        title={label + ' - Jingle Bell Jump'}
        aria-label={label}
        aria-pressed={active}
        data-status={status}
        onClick={toggleMusic}
      >
        <Icon aria-hidden />
      </button>
    </>
  )
}

export default function Header({ signed }: { signed: boolean }) {
  const [open, toggle] = useState(false)
  const [active, set] = useState('home')
  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>('main > .stage'))
    const header = document.querySelector<HTMLElement>('header.top')!
    let starts: number[] = []
    let current = ''
    function trackSection() {
      // Clamp Safari's elastic scroll and use a single threshold in both directions.
      const y = Math.max(0, window.scrollY)
      let index = 0
      while (index + 1 < starts.length && y >= starts[index + 1]) index++
      const next = sections[index]?.id || 'home'
      if (next !== current) {
        current = next
        set(next)
      }
    }
    function measure() {
      const midpoint = (window.innerHeight + header.getBoundingClientRect().height) / 2
      starts = sections.map((section) => section.getBoundingClientRect().top + window.scrollY - midpoint)
      trackSection()
    }
    const observer = new ResizeObserver(measure)
    sections.forEach((section) => observer.observe(section))
    observer.observe(header)
    measure()
    window.addEventListener('scroll', trackSection, { passive: true })
    window.addEventListener('resize', measure)
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') toggle(false)
    }
    window.addEventListener('keydown', escape)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', trackSection)
      window.removeEventListener('resize', measure)
      window.removeEventListener('keydown', escape)
    }
  }, [])
  return (
    <header className="top">
      <div className="bar">
        <a href="#home" className="brand" onClick={() => toggle(false)}>
          <svg className="branchMark" viewBox="26 44 156 156" aria-hidden="true">
            <defs>
              <filter id="branchInk" colorInterpolationFilters="sRGB">
                <feColorMatrix result="ink" values="0 0 0 0 0
                                       0 0 0 0 0
                                       0 0 0 0 0
                                      -1.5 0 0 0 1.25" />
                <feFlood floodColor="currentColor" />
                <feComposite in2="ink" operator="in" />
              </filter>
            </defs>
            <image href="/ieee-sb-vjec.png" width="223" height="226" filter="url(#branchInk)" />
          </svg>
          <strong>IEEE SB <span>VJEC</span></strong>
          <span className="eventBrand">
            <span>5×5</span>
            Sleigh The Code
          </span>
        </a>
        <nav aria-label="Main" className={open ? 'opened' : ''}>
          {links.map((label) => (
            <a
              key={label}
              href={'#' + label.toLowerCase()}
              onClick={() => toggle(false)}
              aria-current={active === label.toLowerCase() ? 'location' : undefined}
            >
              {label}
            </a>
          ))}
        </nav>
        <div className="actions">
          <Music />
          <a
            className="loginLink"
            href="#login"
            aria-label={signed ? 'Dashboard' : 'Login'}
            onClick={() => toggle(false)}
          >
            <UserRound />
            <span>{signed ? 'Dashboard' : 'Login'}</span>
          </a>
          <button
            className="mobileOnly menu"
            aria-label="Toggle navigation"
            aria-expanded={open}
            onClick={() => toggle(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {open && <button className="dismiss" aria-label="Close menu" onClick={() => toggle(false)} />}
    </header>
  )
}
