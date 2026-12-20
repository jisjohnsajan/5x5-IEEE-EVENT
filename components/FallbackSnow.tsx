'use client'
import { useEffect, useRef, type MutableRefObject } from 'react'

// Project a spherical field of flakes on the lightweight illustration when
// hardware acceleration is unavailable. This path never creates a GL context.
export default function FallbackSnow({
  motion,
  reduced,
}: {
  motion: MutableRefObject<{ x: number; y: number; energy: number }>
  reduced: boolean
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = canvas.current?.getContext('2d')
    if (!c) return
    const flakes = Array.from({ length: 310 }, () => ({
      a: Math.random() * 6.28,
      r: Math.sqrt(Math.random()),
      h: Math.random(),
      v: 0.065 + Math.random() * 0.116,
      s: Math.random() ** 2 * 2 + 0.75,
    }))
    let id = 0,
      prev = performance.now(),
      last = 0
    const draw = (t: number) => {
      id = requestAnimationFrame(draw)
      const { energy, y } = motion.current
      if (t - prev < (energy ? 20 : 50)) return
      const dt = Math.min(0.1, (t - prev) * 0.001)
      prev = t
      if (!energy && !last && reduced) return
      last = energy
      c.clearRect(0, 0, 660, 660)
      c.fillStyle = '#fff9ec'
      for (const f of flakes) {
        f.h = (f.h + 1 + dt * (f.v - energy * (0.4 + f.r * 0.34))) % 1
        f.a += dt * (f.v + energy * (3.1 - f.r))
        const z = Math.sin(f.a + y) * f.r
        const x = Math.cos(f.a + y) * f.r
        const ceiling = Math.sqrt(1 - f.r ** 2)
        c.globalAlpha = (0.5 + 0.48 * z) * Math.min(1, f.h * 12, (1 - f.h) * 12) * Math.min(1, 0.72 + energy)
        c.beginPath()
        c.arc(330 + 325 * x, 330 + 320 * ceiling * (2 * f.h - 1), f.s * (1 + energy * 0.5), 0, Math.PI * 2)
        c.fill()
      }
    }
    id = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(id)
  }, [motion, reduced])
  return <canvas aria-hidden width="660" height="660" />
}
