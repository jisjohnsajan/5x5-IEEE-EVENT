import { opening } from '../../../lib/opening'
import ExcelJS from 'exceljs'
import type { NextRequest } from 'next/server'
import { current } from '../../../lib/store'
import { rows } from '../../../lib/database'
import { standings } from '../../../lib/score'

export const runtime = 'nodejs'
type Person = {
  id: number
  name: string
  admission: string
  phone: string
  vml: string | null
  email: string
}
type Attempt = {
  owner: number
  activity: number
  started: number
  submitted: number | null
  deadline: number
  points: number
  answer: string | null
  verdict: string
  reviewer: string | null
  filename: string | null
}
type Value = string | number | null | undefined
const stamp = (v: number | null) => (v ? new Date(v).toISOString().replace('T', ' ').slice(0, 19) : '')
export async function GET(req: NextRequest) {
  const user = await current(req.cookies.get('tv_session')?.value || '')
  if (!user?.admin)
    return Response.json(
      { error: 'Organizer access required.' },
      { status: user ? 403 : 401, headers: { 'Cache-Control': 'no-store' } },
    )
  const people = await rows<Person>(
    'SELECT id,name,admission,phone,vml,email FROM sliegh.users WHERE id NOT IN (SELECT owner FROM sliegh.admins) ORDER BY admission',
  )
  const activities = await rows<{
    id: number
    title: string
    event_name: string
    event_day: number | null
    target: string | null
    duration: number
    fast: number
    base: number
    bonus: number
    opens: number
    closes: number | null
  }>(
    `SELECT a.id,title,u.admission AS target,duration,fast,base,bonus,${opening} AS opens,closes,event_name,event_day FROM sliegh.activities a LEFT JOIN sliegh.users u ON u.id=a.target ORDER BY opens,a.id`,
  )
  const runs =
    await rows<Attempt>(`SELECT r.owner,r.activity,r.started,r.submitted,r.deadline,r.points,r.answer,r.verdict,u.name AS reviewer,f.name AS filename
 FROM sliegh.runs r LEFT JOIN sliegh.users u ON u.id=r.reviewer LEFT JOIN sliegh.files f ON f.id=r.attachment ORDER BY r.started`)
  const history = await rows<{ owner: number; class_name: string; changed: number; editor: string }>(
    `SELECT h.owner,h.class_name,h.changed,u.name AS editor FROM sliegh.class_history h JOIN sliegh.users u ON h.changed_by=u.id ORDER BY h.id DESC`,
  )
  const uploads = await rows<{
    owner: number
    name: string
    created: number
    status: string
    driveid: string
  }>('SELECT owner,name,created,status,driveid FROM sliegh.files ORDER BY id DESC')
  const book = new ExcelJS.Workbook()
  book.creator = 'IEEE · Sleigh The Code'
  function sheet(name: string, headers: string[], widths: number[], data: Value[][]) {
    const s = book.addWorksheet(name, {
      views: [{ state: 'frozen', ySplit: 1, xSplit: 2 }],
      properties: { tabColor: { argb: 'FF80172D' } },
    })
    headers.forEach((_, i) => {
      s.getColumn(i + 1).width = widths[i] || 25
    })
    const header = s.addRow(headers)
    header.height = 32
    header.eachCell((c) => {
      c.font = { bold: true, color: { argb: 'FFFFE4A1' } }
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF551127' } }
      c.alignment = { vertical: 'middle', wrapText: true }
    })
    s.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: Math.max(data.length + 1, 2), column: headers.length },
    }
    for (const record of data) {
      // ExcelJS writes user strings as literal cells, never formula objects.
      const row = s.addRow(
        record.map((value) =>
          typeof value === 'string'
            ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
            : (value ?? ''),
        ),
      )
      row.height = 26
      row.eachCell((c) => {
        c.alignment = { vertical: 'middle', wrapText: true }
        if (row.number % 2 === 0)
          c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF4E6' } }
      })
    }
  }
  const now = Date.now()
  const roster = new Map(people.map((p) => [p.id, p]))
  const enrolled = runs.filter((r) => roster.has(r.owner))
  const { overall, perActivity } = standings(enrolled)
  const label = new Map(activities.map((a) => [a.id, a.title]))
  const attempts = new Map(runs.map((r) => [r.owner + '-' + r.activity, r]))
  const classes = new Map(
    history
      .slice()
      .reverse()
      .map((h) => [h.owner, h.class_name]),
  )
  const status = (r: Attempt) => (r.verdict === 'running' && now > r.deadline ? 'expired' : r.verdict)
  const totals = people
    .map((p) => {
      const approved = runs.filter((r) => r.owner === p.id && r.verdict === 'approved')
      return {
        p,
        total: approved.reduce((n, r) => n + r.points, 0),
        elapsed: approved.reduce((n, r) => n + r.submitted! - r.started, 0),
        done: approved.length,
      }
    })
    .sort((a, b) => b.total - a.total || a.elapsed - b.elapsed || a.p.id - b.p.id)
  sheet(
    'Participants',
    [
      'Admission',
      'Full name',
      'Current class',
      'VML',
      'Email',
      'Phone',
      'Rank',
      'Total marks',
      'Approved',
      'Elapsed (s)',
      ...activities.map((a) => '#' + a.id + ' ' + a.title),
    ],
    [21, 30, 24, 18, 37, 22, 10, 15, 13, 16],
    totals.map(({ p, total, done, elapsed }) => [
      p.admission,
      p.name,
      classes.get(p.id),
      p.vml,
      p.email,
      p.phone,
      overall.get(p.id),
      total,
      done,
      elapsed / 1000,
      ...activities.map((a) => {
        if (a.target && a.target !== p.admission) return 'Not assigned'
        const r = attempts.get(p.id + '-' + a.id)
        if (!r) return a.closes && a.closes < now ? 0 : 'Not started'
        return ['pending', 'running'].includes(status(r)) ? status(r) : r.points
      }),
    ]),
  )
  sheet(
    'Attempts',
    [
      'Admission',
      'Full name',
      'Activity ID',
      'Activity',
      'Result',
      'Marks',
      'Pending marks',
      'Start UTC',
      'Deadline UTC',
      'Submitted UTC',
      'Seconds',
      'Response',
      'Attachment',
      'Reviewed by',
      'Activity rank',
    ],
    [21, 30, 14, 34, 16, 12, 16, 23, 23, 23, 14, 55, 32, 27],
    enrolled.map((r) => [
      roster.get(r.owner)?.admission,
      roster.get(r.owner)?.name,
      r.activity,
      label.get(r.activity),
      status(r),
      r.verdict === 'approved' ? r.points : 0,
      r.verdict === 'pending' ? r.points : null,
      stamp(r.started),
      stamp(r.deadline),
      stamp(r.submitted),
      r.submitted ? (r.submitted - r.started) / 1000 : null,
      r.answer,
      r.filename,
      r.reviewer,
      perActivity.get(r.activity + '-' + r.owner),
    ]),
  )
  sheet(
    'Class history',
    ['Admission', 'Full name', 'Class / section', 'Changed UTC', 'Recorded by'],
    [21, 30, 26, 23, 30],
    history
      .filter((h) => roster.has(h.owner))
      .map((h) => [
        roster.get(h.owner)?.admission,
        roster.get(h.owner)?.name,
        h.class_name,
        stamp(h.changed),
        h.editor,
      ]),
  )
  sheet(
    'Uploads',
    ['Admission', 'Full name', 'File name', 'Uploaded UTC', 'Status', 'Drive URL'],
    [21, 30, 38, 24, 17, 65],
    uploads
      .filter((f) => roster.has(f.owner))
      .map((f) => [
        roster.get(f.owner)?.admission,
        roster.get(f.owner)?.name,
        f.name,
        stamp(f.created),
        f.status === 'Uploading' && now - f.created > 120000 ? 'Unconfirmed' : f.status,
        f.driveid ? 'https://drive.google.com/open?id=' + encodeURIComponent(f.driveid) : '',
      ]),
  )
  sheet(
    'Activities',
    [
      'ID',
      'Activity',
      'Assigned to',
      'Opens UTC',
      'Closes UTC',
      'Minutes',
      'Bonus min',
      'Base',
      'Bonus',
      'Event',
      'Day',
    ],
    [12, 38, 22, 23, 23, 14, 14, 12, 12, 32, 10],
    activities.map((a) => [
      a.id,
      a.title,
      a.target || 'Everyone',
      stamp(a.opens),
      stamp(a.closes),
      a.duration / 60000,
      a.fast / 60000,
      a.base,
      a.bonus,
      a.event_name,
      a.event_day,
    ]),
  )
  return new Response(new Uint8Array(await book.xlsx.writeBuffer()), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition':
        'attachment; filename="Sleigh-The-Code-' + new Date(now).toISOString().slice(0, 10) + '.xlsx"',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
