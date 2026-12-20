'use client'
import { useEffect, useMemo, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

type Input = {
  motion: MutableRefObject<{ x: number; y: number; energy: number }>
  reduced: boolean
  mobile: boolean
  software?: boolean
}
const { sin, cos, PI, pow } = Math,
  tau = PI * 2
const V = T.Vector3
type Vec = [number, number, number]
function randomSource() {
  let n = 817
  return () => (n = Math.imul(16807, n) >>> 0) / 4294967296
}
// Strips of light and a sunset horizon reflected in the polished metal.
function makeGlobe(mobile: boolean, software = false) {
  const root = new T.Group(),
    random = randomSource(),
    compact = mobile || software
  const pieces = new Map<T.Material, T.BufferGeometry[]>()
  const material = (color: string, metalness = 0, roughness = 0.45) => {
    const material = new T.MeshStandardMaterial({ color, metalness, roughness })
    // Analytic environment reflections save a costly PMREM convolution on load.
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
       vec3 v=reflect(vec3(0.,0.,-1.),normal);
       float u=atan(v.x,v.z);
       float rr=roughnessFactor*roughnessFactor;
       float warm=.25+2.9*exp(-pow(abs((u+.96)/(.14+rr)),4.))
         +3.5*exp(-pow(abs((u-1.33)/(.19+rr)),4.))
         +4.*exp(-pow(abs((v.y+.68)/(.1+rr)),4.));
       float cool=.018+2.9*exp(-pow(abs((u+1.7)/(.14+rr)),4.))
         +1.7*exp(-pow(abs((v.y-.84)/(.14+rr)),4.));
       outgoingLight+=(vec3(1.,.55,.23)*warm+vec3(.6,.68,1.)*cool)*
         mix(vec3(.022),diffuseColor.rgb,metalnessFactor*metalnessFactor)*max(0.,1.-rr*3.);
       #include <opaque_fragment>
     `,
      )
    }
    return material
  }
  const brass = material('#ffae49', 0.92, 0.21),
    gold = material('#ffcf64', 0.86, 0.13)
  const ruby = material('#bf0019', 0.4, 0.22),
    lacquer = material('#53000b', 0.9, 0.16)
  const red = material('#c90820', 0.02, 0.7),
    pine = material('#0e4434', 0.1, 0.65),
    needles = material('#062324')
  const wood = material('#832919'),
    chocolate = material('#330f1a'),
    cream = material('#f9deb7')
  const snow = material('#d7c3e5', 0, 0.91),
    pearl = material('#ecf4ff', 0.22, 0.29)
  const visor = material('#01051c', 0.38, 0.22),
    graph = material('#121022', 0.6, 0.22)
  const warm = new T.MeshBasicMaterial({ color: '#fff6c1', toneMapped: false })
  const cyan = new T.MeshBasicMaterial({ color: '#a7fbff', toneMapped: false })
  const frost = material('#8682b0', 0, 0.94)
  const velvet = material('#f2e8ed', 0, 0.76)
  const sky = material('#85abdc')
  pine.side = needles.side = frost.side = T.DoubleSide
  const matrix = new T.Matrix4()
  function put(g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (rz) g.rotateZ(rz)
    if (rx) g.rotateX(rx)
    if (ry) g.rotateY(ry)
    g.translate(x, y, z).applyMatrix4(matrix)
    if (!pieces.has(m)) pieces.set(m, [])
    pieces.get(m)!.push(g)
  }
  function at(x: number, y: number, z: number, size: number, ry: number, rz: number, fn: () => void) {
    const prev = matrix.clone()
    matrix.multiply(
      new T.Matrix4().compose(
        new V(x, y, z),
        new T.Quaternion().setFromEuler(new T.Euler(0, ry, rz)),
        new V(size, size, size),
      ),
    )
    fn()
    matrix.copy(prev)
  }
  const spheres = new Map<number, T.SphereGeometry>()
  function ball(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
    rz = 0,
    n = w > 0.12 ? (compact ? 24 : 32) : w > 0.046 ? (compact ? 10 : 13) : w > 0.018 ? (compact ? 6 : 8) : 6,
  ) {
    if (!spheres.has(n)) spheres.set(n, new T.SphereGeometry(1, n, n / 2 + 1))
    put(spheres.get(n)!.clone().scale(w, h, d), m, x, y, z, 0, 0, rz)
  }
  function box(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rz = 0,
    r = 0,
  ) {
    put(r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), m, x, y, z, 0, 0, rz)
  }
  function line(m: T.Material, pts: Vec[], r: number) {
    put(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(pts.map((p) => new V(...p))),
        Math.max(8, pts.length),
        r,
        compact ? 4 : 5,
        false,
      ),
      m,
    )
  }
  function lathe(m: T.Material, pts: [number, number][]) {
    put(
      new T.LatheGeometry(
        pts.map((p) => new T.Vector2(...p)),
        compact ? 64 : 96,
      ),
      m,
    )
  }
  function ring(m: T.Material, y: number, r: number, w: number) {
    put(new T.TorusGeometry(r, w, compact ? 5 : 7, r > 0.5 ? (compact ? 64 : 92) : 32), m, 0, y, 0, PI / 2)
  }
  const lamps: { p: T.Vector3; color: T.Color; r: number; star: number }[] = []
  function glow(x: number, y: number, z: number, r: number, color = '#ff7618', star = 0) {
    const p = new V(x, y, z).applyMatrix4(matrix)
    if (Math.hypot(p.x, p.y - 0.19, p.z) < 0.994)
      lamps.push({ p, color: new T.Color(color), r: r * matrix.getMaxScaleOnAxis(), star })
  }
  function star(m: T.Material, x: number, y: number, z: number, r: number) {
    const shape = new T.Shape()
    for (let a = 0; a < 10; a++) {
      const t = (a * PI) / 5,
        r1 = r * (a % 2 ? 0.45 : 1)
      if (a === 0) shape.moveTo(0, r)
      else shape.lineTo(sin(t) * r1, cos(t) * r1)
    }
    shape.closePath()
    put(
      new T.ExtrudeGeometry(shape, {
        depth: r * 0.13,
        bevelThickness: r * 0.09,
        bevelSize: r * 0.06,
        bevelSegments: 2,
      }),
      m,
      x,
      y,
      z,
    )
  }
  // Turned, lacquered plinth with inset stars and fine wire inlays.
  lathe(lacquer, [
    [0, -1.15],
    [0.81, -1.15],
    [0.86, -1.14],
    [0.89, -1.11],
    [0.89, -1.065],
    [0.875, -1.036],
    [0.825, -1.01],
    [0.773, -0.978],
    [0.75, -0.934],
    [0.733, -0.87],
    [0.727, -0.814],
    [0.733, -0.768],
    [0.765, -0.735],
    [0.816, -0.701],
    [0.825, -0.669],
    [0.815, -0.628],
    [0.799, -0.598],
    [0.774, -0.572],
    [0.745, -0.543],
    [0, -0.543],
  ])
  for (const [y, r, w] of [
    [-1.12, 0.881, 0.012],
    [-1.063, 0.889, 0.017],
    [-1.032, 0.866, 0.009],
    [-0.986, 0.79, 0.015],
    [-0.964, 0.761, 0.004],
    [-0.763, 0.74, 0.006],
    [-0.728, 0.777, 0.014],
    [-0.69, 0.817, 0.011],
    [-0.621, 0.816, 0.023],
    [-0.598, 0.789, 0.012],
    [-0.555, 0.766, 0.017],
  ])
    ring(brass, y, r, w)
  for (let i = -9; i <= 9; i++) {
    const t = (i * PI) / 17
    at(0.743 * sin(t), -0.86, 0.743 * cos(t), 1, t, 0, () => {
      if (i % 2) ball(brass, 0, 0, 0, 0.009)
      else {
        star(gold, 0, 0, 0, i ? 0.038 : 0.062)
        for (const s of [-1, 1]) ball(brass, s * 0.077, 0, 0, 0.005)
      }
    })
  }
  // Snowdrifts
  lathe(snow, [
    [0, -0.603],
    [0.61, -0.603],
    [0.69, -0.576],
    [0.75, -0.528],
    [0.766, -0.485],
    [0.76, -0.46],
    [0.735, -0.412],
    [0.699, -0.392],
    [0.55, -0.38],
    [0.2, -0.35],
    [0, -0.35],
  ])
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16
    ball(
      snow,
      0.531 * sin(a),
      -0.462 + 0.012 * sin(10 * a),
      0.173,
      0.075 + 0.018 * cos(a * 5),
      0.172,
      0,
      compact ? 10 : 14,
    )
  }
  // Jagged, drooping boughs with alternating needle clusters. Layer a
  // narrower cover of snow over the upper faces, broken along each edge.
  function bough(y: number, h: number, r: number, angle: number, span: number, heavy: boolean) {
    const phase = random() * tau
    const lean = (random() - 0.5) * 0.38
    const drop = 0.05 * random()
    const rib = (cover: boolean) => {
      const steps = heavy ? (compact ? 5 : 9) : compact ? 8 : 13
      const g = new T.PlaneGeometry(1, 1, 2, steps)
      const pos = g.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const t = 1 - g.attributes.uv.getY(i)
        const edge = g.attributes.uv.getX(i) * 2 - 1
        const f = t * (cover ? 0.8 + 0.14 * sin(phase) : 1)
        const u = 0.09 + 0.89 * f
        const width =
          (0.071 + 0.71 * sin(PI * f) ** 0.61) * span * (1.3 + 0.34 * sin(phase + f * 53) + 0.11 * edge)
        const a = angle + lean * f + edge * width * (cover ? 0.52 : 1)
        const radius = r * (u + (edge === 0 ? 0 : 0.066 * sin(phase + f * 60)))
        const height =
          y +
          h * (1 - f ** 0.72) -
          drop * f +
          0.013 * sin(phase + f * 12) -
          Math.abs(edge) * 0.026 +
          (cover ? 0.017 : 0)
        pos.setXYZ(i, radius * sin(a), height, radius * cos(a))
      }
      g.computeVertexNormals()
      put(g, cover ? frost : sin(phase) > 0.08 ? pine : needles)
    }
    rib(false)
    if (heavy || random() > 0.28) rib(true)
  }
  function tree(main = false) {
    box(wood, 0, 0.09, 0, 0.06, 0.18, 0.06)
    const levels = main ? 12 : 8
    for (let j = 0; j < levels; j++) {
      const f = j / levels,
        y = 0.126 + f * 1.08,
        h = 0.355 - 0.167 * f,
        r = 0.413 * (1 - 0.877 * f),
        phase = random() * tau,
        count = main ? 24 - j : 10
      for (let b = 0; b < count; b++) {
        const a = phase + (b * tau) / count
        if (cos(a) > -0.61) bough(y, h, r * (0.88 + 0.33 * random()), a, tau / count, !main)
      }
      if (main) {
        const pts: Vec[] = []
        for (let i = 0; i <= 45; i++) {
          const t = (i * PI) / 36 - 2
          const p: Vec = [r * sin(t) * 0.993, y + 0.011 + 0.039 * cos(5 * t + j), r * cos(t) * 0.993]
          pts.push(p)
          if (i % 2 === 0 && (j < 6 || i % 4 === 0)) {
            glow(...p, 0.083 + random() * 0.099, '#ff6701', random() > 0.92 ? 1 : 0)
          }
        }
        line(brass, pts, 0.0034)
        for (let k = 0; k < 9 - j * 0.62; k++) {
          const t = k * 0.402 - 1.5 + random() * 0.23
          ball(
            random() > 0.5 ? gold : ruby,
            r * sin(t),
            y - 0.018,
            r * cos(t),
            (0.019 + random() * 0.022) * (1 - f * 0.53),
          )
        }
      } else
        for (let i = 0; i < 4; i++) {
          const a = random() * PI - 1.57
          glow(sin(a) * r, y + 0.025, cos(a) * r, 0.097)
        }
    }
    if (main) {
      star(gold, 0, 1.342, 0, 0.113)
      star(warm, 0, 1.342, 0.024, 0.081)
      glow(0, 1.342, 0.047, 0.52, '#ff5400', 1)
      glow(0, 1.342, 0.047, 0.247, '#ffd53b', 1)
    }
  }
  for (const [x, z, s] of [
    [-0.626, -0.22, 0.65],
    [-0.567, -0.362, 0.781],
    [-0.327, -0.53, 0.62],
    [0.168, -0.62, 0.897],
    [0.44, -0.47, 0.75],
    [0.617, -0.267, 0.59],
    [0.659, 0.01, 0.51],
    [-0.687, 0.03, 0.386],
  ]) {
    at(x, -0.413, z, s, 0, 0, () => tree())
  }
  at(-0.157, -0.373, -0.137, 1, 0, 0, () => tree(true))
  function house() {
    box(wood, 0, 0.119, 0, 0.26, 0.263, 0.23)
    const shape = new T.Shape().moveTo(-0.13, 0.24).lineTo(0, 0.41).lineTo(0.13, 0.24)
    put(new T.ExtrudeGeometry(shape, { depth: 0.23, bevelEnabled: false }), wood, 0, 0, -0.115)
    for (const s of [-1, 1]) {
      box(chocolate, s * 0.085, 0.306, 0, 0.299, 0.03, 0.302, -s * 0.9)
      box(snow, s * 0.085, 0.336, 0, 0.31, 0.047, 0.313, -s * 0.9, 0.018)
      box(cream, s * 0.123, 0.123, 0.116, 0.014, 0.24, 0.008)
    }
    box(wood, 0.066, 0.414, -0.046, 0.056, 0.124, 0.056)
    box(snow, 0.066, 0.475, -0.046, 0.07, 0.021, 0.07, 0, 0.01)
    box(chocolate, 0, 0.09, 0.117, 0.059, 0.18, 0.015)
    for (const s of [-1, 1]) {
      for (const x of [-0.087, 0.087]) {
        box(warm, x, 0.127, 0.121, 0.045, 0.078, 0.009)
        box(wood, x, 0.127, 0.127, 0.006, 0.078, 0.005)
        box(wood, x, 0.127, 0.127, 0.045, 0.006, 0.005)
        glow(x, 0.127, 0.139, 0.19)
        box(snow, x, 0.081, 0.125, 0.06, 0.012, 0.018)
      }
      for (const z of [-0.066, 0.033]) {
        box(warm, s * 0.131, 0.128, z, 0.006, 0.072, 0.046)
        box(wood, s * 0.136, 0.13, z, 0.006, 0.007, 0.046)
        glow(s * 0.14, 0.13, z, 0.15)
      }
    }
    ball(warm, 0, 0.29, 0.119, 0.031, 0.031, 0.004)
    glow(0, 0.29, 0.134, 0.172)
    for (let i = 0; i <= 12; i++) {
      const x = (i - 6) * 0.029
      const y = 0.403 - Math.abs(x) * 1.26

      glow(x, y, 0.16, 0.041)
    }
  }
  at(-0.544, -0.407, 0.126, 0.89, 0.52, 0, house)
  at(0.62, -0.411, 0.035, 0.72, -0.59, 0, house)
  at(-0.719, -0.382, -0.074, 0.72, 0.65, 0, house)
  // A wind-up companion, with articulated arms, a glass display and a knitted cap.
  at(0.325, -0.393, 0.343, 0.989, -0.314, 0, () => {
    for (const s of [-1, 1]) {
      ball(graph, s * 0.074, 0.105, 0, 0.055, 0.082, 0.056)
      ball(pearl, s * 0.079, 0.052, 0.021, 0.072, 0.061, 0.088)
      ball(graph, s * 0.08, 0.024, 0.027, 0.073, 0.031, 0.087)
      ball(cream, s * 0.08, 0.043, 0.027, 0.074, 0.016, 0.088)
      ball(graph, s * 0.128, 0.259, 0, 0.049)
    }
    ball(pearl, 0, 0.217, 0, 0.147, 0.16, 0.133)
    box(graph, 0, 0.231, 0.129, 0.114, 0.079, 0.021, 0, 0.022)
    box(brass, 0, 0.231, 0.14, 0.09, 0.055, 0.012, 0, 0.013)
    box(graph, 0, 0.231, 0.147, 0.08, 0.044, 0.005, 0, 0.009)
    for (let k = -1; k <= 1; k++) box(cyan, k * 0.022, 0.232, 0.151, 0.013, 0.024, 0.002)
    for (const s of [-1, 1])
      at(s * 0.145, 0.252, 0.013, 1, s * 0.21, s === 1 ? 2.3 : -0.41, () => {
        ball(pearl, 0, -0.058, 0, 0.046, 0.076, 0.046)
        ball(graph, 0, -0.116, 0, 0.035)
        ball(ruby, 0, -0.141, 0, 0.052, 0.033, 0.053)
        ball(brass, 0, -0.157, 0, 0.052, 0.011, 0.053)
        ball(pearl, 0, -0.189, 0, 0.055, 0.055, 0.052)
        ball(pearl, -s * 0.039, -0.17, 0.021, 0.022, 0.032, 0.022)
      })
    box(red, -0.083, 0.239, 0.131, 0.061, 0.176, 0.022, -0.31, 0.01)
    box(cream, -0.103, 0.18, 0.132, 0.06, 0.014, 0.023, -0.31)
    ring(red, 0.324, 0.131, 0.046)
    ring(ruby, 0.308, 0.138, 0.028)
    ring(cream, 0.303, 0.161, 0.005)
    at(0, 0.505, 0, 1, 0.098, 0.093, () => {
      ball(pearl, 0, 0, 0, 0.239, 0.197, 0.19)
      for (const s of [-1, 1]) {
        ball(graph, s * 0.228, 0, 0, 0.045, 0.094, 0.093)
        ball(gold, s * 0.245, 0, 0, 0.041, 0.083, 0.082)
        ball(ruby, s * 0.261, 0, 0, 0.038, 0.072, 0.073)
        ball(cream, s * 0.289, 0, 0, 0.019, 0.043, 0.044)
      }
      // Elliptical superquadric with a soft rectangular contour.
      function screen(m: T.Material, w: number, h: number, d: number, z: number) {
        const g = new T.SphereGeometry(1, 48, 26)
        const v = g.attributes.position
        const round = (n: number) => Math.sign(n) * Math.abs(n) ** 0.747
        for (let i = 0; i < v.count; i++) {
          const x = round(v.getX(i)),
            y = round(v.getY(i))
          v.setXYZ(i, w * x, h * y, d * round(v.getZ(i)) - 0.052 * x * x)
        }
        g.computeVertexNormals()
        put(g, m, 0, -0.011, z)
      }
      screen(brass, 0.213, 0.143, 0.095, 0.115)
      screen(visor, 0.205, 0.133, 0.094, 0.124)
      for (const s of [-1, 1]) {
        ball(sky, s * 0.084, -0.004, 0.213, 0.031, 0.053, 0.007)
        ball(cyan, s * 0.084, -0.004, 0.219, 0.024, 0.047, 0.005)
        glow(s * 0.084, -0.004, 0.223, 0.165, '#009aff')
        glow(s * 0.084, -0.004, 0.223, 0.142, '#006dff')
        for (let i = 0; i < 3; i++)
          ball(ruby, s * (0.111 + 0.011 * i), -0.064, 0.187, 0.004, 0.011, 0.005, -0.31)
      }
      line(
        cyan,
        [
          [-0.023, -0.05, 0.215],
          [0, -0.06, 0.216],
          [0.023, -0.05, 0.215],
        ],
        0.005,
      )
      at(0, 0.124, -0.008, 1, 0.021, -0.18, () => {
        const geo = new T.SphereGeometry(1, 39, 27)
        const pos = geo.attributes.position
        for (let i = 0; i < pos.count; i++) {
          const t = pos.getY(i) * 0.5 + 0.5
          const f = (1 - 0.64 * t) * (1 + 0.046 * sin(t * 35))
          const z = pos.getZ(i)
          pos.setXYZ(
            i,
            -0.268 * pow(t, 2.2) + 0.242 * f * pos.getX(i),
            t * 0.39 - 0.1 - 0.255 * t ** 7 + 0.017 * sin(7 * t + 3 * z),
            0.2 * z * f,
          )
        }
        geo.computeVertexNormals()
        put(geo, red)
        ball(velvet, -0.285, 0.023, 0.02, 0.069)
        ball(velvet, 0, 0.008, 0, 0.247, 0.06, 0.217)
        for (let i = 0; i < 39; i++) {
          const t = (i * tau) / 39
          ball(velvet, 0.208 * sin(t), 0.004, 0.173 * cos(t), 0.041, 0.056, 0.036, t * 0.15)
        }
      })
    })
  })
  function gift(m: T.Material, r: T.Material) {
    box(m, 0, 0.075, 0, 0.156, 0.15, 0.145, 0, 0.006)
    box(m, 0, 0.145, 0, 0.164, 0.035, 0.155, 0, 0.005)
    box(r, 0, 0.084, 0, 0.166, 0.164, 0.023)
    box(r, 0, 0.084, 0, 0.025, 0.166, 0.158)
    for (const s of [-1, 1]) {
      line(
        r,
        [
          [0, 0.164, 0],
          [0.051 * s, 0.186, 0.013],
          [0.046 * s, 0.203, 0.031],
          [0, 0.164, 0],
        ],
        0.007,
      )
    }
    ball(r, 0, 0.17, 0, 0.019)
  }
  for (const [x, z, s, a] of [
    [-0.363, 0.328, 0.946, 0.186],
    [-0.175, 0.421, 1.26, -0.196],
    [0, 0.432, 0.738, 0.195],
    [-0.323, 0.519, 0.827, -0.434],
    [-0.496, 0.412, 0.66, 0.108],
    [-0.054, 0.546, 0.63, -0.093],
    [0.49, 0.369, 0.747, -0.19],
    [0.625, 0.237, 0.495, 0.12],
  ]) {
    at(x, -0.412, z, s, a, 0, () => gift(s > 0.75 ? ruby : brass, s > 0.75 ? gold : ruby))
  }
  const sparks = randomSource()
  for (let k = 0; k < 127; k++) {
    const x = sparks() * 1.826 - 0.913,
      y = sparks() * 1.42 - 0.125
    const z = -Math.sqrt(Math.max(0.001, 0.89 - (y - 0.19) ** 2 - x * x))
    if (x * x + (y - 0.19) ** 2 < 0.81) {
      glow(x, y, z, 0.031 + sparks() ** 3 * 0.093, '#ff621f', k % 13 === 0 ? 1 : 0)
    }
  }
  for (let j = 0; j < 24; j++) {
    const t = (j - 12) * 0.125
    const p: Vec = [0.747 * sin(t), -0.433, 0.747 * cos(t)]
    glow(...p, 0.17, '#ff3702', -0.2)
  }
  // Merge the static scenery once, so all ornaments using the same material take a single draw.
  for (const [m, list] of pieces) {
    const items = list.every((g) => g.index) ? list : list.map((g) => (g.index ? g.toNonIndexed() : g))
    const g = mergeGeometries(items)
    const pos = g.attributes.position
    const p = new V()
    const colors: number[] = []
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i)
      const shade =
        m === snow && p.y < -0.35
          ? 0.97 - 0.27 * Math.min(1, Math.max(0, p.y + 0.42) * 16)
          : m === frost
            ? 0.76 + 0.24 * Math.sin(i * 43)
            : 1
      colors.push(shade, shade, shade)
      const d = Math.hypot(p.x, p.z)
      if (Math.abs(p.y + 0.41) < 0.39 && p.y > -0.599 && d > 0.7) {
        const radius = Math.sqrt(0.938 - (p.y - 0.19) ** 2)
        if (d > radius) pos.setXYZ(i, (p.x * radius) / d, p.y, (p.z * radius) / d)
      }
    }
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    m.vertexColors = true
    root.add(new T.Mesh(g, m))
    new Set([...items, ...list]).forEach((item) => item.dispose())
  }
  spheres.forEach((g) => g.dispose())
  pieces.clear()
  const lights = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { time: { value: 0 } },
      vertexShader: `
      uniform float time;
      varying vec2 xy;
      varying vec3 tint;
      varying float spike;
      void main(){
       xy=uv*2.-1.;
       vec4 p=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
       p.xy+=position.xy*instanceMatrix[0].x;
       tint=instanceColor*(.96+.04*sin(time*4.+float(gl_InstanceID)));
       spike=instanceMatrix[1].y;
       gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `
      varying vec2 xy;
      varying vec3 tint;
      varying float spike;
      void main(){
       float d=length(xy);
       vec2 rays=abs(xy);
       float flare=max(0.,spike)*(exp(-min(rays.x,rays.y)*77.)*1.47+.46*exp(-abs(rays.x-rays.y)*71.));
       float a=pow(max(0.,1.-d),2.)*(.62+1.5*exp(-d*10.))+flare*max(0.,1.-d);
       float core=1.-smoothstep(.052,.134,d);
       gl_FragColor=spike<0.?vec4(tint,a*.76):vec4(tint+vec3(0.95,0.75,0.55)*(core+.38*flare),a);
       #include <colorspace_fragment>
      }`,
    }),
    lamps.length,
  )
  lamps.forEach(({ p, r, star, color }, i) => {
    lights.setMatrixAt(i, new T.Matrix4().makeScale(r, star, 1).setPosition(p))
    lights.setColorAt(i, color)
  })
  lights.frustumCulled = false
  lights.renderOrder = 3
  root.add(lights)
  // An instanced, spherical snow field. Integrate the shake impulse into the
  // animation clock so changes in speed never skip or rewind a flake.
  const snowMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, swirl: { value: 0 }, gust: { value: 0 } },
    vertexShader: `
    varying vec2 xy;
    varying float light;
    uniform float time,swirl,gust;
    void main(){
      vec3 seed=instanceMatrix[3].xyz;
      float t=seed.x*6.283185;
      float r=seed.y*.96;
      float top=sqrt(.97-r*r);
      float bottom=min(top,.633);
      float f=fract(seed.z+time*(.051+.13*seed.x)-swirl*(.12+seed.y*.19));
      float y=mix(top,-bottom,f);
      float theta=t+sin(seed.z*21.+time*.93)*.168+swirl*(1.+.65*seed.z)+gust*sin(time*4.+t)*.19;
      vec3 pt=vec3(r*cos(theta),y+.19,r*sin(theta));
      vec4 p=modelViewMatrix*vec4(pt,1.);
      float size=instanceMatrix[0].x*(.77+.35*abs(sin(time+t)));
      float a=theta+time*(seed.x+.45);
      xy=uv*2.-1.;
      p.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*size*vec2(1.,.79);
      light=(.5+seed.z*.5)*smoothstep(0.,.06,min(f,1.-f));
      gl_Position=projectionMatrix*p;
    }`,
    fragmentShader: `
    varying vec2 xy;varying float light;
    void main(){
       gl_FragColor=vec4(1.,.942,.88,(1.-smoothstep(.42,1.,length(xy)))*light);
    }`,
  })
  const flakes = new T.InstancedMesh(new T.PlaneGeometry(), snowMat, compact ? 510 : 1200)
  flakes.frustumCulled = false
  flakes.renderOrder = 2
  for (let i = 0; i < flakes.count; i++) {
    flakes.setMatrixAt(
      i,
      new T.Matrix4()
        .makeScale(0.007 + 0.02 * random() ** 3, 1, 1)
        .setPosition(random(), Math.sqrt(random()), random()),
    )
  }
  root.add(flakes)
  // A thin dielectric shell. Analytic studio-strip reflections avoid an extra
  // full-scene transmission pass on phones. The grazing ray through the second
  // glass interface produces a narrower, secondary highlight.
  const shell = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      ior: { value: 1.46 },
      thickness: { value: 0.024 },
      roughness: { value: 0.043 },
      transmission: { value: 0.97 },
      gust: { value: 0 },
    },
    vertexShader: `
     varying vec3 N;
     void main(){
       N=normalMatrix*normal;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
    fragmentShader: `
      varying vec3 N;
      uniform float gust,ior,thickness,roughness,transmission;
      float pulse(float x,float w){return exp(-pow(abs(x/w),2.));}
      float strip(vec2 p,vec2 center,float x,float y){
        vec2 q=(p-center)/vec2(x,y);
        return exp(-dot(q,q));
      }
      void main(){
        vec3 n=normalize(N);
        float z=clamp(n.z,0.,1.);
        vec3 ray=refract(vec3(0.,0.,-1.),n,1./ior);
        float r0=pow((ior-1.)/(ior+1.),2.);
        float F=r0+(1.-r0)*pow(1.-z,4.);
        float a=atan(n.y,n.x);
        float r=length(n.xy);
        float inner=1.-thickness*1.6/abs(dot(n,ray));
        vec3 pink=vec3(1.,.36,.22),ice=vec3(.38,.55,1.);
        vec3 tint=mix(pink,ice,smoothstep(-.28,.91,n.y+.3*n.x));
        float highlight=.4*pulse(a-1.42,.43)+pulse(abs(a)-2.64,.62)+pulse(abs(a)-2.89,.25)+.7*pulse(a-.41,.24)+pulse(a+1.92,.46);
        float fine=pulse(r-inner,.005)*(.18+highlight*.33)+pulse(r-inner-.013,.002)*.09;
        float broad=pulse(r-.973,roughness)*highlight*.45;
        vec3 rgb=tint*(F*1.34+fine+broad)+vec3(1.,.93,.82)*pulse(r-.994,.004)*(.42+.72*highlight);
        rgb+=vec3(1.,.78,.73)*(.8*pulse(a-2.59,.32)*pulse(r-.922,.015)+.6*pulse(a-.37,.21)*pulse(r-.913,.01));
        rgb+=vec3(.61,.72,1.)*(.97*pulse(a-1.45,.27)*pulse(r-.905,.031)+.28*pulse(a-.95,.45)*pulse(r-.84,.082));
        rgb+=vec3(1.,.65,.46)*(.51*pulse(a+2.35,.56)*pulse(r-.867,.043)+.31*pulse(a+.43,.3)*pulse(r-.878,.018));
        rgb+=vec3(1.,.79,.7)*(strip(n.xy,vec2(-.822,.397),.024,.029)+strip(n.xy,vec2(.84,.352),.012,.021));
        float alpha=clamp(1.-transmission+.24*F+max(rgb.r,max(rgb.g,rgb.b)),.03,1.);
        gl_FragColor=vec4((rgb+vec3(.012,.003,.008))*(1.+gust*.52)/alpha,alpha);
        #include <colorspace_fragment>
      }`,
  })
  const globe = new T.Mesh(new T.SphereGeometry(1, compact ? 80 : 112, compact ? 44 : 64), shell)
  globe.position.y = 0.19
  globe.renderOrder = 4
  root.add(globe)
  const backdrop = new T.Mesh(
    new T.SphereGeometry(0.987, 48, 28),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.BackSide,
      vertexShader: `
    varying vec3 N;
    void main(){
      N=normalMatrix*normal;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
      fragmentShader: `
    varying vec3 N;
    void main(){
      vec3 n=normalize(N);
      vec3 c=mix(vec3(.61,.018,.003),vec3(.05,.004,.076),smoothstep(-.43,.89,n.y));
      c+=vec3(.65,.044,.014)*pow(1.+n.z,3.);
      gl_FragColor=vec4(c,.58);
      #include <colorspace_fragment>
    }`,
    }),
  )
  backdrop.position.y = 0.19
  backdrop.renderOrder = 1
  root.add(backdrop)

  const firelight = new T.PointLight('#ff771e', 0.11, 1.23)
  firelight.position.set(-0.298, -0.223, 0.568)
  root.add(firelight)
  const starlight = new T.PointLight('#ff620f', 0.42, 0.989)
  starlight.position.set(-0.16, 0.907, 0.096)
  root.add(starlight)
  const underlight = new T.PointLight('#ff3f09', 0.16, 0.919)
  underlight.position.set(0.288, -0.223, 0.699)
  root.add(underlight)
  const backlight = new T.PointLight('#ff3e06', 1.96, 1.76)
  backlight.position.set(0.08, 0.299, -0.831)
  root.add(backlight)
  return {
    root,
    step({ x, y, energy }: Input['motion']['current'], dt: number) {
      root.rotation.set(x, y, -y * 0.27)
      shell.uniforms.gust.value = energy
      snowMat.uniforms.time.value += dt
      snowMat.uniforms.swirl.value += dt * energy * 3.21
      snowMat.uniforms.gust.value = energy
      lights.material.uniforms.time.value += dt
      firelight.intensity = 0.143 + energy * 0.11
    },
    dispose() {
      root.traverse((object) => {
        if (object instanceof T.Mesh) {
          object.geometry.dispose()
          object.material.dispose()
        }
        if (object instanceof T.InstancedMesh) object.dispose()
      })
    },
  }
}

export default function Scene({ motion, mobile, reduced, software }: Input) {
  const globe = useMemo(() => makeGlobe(mobile, software), [mobile, software])
  useEffect(() => () => globe.dispose(), [globe])
  useFrame((_, dt) =>
    globe.step(
      motion.current,
      reduced && motion.current.energy < 0.01 ? 0 : Math.min(software ? 0.35 : 0.07, dt),
    ),
  )
  return (
    <>
      <hemisphereLight args={['#d6dcff', '#9b493c', 0.92]} />
      <directionalLight color="#ffe1bd" position={[-4, 6, 3]} intensity={2.23} />
      <directionalLight color="#96baff" position={[4, 3, -3]} intensity={3.91} />
      <primitive object={globe.root} />
    </>
  )
}
