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
    if (props.active && !props.reduced && !props.software) invalidate()
  })
  useEffect(() => {
    if (!props.active) return
    invalidate()
    const ctx = gl.getContext(),
      ext = ctx.getExtension('WEBGL_debug_renderer_info')
    const software =
      !!ext && /SwiftShader|llvmpipe|software/i.test(ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL))
    if (!software && !props.reduced) {
      return
    }
    const t = setInterval(
      () => {
        if (!props.reduced || frames.current < 3 || props.motion.current.energy > 0) invalidate()
      },
      software ? 600 : 32,
    )
    return () => clearInterval(t)
  }, [gl, invalidate, props.motion, props.reduced, props.active])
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
      gl={{ antialias: !props.software, alpha: true, powerPreference: 'high-performance' }}
      frameloop="demand"
      dpr={props.software ? 1 : [1, props.mobile ? 1.2 : 1.4]}
    >
      <Display {...props} />
    </Canvas>
  )
}
