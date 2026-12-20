import { NextRequest, NextResponse } from 'next/server'
import { current, digest, matches } from '../../../lib/store'
import { one, rows, changeRole } from '../../../lib/database'
import { score, type Timing } from '../../../lib/score'

export const runtime = 'nodejs'
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })
const fail = (error: string, status = 400) => json({ error }, status)
const session = (req: NextRequest) => current(req.cookies.get('tv_session')?.value || '')
const publicFields =
  'a.id,a.title,a.duration,a.fast,a.base,a.bonus,a.opens,a.closes,a.event_name,a.event_day'
type User = NonNullable<Awaited<ReturnType<typeof session>>>
async function dashboard(user: User) {
  if (user.admin) {
    const [activities, runs, participants, history, admins] = await Promise.all([
      rows(`SELECT ${publicFields},u.admission AS target,a.instructions,
 CASE WHEN a.solution IS NULL THEN 'Review' ELSE 'Automatic' END AS grading
 FROM sliegh.activities a LEFT JOIN sliegh.users u ON a.target=u.id ORDER BY a.id DESC`),
      rows(`SELECT r.activity,r.owner,r.started,r.deadline,r.submitted,r.verdict,r.points,r.answer,
 a.title,u.name,u.admission,f.name AS filename,f.driveid
 FROM sliegh.runs r JOIN sliegh.activities a ON a.id=r.activity JOIN sliegh.users u ON u.id=r.owner
 LEFT JOIN sliegh.files f ON f.id=r.attachment AND f.owner=r.owner
 WHERE r.owner NOT IN (SELECT owner FROM sliegh.admins)
 ORDER BY CASE WHEN r.verdict='pending' THEN 0 ELSE 1 END,r.started DESC`),
      rows(
        'SELECT id,name,admission,phone,email,vml FROM sliegh.users WHERE id NOT IN (SELECT owner FROM sliegh.admins) ORDER BY name',
      ),
      rows('SELECT id,owner,class_name,changed FROM sliegh.class_history ORDER BY id DESC'),
      rows(
        `SELECT u.id,u.name,u.admission,u.vml,CASE WHEN e.owner IS NULL THEN 'Admin' ELSE 'Owner' END AS role,
        CASE WHEN ?=1 THEN u.email ELSE NULL END AS email
        FROM sliegh.admins a JOIN sliegh.users u ON u.id=a.owner
        LEFT JOIN sliegh.event_owner e ON e.owner=a.owner ORDER BY u.name,u.id`,
        user.is_owner,
      ),
    ])
    return json({
      admission: user.admission,
      activities,
      runs,
      participants,
      admins,
      canRemoveAdmins: !!user.is_owner,
      history,
      now: Date.now(),
      admin: true,
    })
  }
  const activities = await rows(
    `SELECT ${publicFields},r.started,r.deadline,r.submitted,r.points,r.verdict,
 CASE WHEN r.started IS NOT NULL THEN a.instructions ELSE NULL END AS instructions,
 CASE WHEN a.solution IS NULL THEN 'Review' ELSE 'Automatic' END AS grading
 FROM sliegh.activities a LEFT JOIN sliegh.runs r ON r.activity=a.id AND r.owner=?
 WHERE a.target IS NULL OR a.target=? ORDER BY a.opens,a.id`,
    user.id,
    user.id,
  )
  return json({ admission: user.admission, activities, admin: false, now: Date.now() })
}
export async function GET(req: NextRequest) {
  if (req.nextUrl.searchParams.has('public')) {
    const activities = await rows(
      'SELECT id,title,opens,closes,event_name,event_day FROM sliegh.activities WHERE target IS NULL ORDER BY opens,id',
    )
    const scores =
      await rows(`SELECT dense_rank() OVER (ORDER BY r.owner) AS owner,u.name,CASE WHEN a.target IS NULL THEN r.activity ELSE 0 END AS activity,SUM(r.points) AS points,CAST(SUM(r.submitted-r.started) AS BIGINT) AS elapsed,COUNT(*) AS completed
 FROM sliegh.runs r JOIN sliegh.users u ON r.owner=u.id JOIN sliegh.activities a ON a.id=r.activity
 WHERE r.verdict='approved' AND r.owner NOT IN (SELECT owner FROM sliegh.admins) GROUP BY r.owner,u.name,CASE WHEN a.target IS NULL THEN r.activity ELSE 0 END ORDER BY r.owner`)
    return json({ activities, scores })
  }
  const user = await session(req)
  return user ? dashboard(user) : fail('Sign in again.', 401)
}
export async function POST(req: NextRequest) {
  if (req.headers.get('x-sleigh-the-code') !== '1' || req.headers.get('sec-fetch-site') === 'cross-site')
    return fail('Invalid request.', 403)
  const size = Number(req.headers.get('content-length'))
  if (!size || size > 50000) return fail('Invalid request size.', 413)
  const form = await req.formData().catch(() => null)
  if (!form) return fail('Invalid form.')
  const now = Date.now()
  const user = await session(req)
  if (!user) return fail('Sign in again.', 401)
  const field = (key: string) => String(form.get(key) ?? '').trim()
  const action = field('action'),
    id = Number(field('id'))
  if (field('admission') !== user.admission)
    return fail('Your session changed. Reopen the dashboard.', 409)
  if (action === 'promote' || action === 'demote') {
    if (!user.admin) return fail('Organizer access required.', 403)
    if (action === 'demote' && (!user.is_owner || Number(field('owner')) === user.id))
      return fail('Only the event owner can remove other admins.', 403)
    const owner = Number(field('owner'))
    const target = field('confirmAdmission').toUpperCase()
    const password = String(form.get('adminPassword') ?? '')
    if (
      !Number.isInteger(owner) ||
      owner < 1 ||
      owner > 2147483647 ||
      owner === user.id ||
      !target ||
      !password ||
      password.length > 256
    )
      return fail('Confirm the account and enter your organizer password.')
    const key = 'promote:' + user.id
    const attempts = await one<{ count: number }>(
      `INSERT INTO sliegh.attempts AS t VALUES(?,1,?)
      ON CONFLICT(identifier) DO UPDATE SET
      count=CASE WHEN t.untilTime<=? THEN 1 ELSE t.count+1 END,
      untilTime=CASE WHEN t.untilTime<=? THEN excluded.untilTime ELSE t.untilTime END RETURNING count`,
      key,
      now + 600000,
      now,
      now,
    )
    if (!attempts || attempts.count > 5) return fail('Too many attempts. Try again in 10 minutes.', 429)
    const record = await one<{ password: string }>(
      'SELECT password FROM sliegh.users WHERE id=?',
      user.id,
    )
    if (!record || !(await matches(password, record.password)))
      return fail('Incorrect organizer password.', 403)
    await rows('DELETE FROM sliegh.attempts WHERE identifier=?', key)
    const saved = await changeRole(
      action,
      digest(req.cookies.get('tv_session')?.value || ''),
      user.id,
      owner,
      target,
    )
    if (!saved) return fail('Check the admission number and refresh the account list.', 409)
    return dashboard(user)
  }
  if (action === 'class') {
    if (!user.admin) return fail('Organizer access required.', 403)
    const name = field('className'),
      owner = Number(field('owner'))
    if (!name || name.length > 80 || !Number.isSafeInteger(owner))
      return fail('Enter a valid class and participant.')
    const saved = await one(
      `INSERT INTO sliegh.class_history(owner,class_name,changed,changed_by)
    SELECT id,?,?,? FROM sliegh.users WHERE id=? AND id NOT IN (SELECT owner FROM sliegh.admins)
    AND COALESCE((SELECT class_name FROM sliegh.class_history WHERE owner=? ORDER BY id DESC LIMIT 1),'')<>? RETURNING id`,
      name,
      now,
      user.id,
      owner,
      owner,
      name,
    )
    if (!saved) return fail('Select a participant and a different class.', 409)
    return dashboard(user)
  }
  if (action === 'publish') {
    if (!user.admin) return fail('Organizer access required.', 403)
    const title = field('title'),
      instructions = field('instructions'),
      solution = field('solution'),
      target = field('target').toUpperCase()
    const base = Number(field('base')),
      bonus = Number(field('bonus')),
      duration = Number(field('duration')) * 60000,
      fast = Number(field('fast')) * 60000
    const opens = field('opens') ? Date.parse(field('opens')) : now,
      closes = field('closes') ? Date.parse(field('closes')) : null
    const eventName = form.has('eventName') ? field('eventName') : 'Sleigh The Code'
    const eventDay = form.has('eventDay') ? Number(field('eventDay')) : null
    if (
      !eventName ||
      eventName.length > 80 ||
      /[\r\n]/.test(eventName) ||
      (eventDay !== null && (!Number.isInteger(eventDay) || eventDay < 1 || eventDay > 366))
    )
      return fail('Enter an event name and a whole day number from 1 to 366.')
    if (
      !title ||
      title.length > 90 ||
      !instructions ||
      instructions.length > 5000 ||
      solution.length > 300
    )
      return fail('Check the title, instructions and answer length.')
    if (
      ![base, bonus, duration, fast, opens].every(Number.isSafeInteger) ||
      base < 1 ||
      base > 10000 ||
      bonus < 0 ||
      bonus > 10000 ||
      duration < 60000 ||
      duration > 86400000 ||
      fast < 1000 ||
      fast >= duration
    )
      return fail(
        'Use 1–1440 minutes and a shorter bonus window. Points must be whole numbers up to 10,000.',
      )
    if (closes !== null && (!Number.isFinite(closes) || closes <= Math.max(opens, now)))
      return fail('Closing time must be after opening and in the future.')
    const participant = target
      ? await one<{ id: number }>(
          'SELECT id FROM sliegh.users WHERE admission=? AND id NOT IN (SELECT owner FROM sliegh.admins)',
          target,
        )
      : null
    if (target && !participant) return fail('Choose a registered participant.')
    await rows(
      'INSERT INTO sliegh.activities(title,instructions,solution,target,creator,duration,fast,base,bonus,opens,closes,created,event_name,event_day) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      title,
      instructions,
      solution || null,
      participant?.id ?? null,
      user.id,
      duration,
      fast,
      base,
      bonus,
      opens,
      closes,
      now,
      eventName,
      eventDay,
    )
    return dashboard(user)
  }
  if (!Number.isSafeInteger(id) || id < 1) return fail('Invalid activity.')
  if (action === 'review') {
    if (!user.admin) return fail('Organizer access required.', 403)
    const owner = Number(field('owner')),
      decision = field('decision')
    if (!Number.isSafeInteger(owner) || !['approved', 'rejected'].includes(decision))
      return fail('Invalid decision.')
    const updated = await one(
      `UPDATE sliegh.runs SET verdict=?,reviewer=?,points=CASE WHEN ?='approved' THEN points ELSE 0 END
 WHERE activity=? AND owner=? AND verdict='pending' AND submitted<=deadline RETURNING activity`,
      decision,
      user.id,
      decision,
      id,
      owner,
    )
    if (!updated) return fail('This submission has already been reviewed or is unavailable.', 409)
    return dashboard(user)
  }
  if (user.admin) return fail('Use a participant account to compete.', 403)
  const rule = await one<Timing & { opens: number; closes: number | null; solution: string | null }>(
    'SELECT opens,closes,duration,fast,base,bonus,solution FROM sliegh.activities WHERE id=? AND (target IS NULL OR target=?)',
    id,
    user.id,
  )
  if (!rule) return fail('Activity not assigned.', 404)
  if (action === 'start') {
    const start = Date.now()
    if (start < rule.opens || (rule.closes !== null && start >= rule.closes))
      return fail('This activity is not open.', 409)
    await rows(
      'INSERT INTO sliegh.runs(activity,owner,started,deadline) VALUES(?,?,?,?) ON CONFLICT DO NOTHING',
      id,
      user.id,
      start,
      Math.min(start + rule.duration, rule.closes ?? Infinity),
    )
    return dashboard(user)
  }
  if (action !== 'submit') return fail('Unknown action.')
  const run = await one<{ started: number; deadline: number; verdict: string }>(
    'SELECT started,deadline,verdict FROM sliegh.runs WHERE owner=? AND activity=?',
    user.id,
    id,
  )
  if (!run || now < run.started || run.verdict !== 'running')
    return fail('Start the activity first. Only one submission is allowed.', 409)
  if (now > run.deadline) {
    await rows(
      "UPDATE sliegh.runs SET verdict='expired' WHERE activity=? AND owner=? AND verdict='running'",
      id,
      user.id,
    )
    return fail('Time expired. No points awarded.', 409)
  }
  const answer = field('answer'),
    attachment = Number(field('attachment'))
  if (!answer || answer.length > 5000) return fail('Submit a response of up to 5,000 characters.')
  if (
    field('attachment') &&
    (!Number.isSafeInteger(attachment) ||
      !attachment ||
      rule.solution ||
      !(await one(
        "SELECT id FROM sliegh.files WHERE id=? AND owner=? AND status='Uploaded' AND created>=? AND created<=?",
        attachment,
        user.id,
        run.started,
        now,
      )))
  )
    return fail('Choose your own successful upload from this attempt.')
  const verdict =
    rule.solution === null
      ? 'pending'
      : rule.solution.toLowerCase() === answer.toLowerCase()
        ? 'approved'
        : 'rejected'
  const points = verdict === 'rejected' ? 0 : score(rule, now - run.started)
  const saved = await one(
    `UPDATE sliegh.runs SET submitted=?,answer=?,attachment=?,verdict=?,points=?
 WHERE activity=? AND owner=? AND verdict='running' AND deadline>=? RETURNING activity`,
    now,
    answer,
    attachment || null,
    verdict,
    points,
    id,
    user.id,
    now,
  )
  if (!saved) return fail('Submission already recorded.', 409)
  return dashboard(user)
}
