import ExcelJS from 'exceljs'
import { DatabaseSync } from 'node:sqlite'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'

const dir = mkdtempSync(join(tmpdir(), 'sleigh-deadlines-'))
const file = join(dir, 'clock.sqlite')
const baseURL = 'http://127.0.0.1:3199'
const server = spawn(
  process.execPath,
  ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '3199'],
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
let browser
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
  const makePage = () =>
    browser.newPage({ baseURL, viewport: { width: 1000, height: 850 }, reducedMotion: 'reduce' })
  const org = await makePage()
  const players = await Promise.all(
    ['Mira', 'Arun', 'Lia'].map(async (name, i) => ({
      name,
      admission: 'P0' + (i + 1),
      title: ['Binary Lights', 'Winter Sums', 'Gift Count'][i],
      minutes: i + 1,
      base: [55, 100, 150][i],
      page: await makePage(),
    })),
  )
  const signup = async (page, name, admission) =>
    post(page.request, 'account?action=register', {
      admission,
      password,
      name,
      email: admission + '@example.invalid',
      phone: '0000000000',
      vml: 'VML' + admission,
      className: 'CSE',
    })
  await signup(org, 'Organizer', 'ORG')
  const db = new DatabaseSync(file)
  db.exec("INSERT INTO admins(owner) SELECT id FROM users WHERE admission='ORG'")
  db.close()
  for (const p of players) {
    await signup(p.page, p.name, p.admission)
    const data = await post(org.request, 'event', {
      admission: 'ORG',
      action: 'publish',
      title: p.title,
      solution: '42',
      instructions: '6 times 7?',
      duration: p.minutes,
      fast: 0.1,
      base: p.base,
      bonus: 15,
      eventName: 'Snow Games',
      eventDay: 1,
    })
    p.id = data.activities[0].id
  }
  const button = (p, name) => p.getByRole('button', { name, exact: true })
  const card = (p) => p.page.locator('article').filter({ hasText: p.title })
  const get = async (p) => (await (await p.page.request.get('/api/event')).json()).activities
  await Promise.all(
    [...players.map((p) => p.page), org].map((p) =>
      p.goto('/#login', { waitUntil: 'domcontentloaded' }),
    ),
  )
  await Promise.all(players.map((p) => button(card(p), 'Start activity').waitFor()))
  await Promise.all(
    players.map(async (p) => {
      await button(card(p), 'Start activity').click()
      await card(p).locator('textarea').fill('42')
      const runs = (await get(p)).filter((a) => a.started)
      assert.equal(runs.length, 1)
      const a = runs[0]
      assert.equal(a.id, p.id)
      p.start = a.started
      p.deadline = a.deadline
      assert.equal(p.deadline - p.start, p.minutes * 60000)
    }),
  )
  assert.ok(Math.max(...players.map((p) => p.start)) < Math.min(...players.map((p) => p.deadline)))
  async function timers(active) {
    await Promise.all(
      active.map(async (p) => {
        const title = p.page.locator('.inlineClock summary b')
        assert.equal(await title.textContent(), p.title)
        const displayed = await p.page.locator('.inlineClock summary time').textContent()
        const seconds = displayed.split(':').reduce((v, x) => 60 * v + Number(x), 0)
        const { activities, now } = await (await p.page.request.get('/api/event')).json()
        const mine = activities.find((a) => a.id === p.id)
        assert.equal(mine.started, p.start)
        assert.equal(mine.deadline, p.deadline)
        assert.equal(mine.verdict, 'running')
        assert.ok(Math.abs(seconds - Math.ceil((mine.deadline - now) / 1000)) <= 1)
        assert.ok(activities.filter((a) => a.id !== p.id).every((a) => !a.started))
        console.log(p.name, p.title, displayed)
      }),
    )
  }
  await timers(players)
  const expected = []
  for (const [i, p] of players.entries()) {
    await wait(Math.max(0, p.start + [2500, 11500, 18500][i] - Date.now()))
    await button(card(p), 'Submit answer').click()
    await card(p).getByText('approved', { exact: true }).waitFor()
    const run = (await get(p)).find((a) => a.id === p.id)
    const elapsed = run.submitted - p.start
    const duration = p.minutes * 60000
    const points =
      elapsed <= 6000 ? p.base + 15 : Math.ceil((p.base * (duration - elapsed)) / (duration - 6000))
    assert.equal(run.points, points)
    assert.equal(await p.page.locator('.inlineClock time').count(), 0)
    expected.push({ ...p, elapsed, points })
    expected.sort((a, b) => b.points - a.points || a.elapsed - b.elapsed)
    console.log(
      'Submitted',
      p.name,
      elapsed,
      points,
      'standings',
      expected.map((e) => e.name),
    )
    const scores = (await (await org.request.get('/api/event?public=1')).json()).scores
    assert.equal(scores.length, expected.length)
    for (const e of expected)
      assert.ok(scores.some((r) => r.name === e.name && r.points === e.points && r.activity === e.id))
    await timers(players.slice(i + 1))
  }
  await button(org, 'Refresh activities').click()
  await org.getByText(/Participants & marks/).click()
  await button(players[0].page, 'Close').click()
  const board = players[0].page
  await board.reload({ waitUntil: 'domcontentloaded' })
  if (await board.locator('dialog[open]').count()) await button(board, 'Close').click()
  const rows = board.locator('#leaderboard tbody tr')
  await rows.nth(2).waitFor({ state: 'attached' })
  const dl = org.waitForEvent('download')
  await button(org, 'Download Excel report').click()
  const result = await dl
  const book = new ExcelJS.Workbook()
  await book.xlsx.readFile(await result.path())
  for (const [i, e] of expected.entries()) {
    const rank = i + 1
    const line = await rows.nth(i).locator('td').allTextContents()
    assert.deepEqual([+line[0], line[1].startsWith(e.name), +line[3]], [rank, true, e.points])
    const record = org.locator('.rowDetails').filter({ hasText: e.admission })
    const label = record.locator('summary')
    assert.ok((await label.innerText()).includes(e.points + ' pts · Rank ' + rank))
    await label.click()
    const detail = await record.locator('.taskRow').filter({ hasText: e.title }).innerText()
    assert.match(detail, new RegExp(e.points + ' pts · Rank 1', 'i'))
    const person = book
      .getWorksheet('Participants')
      .getSheetValues()
      .find((r) => r?.[1] === e.admission)
    const attempt = book
      .getWorksheet('Attempts')
      .getSheetValues()
      .find((r) => r?.[1] === e.admission)
    assert.deepEqual(
      [person[7], person[8], person[9], attempt[4], attempt[6], attempt[11], attempt[15]],
      [rank, e.points, 1, e.title, e.points, e.elapsed / 1000, 1],
    )
    console.log('All views agree:', rank, e.name, e.points, e.elapsed)
  }
  if (process.env.SAVE_RESULTS) await result.saveAs('work/Concurrent-Results.xlsx')
  console.log('Concurrent activity checks passed.')
} finally {
  await browser?.close()
  server.kill()
  if (server.exitCode === null && server.signalCode === null)
    await new Promise((resolve) => server.once('exit', resolve))
  rmSync(dir, { recursive: true, force: true })
}
