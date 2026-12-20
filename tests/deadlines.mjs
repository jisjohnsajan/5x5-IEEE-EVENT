import { DatabaseSync } from 'node:sqlite'
import { chromium, request } from 'playwright'
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'

const dir = mkdtempSync(join(tmpdir(), 'sleigh-deadlines-'))
const file = join(dir, 'clock.sqlite')
const baseURL = 'http://127.0.0.1:3198'
const server = spawn(
  process.execPath,
  ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '3198'],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      SUPABASE_DB_URL: '',
      DATABASE_PATH: file,
      SECURE_COOKIES: 'false',
      GOOGLE_CLIENT_ID: '',
      GOOGLE_CLIENT_SECRET: '',
      GOOGLE_REFRESH_TOKEN: '',
      GOOGLE_FOLDER_ID: '',
    },
  },
)
let browser, admin
const headers = { 'X-Sleigh-The-Code': '1' }
const password = 'Clock-check-42'
async function post(client, path, form) {
  const res = await client.post('/api/' + path, { headers, form })
  assert.equal(res.status(), 200, await res.text())
  return res.json()
}
try {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw Error('Test server exited')
    if ((await fetch(baseURL + '/api/event?public=1').catch(() => null))?.ok) break
    await wait(200)
  }
  assert.ok(existsSync(file), 'Refusing to run outside the isolated database')
  const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || (existsSync(edge) ? edge : undefined),
    args: ['--disable-webgl'],
  })
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(10000)
  admin = await request.newContext({ baseURL })
  for (const [client, admission] of [
    [admin, 'CLOCKORG'],
    [page.request, 'CLOCKUSER'],
  ]) {
    await post(client, 'account?action=register', {
      admission,
      password,
      email: admission + '@example.invalid',
      name: admission,
      vml: 'VML' + admission,
      phone: '0000000000',
      className: 'CSE',
    })
  }
  const db = new DatabaseSync(file)
  db.exec("INSERT INTO admins(owner) SELECT id FROM users WHERE admission='CLOCKORG'")
  db.close()
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.locator('.loginLink').waitFor()
  const ids = {},
    deadlines = {}
  const start = Date.now()
  for (const [title, cutoff, duration] of [
    ['Fourth', 145, 5],
    ['Second', 37, 5],
    ['Personal', 180, 1],
    ['First', 25, 5],
  ]) {
    const closes = start + cutoff * 1000
    const data = await post(admin, 'event', {
      admission: 'CLOCKORG',
      action: 'publish',
      title,
      solution: '42',
      instructions: '6 times 7?',
      closes: new Date(closes).toISOString(),
      duration,
      fast: 0.1,
      base: 100,
      bonus: 10,
      eventName: title + ' Cup',
      eventDay: 1,
    })
    const id = data.activities[0].id
    ids[title] = id
    const response = await post(page.request, 'event', { admission: 'CLOCKUSER', action: 'start', id })
    const a = response.activities.find((x) => x.id === id)
    deadlines[title] = Math.min(a.started + duration * 60000, closes)
    assert.equal(a.deadline, deadlines[title])
  }
  const button = (name) => page.getByRole('button', { name, exact: true })
  const header = page.locator('.deadlineClock summary')
  const verify = async (step, names) => {
    await header.getByText(names[0], { exact: true }).waitFor({ timeout: 75000 })
    const res = await page.request.get('/api/event')
    assert.equal(res.status(), 200)
    const { now, activities } = await res.json()
    const times = await page
      .locator('.deadlineItem')
      .evaluateAll((items) =>
        items.map((e) => [e.querySelector('b').textContent, e.querySelector('time').textContent]),
      )
    assert.deepEqual(
      times.map((t) => t[0]),
      names,
    )
    for (const [name, time] of times) {
      const due = activities.find((a) => a.title === name).deadline
      assert.equal(due, deadlines[name])
      const actual = time.split(':').reduce((n, s) => n * 60 + Number(s), 0)
      assert.ok(
        Math.abs(actual - Math.ceil((due - now) / 1000)) <= 1,
        step + ' ' + name + ' ' + time + ' server ' + (due - now),
      )
    }
    assert.equal(await header.locator('time').textContent(), times[0][1])
    console.log(step, JSON.stringify(times))
  }
  const reopen = async () => page.reload({ waitUntil: 'domcontentloaded' })
  const all = ['First', 'Second', 'Personal', 'Fourth']
  await page.goto('/#login', { waitUntil: 'domcontentloaded' })
  await verify('Initial order', all)
  await header.tap()
  await wait(2100)
  await reopen()
  await verify('Refresh', all)
  await button('Sign out').click()
  await page.locator('dialog').waitFor({ state: 'hidden' })
  assert.equal((await page.request.get('/api/event')).status(), 401)
  await wait(3000)
  await page.locator('.loginLink').click()
  await page.locator('[name=identifier]').fill('CLOCKUSER')
  await page.locator('[name=password]').fill(password)
  await button('Log in').click()
  await verify('After login', all)
  const first = page.locator('article').filter({ hasText: 'First Cup' })
  await first.locator('textarea').fill('42')
  await first.getByRole('button', { name: 'Submit answer' }).click()
  await verify('After submitting First', all.slice(1))
  await reopen()
  await verify('Refresh after submission', all.slice(1))
  await verify('After Second cutoff', all.slice(2))
  const late = await page.request.post('/api/event', {
    headers,
    form: { admission: 'CLOCKUSER', action: 'submit', id: ids.Second, answer: '42' },
  })
  assert.equal(late.status(), 409)
  assert.match((await late.json()).error, /expired/)
  await button('Close').click()
  await page.locator('.floating summary').tap()
  await verify('Floating clock', all.slice(2))
  await verify('After personal timer expires', all.slice(3))
  await page.locator('.floating a').click()
  await page.locator('.inlineClock').waitFor()
  await reopen()
  await verify('Final refresh', all.slice(3))
  console.log('All clock checks passed.')
} finally {
  await admin?.dispose()
  await browser?.close()
  server.kill()
  if (server.exitCode === null && server.signalCode === null)
    await new Promise((resolve) => server.once('exit', resolve))
  rmSync(dir, { recursive: true, force: true })
}
