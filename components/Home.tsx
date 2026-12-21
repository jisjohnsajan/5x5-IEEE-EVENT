'use client'
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import dynamic from 'next/dynamic'
import {
  ArrowRight,
  Box,
  CalendarDays,
  Trophy,
  Smartphone,
  SmartphoneNfc,
  Snowflake,
} from 'lucide-react'
import { snowBurst } from './FallbackSnow'
import Santa from './Santa'
import s from './Home.module.css'
const GlobeCanvas = dynamic(() => import('./GlobeCanvas'), { ssr: false })
class Recovery extends Component<{ children: ReactNode; fallback: () => void }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.fallback()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}
const clamp = (n: number, max: number) => Math.max(-max, Math.min(max, n))
function Globe({ paused }: { paused: boolean }) {
  const [visible, setVisible] = useState(true)
  const active = visible && !paused
  const [device, setup] = useState({
    gl: false,
    software: false,
    reduced: true,
    mobile: false,
    phone: false,
  })
  const [permission, setPermission] = useState('off')
  const [live, set] = useState(false)
  const [full, toggleFull] = useState(false)
  const showGL = device.gl && full
  useEffect(() => {
    if (!showGL) set(false)
  }, [showGL])
  const ready = useCallback(() => set(true), [])
  const lost = useCallback(() => {
    set(false)
    setup((d) => ({ ...d, gl: false }))
  }, [])
  const motion = useRef({ x: 0, y: 0, energy: 0 }),
    panel = useRef<HTMLDivElement>(null),
    poster = useRef<HTMLDivElement>(null),
    snow = useRef<HTMLCanvasElement>(null)
  const wake = useRef<() => void>(() => {})
  useEffect(() => {
    let inView = false
    const update = () => setVisible(inView && !document.hidden)
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      update()
    })
    document.addEventListener('visibilitychange', update)
    if (panel.current) observer.observe(panel.current)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  const physics = useRef({ vx: 0, vy: 0, hx: 0, hy: 0 })
  const start = useRef<{ x: number; y: number; d: number } | null>(null)
  const shake = useCallback((dx = 55, dy = 32) => {
    const a = motion.current,
      p = physics.current
    p.vx = clamp(p.vx + dy * 0.103, 6)
    p.vy = clamp(p.vy + dx * 0.105, 7)
    a.energy = Math.min(1, a.energy + Math.hypot(dx, dy) * 0.016)
    wake.current()
  }, [])
  function toggle3D() {
    if (full) {
      toggleFull(false)
      return
    }
    let gl = false,
      software = false
    try {
      const ctx = document.createElement('canvas').getContext('webgl2')
      gl = !!ctx
      const ext = ctx?.getExtension('WEBGL_debug_renderer_info')
      software =
        !!ext && /SwiftShader|llvmpipe|software/i.test(ctx?.getParameter(ext.UNMASKED_RENDERER_WEBGL))
      ctx?.getExtension('WEBGL_lose_context')?.loseContext()
    } catch {}
    setup((d) => ({ ...d, gl, software }))
    toggleFull(gl)
  }
  useEffect(() => {
    const query = matchMedia('(max-width: 760px)'),
      less = matchMedia('(prefers-reduced-motion: reduce)')
    setup((d) => ({ ...d, gl: 'WebGL2RenderingContext' in window }))
    const update = () =>
      setup((d) => ({
        ...d,
        reduced: less.matches,
        mobile: query.matches,
        phone: !!window.DeviceMotionEvent && window.isSecureContext && navigator.maxTouchPoints > 0,
      }))
    update()
    query.addEventListener('change', update)
    less.addEventListener('change', update)
    return () => {
      query.removeEventListener('change', update)
      less.removeEventListener('change', update)
    }
  }, [])
  useEffect(() => {
    if (!active) return
    const reduced = device.reduced
    const canvas = snow.current
    let draw: ReturnType<typeof snowBurst> | undefined
    let id = 0,
      prev = 0
    wake.current = () => {
      if (id) return
      prev = performance.now()
      id = requestAnimationFrame(tick)
    }
    function tick(t: number) {
      // Keep the spring stable on slow frames without stretching the snow burst.
      const elapsed = Math.max(0, (t - prev) / 1000)
      const dt = Math.min(0.05, elapsed)
      prev = t
      const p = physics.current,
        a = motion.current
      const ease = reduced ? 0.25 : 1
      const tx = reduced ? 0 : p.hx,
        ty = reduced ? 0 : p.hy
      p.vx = (p.vx - (a.x - tx) * 124 * dt) * Math.exp(-6.4 * dt)
      p.vy = (p.vy - (a.y - ty) * 98 * dt) * Math.exp(-5.8 * dt)
      a.x = clamp(a.x + p.vx * dt, 0.16 * ease)
      a.y = clamp(a.y + p.vy * dt, 0.26 * ease)
      a.energy = Math.max(0, a.energy - elapsed * (reduced ? 1.5 : 0.24))
      const settled =
        Math.abs(a.x - tx) + Math.abs(a.y - ty) < 0.0005 && Math.abs(p.vx) + Math.abs(p.vy) < 0.005
      if (settled) {
        a.x = tx
        a.y = ty
        p.vx = p.vy = 0
      }
      if (poster.current) poster.current.style.transform = `rotate(${(a.y * 17).toFixed(2)}deg)`
      if (canvas && !reduced && (a.energy || draw)) {
        draw ??= snowBurst(canvas)
        draw(t, a.energy, a.y)
        if (!a.energy) draw = undefined
      }
      id = a.energy || !settled ? requestAnimationFrame(tick) : 0
    }
    wake.current()
    return () => {
      cancelAnimationFrame(id)
      wake.current = () => {}
      if (draw && canvas) canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)
    }
  }, [active, device.reduced, live])
  useEffect(() => {
    if (!active || permission !== 'on') return
    let last: number[] | undefined,
      cool = 0
    function detect(e: DeviceMotionEvent) {
      const accel = e.accelerationIncludingGravity || e.acceleration
      if (!accel) return
      const sample = [accel.x || 0, accel.y || 0, accel.z || 0]
      if (last) {
        const delta = sample.map((v, i) => v - last![i])
        const strength = Math.hypot(...delta)
        if (strength > 13 && performance.now() > cool) {
          shake((Math.sign(delta[0]) || 1) * strength * 2, delta[1] * 2)
          cool = performance.now() + 400
        }
      }
      last = sample
    }
    window.addEventListener('devicemotion', detect)
    return () => window.removeEventListener('devicemotion', detect)
  }, [active, permission, shake])
  async function enable() {
    if (permission === 'on') {
      setPermission('off')
      return
    }
    try {
      const api = DeviceMotionEvent as typeof DeviceMotionEvent & {
        requestPermission?: () => Promise<string>
      }
      setPermission(
        !api.requestPermission || (await api.requestPermission()) === 'granted' ? 'on' : 'denied',
      )
    } catch {
      setPermission('denied')
    }
  }
  return (
    <div className={s.world} ref={panel}>
      <div
        className={s.object}
        role="button"
        aria-label="Shake the globe"
        title="Click or drag to shake the globe"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            shake()
          }
        }}
        onPointerDown={(e) => {
          if (e.button || !e.isPrimary) return
          e.currentTarget.setPointerCapture(e.pointerId)
          start.current = { x: e.clientX, y: e.clientY, d: 0 }
        }}
        onPointerMove={(e) => {
          if (!e.isPrimary) return
          const prev = start.current
          if (prev) {
            const x = e.clientX - prev.x,
              y = e.clientY - prev.y
            shake(x, y)
            start.current = { x: e.clientX, y: e.clientY, d: prev.d + Math.hypot(x, y) }
          } else {
            const r = e.currentTarget.getBoundingClientRect()
            physics.current.hy = ((e.clientX - r.x) / r.width - 0.5) * 0.18
            physics.current.hx = ((e.clientY - r.y) / r.height - 0.5) * 0.1
            wake.current()
          }
        }}
        onPointerLeave={() => {
          physics.current.hx = physics.current.hy = 0
          wake.current()
        }}
        onPointerUp={(e) => {
          if (start.current && start.current.d < 5) shake()
          start.current = null
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            e.currentTarget.releasePointerCapture(e.pointerId)
        }}
        onLostPointerCapture={() => {
          start.current = null
        }}
      >
        {(!live || !showGL) && (
          <div className={s.poster} ref={poster}>
            <svg width="0" height="0" aria-hidden>
              <defs>
                <clipPath id="silhouette" clipPathUnits="objectBoundingBox">
                  <path d="M.5 .006 A.408 .407 0 0 1 .8 .688 L.805 .74 Q.82 .754 .81 .77 Q.81 .826 .85 .868 L.864 .913 Q.88 .993 .5 .993 Q.12 .993 .136 .913 L.15 .868 Q.19 .826 .19 .77 Q.18 .754 .195 .74 L.2 .688 A.408 .407 0 0 1 .5 .006" />
                </clipPath>
              </defs>
            </svg>
            <div
              className={s.illustration}
              role="img"
              aria-label="Christmas snow globe with a robot and a winter village"
            />
            <canvas ref={snow} aria-hidden width="1" height="1" />
          </div>
        )}
        {showGL && (
          <div className={s.render} style={{ opacity: live ? 1 : 0 }}>
            <Recovery fallback={lost}>
              <GlobeCanvas active={active} {...device} motion={motion} onReady={ready} onLost={lost} />
            </Recovery>
          </div>
        )}
      </div>
      <div className={s.hints}>
        {device.gl && (
          <button aria-label="3D mode" aria-pressed={full} title="Toggle 3D mode" onClick={toggle3D}>
            <Box size={15} />
            {full ? 'Lite' : '3D'}
          </button>
        )}
        {device.phone && (
          <button onClick={enable} aria-pressed={permission === 'on'}>
            {permission === 'on' ? <SmartphoneNfc size={16} /> : <Smartphone size={16} />}
            {permission === 'on' ? 'Motion on' : permission === 'denied' ? 'Unavailable' : 'Phone shake'}
          </button>
        )}
      </div>
    </div>
  )
}
const slides = [
  {
    title: 'Sleigh The Code',
    intro: null,
    link: 'Explore the Missions',
    href: '#challenges',
  },
  {
    title: 'Join the Event',
    intro: ['A Christmas of code,', 'curiosity and creation.'],
    link: 'Join the Event',
    href: '#register',
  },
  {
    title: 'FIVE MISSIONS',
    intro: ['Plan your five days', 'of festive challenges.'],
    link: 'View Schedule',
    href: '#schedule',
  },
]
export default function Home({ signed, paused }: { signed: boolean; paused: boolean }) {
  const [slide, choose] = useState(0)
  const item = slides[slide]
  return (
    <div className={s.home}>
      <div aria-hidden className={s.snow}>
        {Array.from({ length: 44 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 73) % 101) + '%',
              top: ((i * i * 17) % 103) + '%',
              animationDelay: -i * 1.19 + 's',
              animationDuration: 9 + (i % 9) + 's',
              width: 1 + (i % 3),
              height: 1 + (i % 3),
            }}
          />
        ))}
      </div>
      <div className={s.star} aria-hidden>
        <Snowflake strokeWidth={1.2} />
      </div>
      <h1 className={s.headline} aria-live="polite" aria-label={item.title}>
        <svg viewBox="0 0 1000 140" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id="foil" x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="#fff7c0" />
              <stop offset=".26" stopColor="#ffd178" />
              <stop offset=".43" stopColor="#fff5bd" />
              <stop offset=".62" stopColor="#ee9e40" />
              <stop offset=".82" stopColor="#ffe7a0" />
              <stop offset="1" stopColor="#d78224" />
            </linearGradient>
          </defs>
          <text
            x="500"
            y="120"
            textAnchor="middle"
            textLength="984"
            lengthAdjust="spacingAndGlyphs"
            fill="url(#foil)"
          >
            {item.title}
          </text>
        </svg>
        <i />
        <i />
        <i />
      </h1>
      <section className={s.copy}>
        {item.intro ? (
          <>
            <p>
              {item.intro[0]}
              <br />
              {item.intro[1]}
            </p>
            <div className={s.divider} aria-hidden>
              <Snowflake strokeWidth={1.25} />
            </div>
          </>
        ) : (
          <Santa paused={paused} />
        )}
        <a href={signed ? '#login' : item.href} className={s.explore}>
          {signed ? 'My Dashboard' : item.link}
          <ArrowRight size={16} />
        </a>
      </section>
      <Globe paused={paused} />
      <div className={s.facts}>
        <div>
          <span>
            <CalendarDays />
          </span>
          Five Days.
          <br />
          Five Missions.
        </div>
        <div>
          <span>
            <Trophy />
          </span>
          One Tech Champion.
        </div>
      </div>
      <div className={s.slides} role="group" aria-label="Landing highlights">
        {slides.map((x, i) => (
          <button
            key={x.title}
            onClick={() => choose(i)}
            aria-label={x.title}
            aria-pressed={slide === i}
          >
            <i />
          </button>
        ))}
      </div>
    </div>
  )
}
