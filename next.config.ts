import type { NextConfig } from 'next'
const previewHost = process.env.CODEX_PREVIEW_HOST
const config: NextConfig = {
  env: { NEXT_PUBLIC_UPLOAD_MB: process.env.VERCEL ? '4' : '5' },
  devIndicators: false,
  outputFileTracingIncludes: { '/api/event': ['./quiz-media/*.webp'] },
  experimental: { cpus: 3 },
  allowedDevOrigins: previewHost ? [previewHost] : [],
}
export default config
