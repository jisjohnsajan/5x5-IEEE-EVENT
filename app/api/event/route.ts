import { NextRequest, NextResponse } from 'next/server'
import { current, digest, matches } from '../../../lib/store'
import { one, rows, changeRole } from '../../../lib/database'
import { score, type Timing } from '../../../lib/score'

export const runtime = 'nodejs'
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  })
const fail = (error: string, status = 400) => json({ error }, status)
const session = (req: NextRequest) => current(req.cookies.get('tv_session')?.value || '')
import { opening } from '../../../lib/opening'
const publicFields = `a.id,a.title,a.duration,a.fast,a.base,a.bonus,${opening} AS opens,a.closes,a.event_name,a.event_day`
type User = NonNullable<Awaited<ReturnType<typeof session>>>
import { prefix, photos, draw, validQuiz, type Quiz } from '../../../lib/quiz'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
function template() {
  try {
    const q = JSON.parse(process.env.HUMAN_AI_TEMPLATE || '{}')
    if (validQuiz(q)) return q
  } catch {
    return undefined
  }
}
const heistPrefix = 'heist:v1:'
const heistPattern = /^[A-Z]{1,32}(\|[A-D]){4}$/
const glitchPrefix = 'glitch:v1:'
const pixelPrefix = 'pixel:v1:'
const arenaPrefix = 'arena:v1:'
const grading = `CASE WHEN a.solution LIKE 'glitch:v1:%' THEN 'Glitch Hunt' WHEN a.solution LIKE 'pixel:v1:%' THEN 'Prompt to Pixel' WHEN a.solution LIKE 'heist:v1:%' THEN 'The Digital Heist' WHEN a.solution LIKE 'arena:v1:%' THEN 'Algorithm Arena' WHEN a.solution LIKE '${prefix}{%' THEN 'Human vs AI' WHEN a.solution IS NULL THEN 'Review' ELSE 'Automatic' END AS grading`
async function dashboard(user: User) {
  if (user.admin) {
    const [activities, runs, participants, history, admins] = await Promise.all([
      rows(`SELECT ${publicFields},u.admission AS target,a.instructions,
 ${grading}
 FROM sliegh.activities a LEFT JOIN sliegh.users u ON a.target=u.id ORDER BY a.id DESC`),
      rows(`SELECT r.activity,r.owner,r.started,r.deadline,r.submitted,r.verdict,r.points,r.answer,
 CASE WHEN a.solution LIKE '${prefix}{%' THEN a.solution END AS bank,a.title,u.name,u.admission,f.name AS filename,f.driveid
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
      quizTemplate: template(),
      glitchKey: process.env.GLITCH_KEY?.trim() || '',
      pixelKey: process.env.PIXEL_KEY?.trim() || '',
      arenaKey: process.env.ARENA_KEY?.trim() || '',
      heistKey: process.env.HEIST_KEY?.trim() || '||||',
      runs: runs.map(({ bank, ...r }) => {
        if (!bank) return r
        const { key } = draw(
          JSON.parse(String(bank).slice(prefix.length)),
          Number(r.owner),
          Number(r.activity),
          Number(r.started),
        )
        return {
          ...r,
          answer: r.answer
            ? [...String(r.answer)]
                .map(
                  (c, i) => i + 1 + '. ' + (c === 'H' ? 'Human' : 'AI') + (key[i] === c ? ' ✓' : ' ✗'),
                )
                .join(' · ')
            : null,
        }
      }),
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
 CASE WHEN r.started IS NOT NULL OR a.solution LIKE 'glitch:v1:%' OR a.solution LIKE 'pixel:v1:%' OR a.solution LIKE 'arena:v1:%' OR a.solution LIKE 'heist:v1:%' OR a.solution LIKE 'human-ai:v1:%' THEN a.instructions ELSE NULL END AS instructions,
 CASE WHEN r.verdict='running' AND r.deadline>=? AND a.solution LIKE '${prefix}{%' THEN a.solution END AS payload,
 ${grading}
 FROM sliegh.activities a LEFT JOIN sliegh.runs r ON r.activity=a.id AND r.owner=?
 WHERE a.target IS NULL OR a.target=? ORDER BY a.opens,a.id`,
    Date.now(),
    user.id,
    user.id,
  )
  const safe = activities.map(({ payload, ...a }) => {
    if (!payload) return a
    const { texts, tag } = draw(
      JSON.parse(String(payload).slice(prefix.length)),
      user.id,
      Number(a.id),
      Number(a.started),
    )
    return { ...a, texts, tag }
  })
  return json({
    admission: user.admission,
    activities: safe,
    admin: false,
    now: Date.now(),
  })
}
export async function GET(req: NextRequest) {
  if (req.nextUrl.searchParams.has('public')) {
    const activities = await rows(
      `SELECT id,title,${opening} AS opens,closes,event_name,event_day FROM sliegh.activities a WHERE target IS NULL ORDER BY opens,id`,
    )
    const scores =
      await rows(`SELECT dense_rank() OVER (ORDER BY r.owner) AS owner,u.name,CASE WHEN a.target IS NULL THEN r.activity ELSE 0 END AS activity,SUM(r.points) AS points,CAST(SUM(r.submitted-r.started) AS BIGINT) AS elapsed,COUNT(*) AS completed
 FROM sliegh.runs r JOIN sliegh.users u ON r.owner=u.id JOIN sliegh.activities a ON a.id=r.activity
 WHERE r.verdict='approved' AND r.owner NOT IN (SELECT owner FROM sliegh.admins) GROUP BY r.owner,u.name,CASE WHEN a.target IS NULL THEN r.activity ELSE 0 END ORDER BY r.owner`)
    return json({ activities, scores })
  }
  const user = await session(req)
  const params = req.nextUrl.searchParams
  if (user && params.has('photo')) {
    let n = Number(params.get('photo'))
    if (!Number.isInteger(n) || n < 1 || n > photos) return fail('Invalid photo.')
    if (!user.admin) {
      const id = Number(params.get('activity'))
      if (!Number.isSafeInteger(id) || n > 5) return fail('Invalid activity.')
      const row = await one<{ solution: string | null; started: number }>(
        `SELECT a.solution,r.started FROM sliegh.runs r JOIN sliegh.activities a ON a.id=r.activity WHERE r.owner=? AND r.activity=? AND r.verdict='running' AND r.deadline>=?`,
        user.id,
        id,
        Date.now(),
      )
      if (!row?.solution?.startsWith(prefix)) return fail('No active attempt.', 403)
      n = draw(JSON.parse(row.solution.slice(prefix.length)), user.id, id, row.started).images[n - 1]
    }
    const bytes = await readFile(path.join(process.cwd(), 'quiz-media', String(n) + '.webp'))
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        'Content-Type': 'image/webp',
        'Cache-Control': 'private, no-store',
      },
    })
  }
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
  if (action === 'release') {
    if (!user.admin) return fail('Organizer access required.', 403)
    if (!Number.isSafeInteger(id) || id < 1) return fail('Invalid activity.')
    const saved = await one(
      `INSERT INTO sliegh.attempts(identifier,count,untilTime)
    SELECT 'Release:' || a.id,0,? FROM sliegh.activities a WHERE a.id=? AND a.opens>? AND (a.closes IS NULL OR a.closes>?)
    ON CONFLICT(identifier) DO NOTHING RETURNING identifier`,
      now,
      id,
      now,
      now,
    )
    if (!saved) return fail('Activity already open or unavailable.', 409)
    return dashboard(user)
  }
  if (action === 'publish') {
    if (!user.admin) return fail('Organizer access required.', 403)
    const glitch = field('kind') === 'glitch'
    const pixel = field('kind') === 'pixel'
    const arena = glitch || pixel || field('kind') === 'arena'
    const heist = field('kind') === 'heist'
    const heistKey = Array.from({ length: 5 }, (_, i) => field('heist' + i)).join('|')
    if (heist && !heistPattern.test(heistKey)) return fail('Check all five answers.')
    const quiz = heist || arena || field('kind') === 'human-ai'
    const arenaKey = Array.from({ length: glitch ? 10 : 5 }, (_, i) => field('arena' + i))
      .map((v) => (/^[A-D]$/.test(v) ? v : '-'))
      .join('')
    if (arena && arenaKey.includes('-')) return fail('Choose a correct answer for every question.')
    const texts = form.getAll('passage').map((v) => String(v).trim())
    const data = {
      texts,
      salt: randomUUID(),
      key: Array.from({ length: texts.length + photos }, (_, i) => field('choice' + i))
        .map((c) => (c === 'H' || c === 'A' ? c : '-'))
        .join(''),
    }
    if (quiz && !heist && !arena && !validQuiz(data))
      return fail(
        'Use 5–20 distinct passages. Label each item, including at least two of each origin per section.',
      )
    if (
      !quiz &&
      [prefix, glitchPrefix, pixelPrefix, arenaPrefix, heistPrefix].some((p) =>
        field('solution').toLowerCase().startsWith(p),
      )
    )
      return fail('Reserved answer format.')
    const title = field('title'),
      instructions = field('instructions'),
      solution = heist
        ? heistPrefix + heistKey
        : arena
          ? (glitch ? glitchPrefix : pixel ? pixelPrefix : arenaPrefix) + arenaKey
          : quiz
            ? prefix + JSON.stringify(data)
            : field('solution'),
      target = field('target').toUpperCase()
    const base = glitch ? 70 : pixel ? 50 : quiz ? 100 : Number(field('base')),
      bonus = quiz ? 0 : Number(field('bonus')),
      duration = glitch ? 480000 : pixel ? 300000 : quiz ? 3600000 : Number(field('duration')) * 60000,
      fast = quiz ? 60000 : Number(field('fast')) * 60000
    const opens = field('opens') ? Date.parse(field('opens')) : now,
      closes = field('closes') ? Date.parse(field('closes')) : quiz ? opens + 5 * 86400000 : null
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
      (!quiz && solution.length > 300)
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
    `SELECT ${opening} AS opens,closes,duration,fast,base,bonus,solution FROM sliegh.activities a WHERE id=? AND (target IS NULL OR target=?)`,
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
  const quiz: Quiz | null = rule.solution?.startsWith(prefix + '{')
    ? JSON.parse(rule.solution.slice(prefix.length))
    : null
  if (quiz && !/^[HA]{10}$/.test(answer)) return fail('Answer all ten questions.')
  const glitch = rule.solution?.startsWith(glitchPrefix)
  const pixel = rule.solution?.startsWith(pixelPrefix)
  const arena = glitch || pixel || rule.solution?.startsWith(arenaPrefix)
  if (arena && !(glitch ? /^[A-D]{10}$/ : /^[A-D]{5}$/).test(answer))
    return fail('Answer every question.')
  const heist = rule.solution?.startsWith(heistPrefix)
  if (heist && !heistPattern.test(answer))
    return fail('Enter a capitalized word and select four answers.')
  const verdict =
    heist || arena || quiz
      ? 'approved'
      : rule.solution === null
        ? 'pending'
        : rule.solution.toLowerCase() === answer.toLowerCase()
          ? 'approved'
          : 'rejected'
  const expected = arena
    ? rule.solution!.slice(
        glitch ? glitchPrefix.length : pixel ? pixelPrefix.length : arenaPrefix.length,
      )
    : quiz
      ? draw(quiz, user.id, id, run.started).key
      : ''
  const key = heist ? rule.solution!.slice(heistPrefix.length).split('|') : []
  const points = heist
    ? answer.split('|').filter((v, i) => v === key[i]).length * 20
    : arena || quiz
      ? [...answer].filter((v, i) => expected[i] === v).length * (glitch ? 7 : arena && !pixel ? 20 : 10)
      : verdict === 'rejected'
        ? 0
        : score(rule, now - run.started)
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
