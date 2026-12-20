'use client'
import { useEffect, useRef, useState } from 'react'
import { Menu, X, Volume2, VolumeX, UserRound } from 'lucide-react'
const links = ['Home', 'About', 'Challenges', 'Leaderboard', 'Schedule', 'FAQ']
function Music() {
  const track = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)
  async function toggleMusic() {
    const audio = track.current
    if (!audio) return
    if (!audio.paused) {
      audio.pause()
      return
    }
    setFailed(false)
    try {
      if (audio.error) audio.load()
      audio.volume = 0.3
      await audio.play()
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) setFailed(true)
    }
  }
  const label = failed ? 'Retry music' : playing ? 'Mute music' : 'Play music'
  return (
    <>
      <audio
        ref={track}
        src="/jingle-bell-jump.mp3"
        preload="none"
        loop
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => {
          setPlaying(false)
          setFailed(true)
        }}
      />
      <button
        className="music"
        title={label + ' - Jingle Bell Jump'}
        aria-label={label}
        aria-pressed={playing}
        onClick={toggleMusic}
      >
        {playing ? <Volume2 /> : <VolumeX />}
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
          <img src="/logo.svg" alt="" />
          <span>
            IEEE 5×5<small>Sleigh The Code</small>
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
          <a className="loginLink" href="#login" onClick={() => toggle(false)}>
            <UserRound />
            {signed ? 'Dashboard' : 'Login'}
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
