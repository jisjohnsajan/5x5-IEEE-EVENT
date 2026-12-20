import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'
import ExcelJS from 'exceljs'
import { Client } from 'pg'
const database = process.env.TEST_PG
assert.match(database ?? '', /^postgresql:\/\/postgres:[a-f0-9]+@127\.0\.0\.1:55487\/postgres$/)
const db = new Client({ connectionString: database })
await db.connect()
assert.equal((await db.query('SELECT count(*) FROM sliegh.users')).rows[0].count, '0')
const root = 'http://127.0.0.1:3196'
const server = spawn(
  process.execPath,
  ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '3196'],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      SUPABASE_DB_URL: database,
      SECURE_COOKIES: 'false',
      GOOGLE_REFRESH_TOKEN: '',
    },
  },
)
let browser
const samples = {},
  summary = {}
const create = (i) => ({
  i,
  admission: 'LOAD' + String(i).padStart(3, '0'),
  name: 'Student ' + String(i).padStart(3, '0'),
})
const people = Array.from({ length: 100 }, (_, i) => create(i + 1)),
  admin = create(0)
async function call(u, op, fields = {}, bucket = op) {
  const start = performance.now()
  const register = op === 'register'
  const body = new URLSearchParams({
    admission: u.admission,
    ...(register
      ? {
          name: u.name,
          email: u.admission + '@example.invalid',
          password: 'load-test-pass',
          phone: '2025550199',
          vml: 'VML' + u.admission,
          className: 'CS A',
        }
      : { action: op, ...fields }),
  })
  const response = await fetch(root + '/api/' + (register ? 'account?action=register' : 'event'), {
    method: 'POST',
    headers: { 'X-Sleigh-The-Code': '1', cookie: u.cookie || '' },
    body,
  })
  const data = await response.json()
  assert.equal(response.status, 200, op + ' ' + u.admission + ' ' + data?.error)
  if (register) u.cookie = response.headers.get('set-cookie').split(';')[0]
  if (u.i) (samples[bucket] ??= []).push(Math.round(performance.now() - start))
  return data
}
function metrics(bucket) {
  const a = samples[bucket].slice().sort((a, b) => a - b)
  const stat = {
    n: a.length,
    p50: a[Math.ceil(a.length * 0.5) - 1],
    p95: a[Math.ceil(a.length * 0.95) - 1],
    max: a.at(-1),
  }
  console.log(bucket, stat)
  summary[bucket] = stat
}
function ranks(rows) {
  const sorted = rows.slice().sort((a, b) => b.points - a.points || a.ms - b.ms || a.owner - b.owner)
  for (const r of sorted) r.rank = 1 + sorted.findIndex((x) => r.points === x.points && r.ms === x.ms)
  return sorted
}
try {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw Error('server exited')
    if (await fetch(root).catch(() => null)) break
    await delay(200)
  }
  await call(admin, 'register')
  await db.query("INSERT INTO sliegh.admins SELECT id FROM sliegh.users WHERE admission='LOAD000'")
  await Promise.all(people.map((p) => call(p, 'register')))
  metrics('register')
  const expected = new Map()
  const ids = []
  const correct = (p, day) => day < 4 || p.i % (day - 2) === 0
  for (let day = 1; day <= 5; day++) {
    const result = await call(admin, 'publish', {
      title: 'Activity ' + day,
      instructions: 'Submit snow',
      solution: 'snow',
      eventDay: day,
      duration: 10 + day,
      fast: 5,
      base: 100,
      bonus: 25,
    })
    ids.push(result.activities[0].id)
  }
  for (let round = 0; round < 5; round++) {
    const assignment = (p) => (p.i - 1 + round) % 5
    await Promise.all(
      people.map(async (p) => {
        const day = assignment(p) + 1,
          id = ids[day - 1]
        const activity = (await call(p, 'start', { id }, 'start' + (round + 1))).activities.find(
          (a) => a.id === id,
        )
        assert.equal(activity.deadline - activity.started, (10 + day) * 60000)
        expected.set(p.admission + '-' + id, { ...activity, points: correct(p, day) ? 125 : 0 })
      }),
    )
    metrics('start' + (round + 1))
    await Promise.all(
      people.map(async (p) => {
        const start = performance.now()
        const info = await (await fetch(root + '/api/event', { headers: { cookie: p.cookie } })).json()
        const active = info.activities.filter((a) => a.verdict === 'running')
        assert.equal(active.length, 1)
        assert.equal(active[0].id, ids[assignment(p)])
        assert.equal(active[0].deadline, expected.get(p.admission + '-' + active[0].id).deadline)
        assert.ok(active[0].deadline > info.now)
        ;(samples.timer ??= []).push(Math.round(performance.now() - start))
      }),
    )
    await Promise.all(
      people.map(async (p) => {
        const day = assignment(p) + 1,
          id = ids[day - 1]
        const a = (
          await call(
            p,
            'submit',
            { id, answer: correct(p, day) ? 'snow' : 'wrong' },
            'submit' + (round + 1),
          )
        ).activities.find((a) => a.id === id)
        const stored = expected.get(p.admission + '-' + id)
        assert.equal(a.deadline, stored.deadline)
        assert.ok(a.submitted >= stored.started && a.submitted <= stored.deadline)
        assert.equal(a.points, stored.points)
        stored.ms = a.submitted - a.started
      }),
    )
    metrics('submit' + (round + 1))
  }
  metrics('timer')
  const snapshot = await (await fetch(root + '/api/event', { headers: { cookie: admin.cookie } })).json()
  assert.equal(snapshot.participants.length, 100)
  assert.equal(snapshot.runs.length, 500)
  for (const r of snapshot.runs) {
    const item = expected.get(r.admission + '-' + r.activity)
    assert.equal(r.points, item.points)
    assert.equal(r.deadline, item.deadline)
    assert.equal(r.submitted - r.started, item.ms)
  }
  const lookup = new Map(snapshot.participants.map((p) => [p.admission, p.id]))
  const totals = people.map((p) => ({
    ...p,
    owner: lookup.get(p.admission),
    points: 0,
    ms: 0,
    completed: 0,
  }))
  for (const activity of snapshot.activities) {
    const results = []
    for (const p of totals) {
      const item = expected.get(p.admission + '-' + activity.id)
      if (item.points) {
        results.push({ owner: p.owner, points: item.points, ms: item.ms, item })
        p.points += item.points
        p.ms += item.ms
        p.completed++
      }
    }
    for (const r of ranks(results)) r.item.rank = r.rank
  }
  const ranked = ranks(totals)
  const pub = await (await fetch(root + '/api/event?public=1')).json()
  assert.equal(pub.scores.length, 383)
  for (const s of pub.scores) {
    const p = people.find((p) => p.name === s.name)
    const item = expected.get(p.admission + '-' + s.activity)
    assert.equal(Number(s.points), item.points)
    assert.equal(Number(s.elapsed), item.ms)
  }
  console.log('500 attempts and 383 approved scores checked')
  const stamp = performance.now()
  const file = await fetch(root + '/api/export', { headers: { cookie: admin.cookie } })
  assert.equal(file.status, 200)
  const bytes = Buffer.from(await file.arrayBuffer())
  summary.exportMs = Math.round(performance.now() - stamp)
  writeFileSync('work/load-report.xlsx', bytes)
  const book = new ExcelJS.Workbook()
  await book.xlsx.load(bytes)
  const roster = book.getWorksheet('Participants'),
    attempts = book.getWorksheet('Attempts')
  assert.equal(roster.rowCount, 101)
  assert.equal(attempts.rowCount, 501)
  assert.equal(book.getWorksheet('Activities').rowCount, 6)
  for (const p of ranked) {
    const row = roster.getRow(2 + ranked.indexOf(p)).values
    assert.equal(row[1], p.admission)
    assert.equal(row[7], p.rank)
    assert.equal(row[8], p.points)
    assert.equal(row[9], p.completed)
  }
  for (let i = 2; i <= 501; i++) {
    const row = attempts.getRow(i).values,
      item = expected.get(row[1] + '-' + row[3])
    assert.equal(row[6], item.points)
    assert.equal(row[11], item.ms / 1000)
    assert.equal(row[15] || undefined, item.rank)
  }
  console.log('Workbook verified', summary.exportMs)
  browser = await chromium.launch({
    executablePath:
      process.env.CHROMIUM_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    args: ['--disable-webgl'],
  })
  for (const u of [admin, people[0]]) {
    const context = await browser.newContext({
      reducedMotion: 'reduce',
      viewport: { width: 1440, height: 950 },
    })
    await context.addCookies([{ name: 'tv_session', value: u.cookie.split('=')[1], url: root }])
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    await page.goto(root)
    await page.waitForLoadState('networkidle')
    if (!u.i) {
      const rows = page.locator('#leaderboard tbody tr')
      await rows.nth(99).waitFor({ state: 'attached' })
      const values = await rows.evaluateAll((rr) =>
        rr.map((r) => Array.from(r.cells, (c) => c.innerText)),
      )
      for (const [i, p] of ranked.entries()) {
        const row = values[i]
        assert.equal(Number(row[0]), p.rank)
        assert.ok(row[1].includes(p.name))
        assert.equal(Number(row[2]), p.completed)
        assert.equal(Number(row[3]), p.points)
      }
      console.log('Leaderboard 100 UI rows verified')
    }
    await page.locator('.loginLink').click()
    if (!u.i) {
      await page.getByText('Participants & marks (100)').click()
      const cards = await page.locator('.rowDetails summary').allTextContents()
      assert.equal(cards.length, 100)
      for (const p of ranked)
        assert.ok(
          cards.some((t) => t.includes(p.admission + ' · ' + p.points + ' pts · Rank ' + p.rank)),
        )
      const input = page.getByLabel('Search participants')
      await input.fill('LOAD001')
      await page.getByRole('option', { name: /LOAD001/ }).click()
      await page.locator('.rowDetails[open]').getByText('Class history').waitFor()
    } else await page.getByText('375 points', { exact: false }).first().waitFor()
    await page.screenshot({ path: 'work/load-' + (u.i ? 'student' : 'admin') + '.jpg' })
    await context.close()
  }
  summary.uiPassed = true
  console.log('UI checks passed')
} finally {
  for (const kind of ['start', 'submit']) {
    samples[kind] = Object.entries(samples)
      .filter(([k]) => k.startsWith(kind))
      .flatMap(([, v]) => v)
    if (samples[kind].length) metrics(kind)
  }
  writeFileSync('work/load-results.json', JSON.stringify({ summary, samples }, null, 2))
  await browser?.close()
  await db.end()
  server.kill()
}
