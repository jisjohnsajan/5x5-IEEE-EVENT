// Allocate the burst only after a shake. The globe's physics loop drives it.
export function snowBurst(canvas: HTMLCanvasElement) {
  const size = Math.min(660, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 1.5)))
  canvas.width = canvas.height = size
  const c = canvas.getContext('2d')
  const flakes = Array.from({ length: size < 480 ? 120 : 190 }, () => ({
    a: Math.random() * 6.28,
    r: Math.sqrt(Math.random()),
    h: Math.random(),
    v: 0.065 + Math.random() * 0.116,
    s: Math.random() ** 2 * 2 + 0.75,
  }))
  c?.scale(size / 660, size / 660)
  let prev = 0
  return (t: number, energy: number, y: number) => {
    if (!c || (energy && t - prev < 32)) return
    const dt = Math.min(0.1, (t - prev) * 0.001)
    prev = t
    c.clearRect(0, 0, 660, 660)
    if (!energy) return
    c.fillStyle = '#fff9ec'
    for (const f of flakes) {
      f.h = (f.h + 1 + dt * (f.v - energy * (0.4 + f.r * 0.34))) % 1
      f.a += dt * (f.v + energy * (3.1 - f.r))
      const z = Math.sin(f.a + y) * f.r
      const x = Math.cos(f.a + y) * f.r
      const ceiling = Math.sqrt(1 - f.r ** 2)
      c.globalAlpha = (0.5 + 0.48 * z) * Math.min(1, f.h * 12, (1 - f.h) * 12) * Math.min(1, energy * 5)
      c.beginPath()
      c.arc(330 + 325 * x, 330 + 320 * ceiling * (2 * f.h - 1), f.s * (1 + energy * 0.5), 0, Math.PI * 2)
      c.fill()
    }
  }
}
