import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { request } from 'playwright'
import { Client } from 'pg'
import ExcelJS from 'exceljs'
import { score } from '../lib/score.ts'

const headers = { 'X-Sleigh-The-Code': '1' }

export async function checkActivities(baseURL, path) {
  const rule = { duration: 1200000, fast: 300000, base: 100, bonus: 25 }
  assert.deepEqual(
    [0, 300000, 300001, 750000, 1200000, 1200001].map((t) => score(rule, t)),
    [125, 125, 100, 50, 1, 0],
  )
  const pg = process.env.TEST_PG ? new Client({ connectionString: process.env.TEST_PG }) : null
  const local = pg ? null : new DatabaseSync(path, { open: true })
  await pg?.connect()
  const sql = async (query, ...params) => {
    if (local) return local.prepare(query.replaceAll('sliegh.', '')).run(...params)
    let index = 0
    return pg.query(
      query.replaceAll('?', () => '$' + ++index),
      params,
    )
  }
  const clients = []
  async function account(admission, register = false) {
    const api = await request.newContext({ baseURL })
    clients.push(api)
    const password = 'sample-password'
    const form = register
      ? {
          name: 'Test organizer',
          email: 'organizer@example.org',
          admission,
          vml: 'VML01',
          className: 'Faculty',
          phone: '2025550182',
          password,
          admin: 'true',
        }
      : { identifier: admission, password }
    const result = await api.post('/api/account?action=' + (register ? 'register' : 'login'), {
      headers,
      form,
    })
    assert.equal(result.status(), 200)
    assert.equal((await result.json()).admin, false, 'Registration must not allow privilege escalation')
    return {
      exportWorkbook: () => api.get('/api/export'),
      get: async () => (await api.get('/api/event')).json(),
      post: async (values, status = 200) => {
        const r = await api.post('/api/event', { headers, form: { admission, ...values } })
        assert.equal(r.status(), status, values.action + ' failed with status ' + r.status())
        return r.json()
      },
    }
  }
  try {
    const guest = await request.newContext({ baseURL })
    clients.push(guest)
    assert.equal((await guest.get('/api/event')).status(), 401)
    assert.equal(
      (await guest.post('/api/event', { headers, form: { action: 'publish' } })).status(),
      401,
    )
    const publicInfo = async () => (await guest.get('/api/event?public=1')).json()
    const admin = await account('ORG01', true)
    await sql(
      "INSERT INTO sliegh.admins(owner) SELECT id FROM sliegh.users WHERE admission='ORG01' AND email='organizer@example.org'",
    )
    await sql(
      "INSERT INTO sliegh.event_owner(owner) SELECT id FROM sliegh.users WHERE admission='ORG01'",
    )
    assert.equal((await admin.get()).admin, true)
    const ownerId = pg
      ? (await pg.query('SELECT owner FROM sliegh.event_owner')).rows[0].owner
      : local.prepare('SELECT owner FROM event_owner').get().owner
    await admin.post(
      {
        action: 'demote',
        owner: String(ownerId),
        confirmAdmission: 'ORG01',
        adminPassword: 'sample-password',
      },
      403,
    )
    await assert.rejects(
      sql('DELETE FROM sliegh.admins WHERE owner IN (SELECT owner FROM sliegh.event_owner)'),
      /foreign key/i,
    )
    const player = await account('ADM01')
    const other = await account('ADM02')
    const setup = {
      action: 'publish',
      title: 'Speed test',
      instructions: 'Solve this mission',
      solution: 'Winter',
      duration: 20,
      fast: 5,
      base: 100,
      bonus: 25,
      target: 'ADM01',
    }
    const publish = async (overrides) => (await admin.post({ ...setup, ...overrides })).activities[0].id
    await player.post(setup, 403)
    await admin.post({ ...setup, fast: 20 }, 400)
    for (const bad of [
      { eventDay: 0 },
      { eventDay: 1.5 },
      { eventName: ' ' },
      { closes: 'bad-date' },
      { opens: '2030-01-02', closes: '2030-01-01' },
    ])
      await admin.post({ ...setup, ...bad }, 400)
    const id = await publish({})
    const start = { action: 'start', id }
    const submit = { action: 'submit', id, answer: ' WINTER ', points: 999999 }
    assert.deepEqual((await publicInfo()).activities, [])
    assert.equal((await other.get()).activities.length, 0)
    await other.post(start, 404)
    await player.post(submit, 409)
    assert.equal((await player.get()).activities[0].instructions, null)
    const started = (await player.post(start)).activities[0]
    assert.equal(started.solution, undefined)
    assert.equal(started.instructions, setup.instructions)
    assert.equal(started.deadline - started.started, rule.duration)
    assert.equal((await player.post(start)).activities[0].started, started.started)
    assert.equal((await player.post(submit)).activities[0].points, 125)
    await player.post(submit, 409)
    const future = await publish({ opens: new Date(Date.now() + 3600000).toISOString() })
    await player.post({ ...start, id: future }, 409)
    const release = { action: 'release', id: future }
    await player.post(release, 403)
    await admin.post(release)
    await admin.post(release, 409)
    assert((await player.get()).activities.find(a => a.id === future).opens <= Date.now())

    // Move only the test attempt timestamps, avoiding real-time waits.
    const timed = async (elapsed, late) => {
      const activity = await publish({})
      await player.post({ ...start, id: activity })
      const began = Date.now() - elapsed
      await sql(
        'UPDATE sliegh.runs SET started=?,deadline=? WHERE activity=?',
        began,
        began + rule.duration,
        activity,
      )
      await player.post({ ...submit, id: activity, started: Date.now() }, late ? 409 : 200)
      return (await player.get()).activities.find((a) => a.id === activity)
    }
    const slow = await timed(750000, false)
    assert.equal(slow.points, score(rule, slow.submitted - slow.started))
    assert.ok(slow.points > 0 && slow.points < 100)
    const expired = await timed(1201000, true)
    assert.equal(expired.points, 0)
    assert.equal(expired.verdict, 'expired')
    const manual = await publish({ solution: '', target: '', title: 'Review test' })
    assert.equal((await publicInfo()).activities[0].id, manual)
    await other.post({ ...start, id: manual })
    await other.post({ ...submit, id: manual, attachment: 1 }, 400)
    await other.post({ ...submit, id: manual })
    const attempt = (await admin.get()).runs.find((r) => r.activity === manual)
    assert.equal(attempt.verdict, 'pending')
    const review = { action: 'review', decision: 'approved', id: manual, owner: attempt.owner }
    const earned = async () =>
      (await publicInfo()).scores.filter((s) => s.activity === manual).map((s) => s.points)
    assert.deepEqual(await earned(), [])
    await player.post(review, 403)
    await admin.post(review)
    await admin.post(review, 409)
    assert.deepEqual(await earned(), [125])
    const change = { action: 'class', owner: attempt.owner, className: 'CS A' }
    await other.post(change, 403)
    await admin.post(change)
    await admin.post(change, 409)
    const updated = await admin.post({ ...change, className: 'CS B' })
    assert.deepEqual(
      updated.history
        .filter((h) => h.owner === attempt.owner)
        .slice(0, 2)
        .map((h) => h.class_name),
      ['CS B', 'CS A'],
    )
    assert.equal((await player.get()).history, undefined)
    assert.equal((await guest.get('/api/export')).status(), 401)
    assert.equal((await player.exportWorkbook()).status(), 403)
    const file = await admin.exportWorkbook()
    assert.equal(file.status(), 200)
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(await file.body())
    for (const [name, expected] of [
      ['Participants', 'ADM02'],
      ['Attempts', 'Review test'],
      ['Class history', 'CS A'],
      ['Uploads', 'notes.txt'],
      ['Activities', 'Review test'],
    ]) {
      const sheet = workbook.getWorksheet(name)
      assert.ok(sheet, 'Missing sheet ' + name)
      assert.ok(
        JSON.stringify(sheet.getSheetValues()).includes(expected),
        'Missing ' + expected + ' from ' + name,
      )
    }
    console.log('Class history, export permissions and five workbook sheets passed.')
    const tie = await publish({
      title: 'Exact tie',
      target: '',
      eventName: 'Winter Fest',
      eventDay: 2,
      closes: new Date(Date.now() + 90000).toISOString(),
    })
    for (const p of [player, other]) {
      const a = (await p.post({ ...start, id: tie })).activities.find((a) => a.id === tie)
      assert.equal(a.deadline, a.closes)
      assert.equal(a.event_day, 2)
      await p.post({ ...submit, id: tie })
    }
    // Force an exact millisecond tie in the disposable database only.
    await sql('UPDATE sliegh.runs SET submitted=started+1 WHERE activity=?', tie)
    const after = new ExcelJS.Workbook()
    await after.xlsx.load(await (await admin.exportWorkbook()).body())
    const tied = after
      .getWorksheet('Attempts')
      .getSheetValues()
      .filter((r) => r?.[3] === tie)
    assert.deepEqual(
      tied.map((r) => r[15]),
      [1, 1],
    )
    console.log('Identical elapsed times share activity rank 1 in Excel. Event day and cutoff passed.')
    await publish({
      target: 'ADM02',
      title: 'Later deadline',
      eventName: 'Daylight',
      eventDay: 3,
      closes: new Date(Date.now() + 7200000).toISOString(),
    })
    await publish({ target: 'ADM02', title: 'Start anytime' })
    const urgent = await publish({
      target: 'ADM02',
      title: 'First deadline',
      eventName: 'Starlight',
      eventDay: 2,
      closes: new Date(Date.now() + 3600000).toISOString(),
    })
    await other.post({ ...start, id: urgent })
    console.log('Activity permissions, timing, scoring, duplicate protection and review passed.')
    return ownerId
  } finally {
    await Promise.all(clients.map((client) => client.dispose()))
    local?.close()
    await pg?.end()
  }
}
