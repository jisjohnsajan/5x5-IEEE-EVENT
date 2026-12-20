import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || (existsSync(edge) ? edge : undefined),
  args: ['--disable-webgl', '--mute-audio'],
})
const url = process.env.MUSIC_TEST_URL || 'http://127.0.0.1:3000/'
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  await page.goto(url, {
    waitUntil: 'domcontentloaded',
  })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const audio = page.locator('audio')
  assert.ok(await audio.evaluate((a) => a.paused && a.loop && a.src.endsWith('/jingle-bell-jump.mp3')))
  await button('Play music').click()
  await page.waitForFunction(() => document.querySelector('audio').currentTime > 0.25)
  console.log('Duration (s)', await audio.evaluate((a) => a.duration))
  await audio.evaluate((a) => {
    a.currentTime = a.duration - 1
  })
  await page.waitForFunction(() => {
    const a = document.querySelector('audio')
    return !a.seeking && !a.paused && a.currentTime > 0.1 && a.currentTime < 2
  })
  await button('Pause music').click()
  assert.ok(await audio.evaluate((a) => a.paused))
  const pausedAt = await audio.evaluate((a) => a.currentTime)
  await button('Play music').click()
  await page.waitForFunction((t) => document.querySelector('audio').currentTime > t + 0.3, pausedAt)
  await button('Pause music').click()
  console.log('Playback, wraparound, pause and resume passed')
  await page.close()

  const phone = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  })
  phone.setDefaultTimeout(10000)
  let release
  const gate = new Promise((resolve) => {
    release = resolve
  })
  await phone.route('**/jingle-bell-jump.mp3', async (route) => {
    await gate
    await route.continue().catch(() => {})
  })
  await phone.goto(url, { waitUntil: 'domcontentloaded' })
  const speaker = phone.locator('button.music')
  const state = async (status, pressed) => {
    await phone.locator('button.music[data-status="' + status + '"]').waitFor()
    assert.equal(await speaker.getAttribute('aria-pressed'), String(pressed))
    assert.equal(await phone.locator('audio').evaluate((a) => a.paused), !pressed)
  }
  await phone.waitForResponse('**/api/account', { timeout: 1800 }).catch(() => {})
  await speaker.tap()
  await state('loading', true)
  await speaker.tap()
  await state('paused', false)
  release()
  await phone
    .locator('audio')
    .evaluate((a) =>
      a.readyState
        ? true
        : new Promise((ok) => a.addEventListener('loadedmetadata', () => ok(true), { once: true })),
    )
  await state('paused', false)
  await speaker.tap()
  await state('playing', true)
  for (let i = 0; i < 5; i++) await speaker.tap()
  await state('paused', false)
  await speaker.tap()
  await state('playing', true)
  await phone.locator('audio').evaluate((a) => a.pause())
  await state('paused', false)
  console.log('Delayed start, cancellation, rapid mobile taps and external pause passed')

  await phone.unroute('**/jingle-bell-jump.mp3')
  await phone.route('**/jingle-bell-jump.mp3', (r) => r.abort())
  await phone.locator('audio').evaluate((a) => a.load())
  await phone.locator('button.music[data-status="failed"]').waitFor()
  await phone.unroute('**/jingle-bell-jump.mp3')
  await speaker.tap()
  await state('playing', true)
  await speaker.tap()
  await state('paused', false)
  console.log('Network failure and single-tap retry passed')
} finally {
  await browser.close()
}
