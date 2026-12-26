import { one, rows } from '../../../lib/database'
import { maxFileBytes, uploadMB } from '../../../lib/uploads'
import { NextRequest, NextResponse } from 'next/server'
import { randomBytes } from 'node:crypto'
import { current, digest, matches, participantInvite, passwordHash, profile, type Account } from '../../../lib/store'
import { credentials, upload } from '../../../lib/drive'

export const runtime = 'nodejs'
const cookie = 'tv_session'
const lifetime = 7 * 86400
const reply = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })
const error = (message: string, status = 400) => reply({ error: message }, status)
const token = (req: NextRequest) => req.cookies.get(cookie)?.value || ''
export async function GET(req: NextRequest) {
  const user = await current(token(req))
  return reply(user ? await profile(user) : null)
}
export async function POST(req: NextRequest) {
  if (req.headers.get('x-sleigh-the-code') !== '1' || req.headers.get('sec-fetch-site') === 'cross-site')
    return error('Invalid request.', 403)
  const action = req.nextUrl.searchParams.get('action')

  if (action === 'logout') {
    await rows('DELETE FROM sliegh.sessions WHERE token=?', digest(token(req)))
    const response = reply(null)
    response.cookies.delete(cookie)
    return response
  }
  const owner = await current(token(req))
  if (action === 'upload' && !owner) return error('Please log in again.', 401)
  const size = Number(req.headers.get('content-length'))
  if (
    !Number.isSafeInteger(size) ||
    size <= 0 ||
    size > (action === 'upload' ? maxFileBytes + 16384 : 16384)
  )
    return error(`Invalid request size. Files must be at most ${uploadMB} MB.`, 413)
  let form: FormData
  try {
    form = await req.formData()
  } catch {
    return error('Invalid form.')
  }
  if (action === 'upload' && owner) {
    if (form.get('admission') !== owner.admission)
      return error('Account changed. Refresh the page.', 409)
    const file = form.get('file')
    if (
      !(file instanceof File) ||
      !file.size ||
      file.size > maxFileBytes ||
      !file.name ||
      file.name.length > 200
    )
      return error(`Choose a nonempty file up to ${uploadMB} MB with a shorter name.`)
    const config = credentials()
    if (!config) return error('Google Drive is not connected. Ask the organizer to complete setup.', 503)
    // Mixed case keeps this separate from normalized login identifiers.
    const now = Date.now()
    const quota = await one<{ count: number }>(
      `INSERT INTO sliegh.attempts(identifier,count,untilTime) VALUES(?,1,?)
       ON CONFLICT(identifier) DO UPDATE SET
       count=CASE WHEN attempts.untilTime<=? THEN 1 ELSE attempts.count+1 END,
       untilTime=CASE WHEN attempts.untilTime<=? THEN excluded.untilTime ELSE attempts.untilTime END
       RETURNING count`,
      'Upload:' + owner.id,
      now + 600000,
      now,
      now,
    )
    if (!quota || quota.count > 20) return error('Upload limit reached. Try again in 10 minutes.', 429)
    const name = file.name.replace(/[\\/\x00-\x1f]/g, '_')
    const inserted = await one<{ id: number }>(
      "INSERT INTO sliegh.files(owner,name,created,status) VALUES(?,?,?,'Uploading') RETURNING id",
      owner.id,
      name,
      Date.now(),
    )
    const id = inserted!.id
    try {
      const driveId = await upload(
        file,
        owner.admission.replaceAll('/', '-') + '_' + id + '_' + name,
        config,
      )
      await rows("UPDATE sliegh.files SET status='Uploaded',driveId=? WHERE id=?", driveId, id)
    } catch {
      await rows("UPDATE sliegh.files SET status='Failed' WHERE id=?", id)
      return reply(
        {
          ...(await profile(owner)),
          error: 'Drive did not confirm the upload. Please contact the organizer.',
        },
        502,
      )
    }
    return reply(await profile(owner))
  }
  const field = (key: string) => String(form.get(key) ?? '').trim()
  const password = String(form.get('password') ?? '')
  if (!password.trim() || password.length > 256) return error('Enter a valid password.')
  let user: Account
  if (action === 'register') {
    const name = field('name'),
      email = field('email').toLowerCase(),
      admission = field('admission').toUpperCase(),
      phone = field('phone'),
      vml = field('vml')
    if (
      !name ||
      name.length > 100 ||
      email.length > 254 ||
      !/^\S+@[^@\s]+\.[^@\s]+$/.test(email) ||
      email.split('@').length !== 2
    )
      return error('Check your name and email.')
    if (vml.length > 50) return error('VML number must be 50 characters or fewer.')
    if (!/^[A-Z0-9][A-Z0-9._/-]{0,39}$/.test(admission))
      return error('Use letters, numbers, dots, slashes, underscores or hyphens for admission number.')
    if (!/^\+?[0-9 ()-]{7,24}$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g, '')))
      return error('Enter a phone number with 7 to 15 digits.')
    if (password.length < 8) return error('Use at least 8 characters for your password.')
    const className = field('className')
    if (!className || className.length > 80)
      return error('Enter your class or section (up to 80 characters).')
    const hash = await passwordHash(password)
    const saved = await one<{ id: number }>(
      'INSERT INTO sliegh.users(name,admission,vml,email,phone,password) VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING id',
      name,
      admission,
      vml || null,
      email,
      phone,
      hash,
    )
    if (!saved) return error('Email or admission number already registered.', 409)
    await rows(
      'INSERT INTO sliegh.class_history(owner,class_name,changed,changed_by) VALUES(?,?,?,?)',
      saved.id,
      className,
      Date.now(),
      saved.id,
    )
    user = { id: saved.id, name, admission }
  } else if (action === 'login') {
    const input = field('identifier')
    if (!input || input.length > 254) return error('Enter your email or admission number.')
    const email = input.includes('@')
    const key = email ? input.toLowerCase() : input.toUpperCase()
    await rows('DELETE FROM sliegh.attempts WHERE count>0 AND untilTime<=?', Date.now())
    const attempt = await one(
      'INSERT INTO sliegh.attempts VALUES(?,1,?) ON CONFLICT(identifier) DO UPDATE SET count=attempts.count+1 RETURNING count',
      key,
      Date.now() + 600000,
    )
    if (Number(attempt?.count) > 10) return error('Too many attempts. Try again in 10 minutes.', 429)
    const record = (await one(
      'SELECT id,name,admission,password FROM sliegh.users WHERE ' +
        (email ? 'email' : 'admission') +
        '=?',
      key,
    )) as (Account & { password: string }) | undefined
    if (!(await matches(password, record?.password)) || !record)
      return error('Incorrect email, admission number or password.', 401)
    await rows('DELETE FROM sliegh.attempts WHERE identifier=?', key)
    user = record
  } else return error('Unknown action.')
  const session = randomBytes(32).toString('hex')
  await rows('DELETE FROM sliegh.sessions WHERE expires<=? OR token=?', Date.now(), digest(token(req)))
  await rows(
    'INSERT INTO sliegh.sessions VALUES(?,?,?)',
    digest(session),
    user.id,
    Date.now() + lifetime * 1000,
  )
  const response = reply(
    action === 'register'
      ? { name: user.name, admission: user.admission, files: [], admin: false, whatsappGroup: participantInvite() }
      : await profile(user),
  )
  response.cookies.set(cookie, session, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.SECURE_COOKIES === 'true' || req.nextUrl.protocol === 'https:',
    path: '/',
    maxAge: lifetime,
  })
  return response
}
