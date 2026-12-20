import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || (existsSync(edge) ? edge : undefined),
  args: ['--disable-webgl', '--mute-audio'],
})
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  await page.goto(process.env.MUSIC_TEST_URL || 'http://127.0.0.1:3000/', {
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
  await button('Mute music').click()
  assert.ok(await audio.evaluate((a) => a.paused))
  await button('Play music').click()
  await page.waitForFunction(() => document.querySelector('audio').currentTime > 0.6)
  await button('Mute music').click()
  console.log('Playback, wraparound, pause and resume passed')
} finally {
  await browser.close()
}
