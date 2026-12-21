'use client'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrthographicCamera } from '@react-three/drei'
import { useEffect, useRef, type MutableRefObject } from 'react'
import Scene from './Scene'

type Props = {
  active: boolean
  software: boolean
  motion: MutableRefObject<{ x: number; y: number; energy: number }>
  reduced: boolean
  mobile: boolean
  onReady: () => void
  onLost: () => void
}
function Display(props: Props) {
  const { size, gl, invalidate } = useThree()
  const frames = useRef(0)
  useEffect(() => {
    const el = gl.domElement
    el.addEventListener('webglcontextlost', props.onLost)
    return () => el.removeEventListener('webglcontextlost', props.onLost)
  }, [gl, props.onLost])
  useFrame(() => {
    if (++frames.current === 2) props.onReady()
  })
  useEffect(() => {
    if (!props.active) return
    invalidate()
    // Render at a bounded rate even on high-refresh monitors.
    let moving = false
    const t = setInterval(
      () => {
        const shaking = props.motion.current.energy > 0
        if (!props.reduced || frames.current < 3 || moving || shaking) invalidate()
        moving = shaking
      },
      props.software ? 600 : 34,
    )
    return () => clearInterval(t)
  }, [invalidate, props.motion, props.reduced, props.active, props.software])
  return (
    <>
      <OrthographicCamera
        makeDefault
        position={[0, 0.44, 8]}
        rotation={[-Math.atan(0.055), 0, 0]}
        zoom={size.height / 2.55}
        near={0.1}
        far={15}
      />
      <Scene {...props} />
    </>
  )
}
export default function GlobeCanvas(props: Props) {
  return (
    <Canvas
      gl={{ antialias: !props.software, alpha: true, powerPreference: 'default' }}
      frameloop="demand"
      dpr={props.software ? 1 : [1, props.mobile ? 1 : 1.25]}
    >
      <Display {...props} />
    </Canvas>
  )
}
