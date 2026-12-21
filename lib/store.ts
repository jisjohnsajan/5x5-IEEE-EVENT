import { one, rows } from './database'
import { argon2, createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'

export const digest = (token: string) => createHash('sha256').update(token).digest('hex')
const scheme = 'argon2id-v1'
export async function passwordHash(password: string, salt = randomBytes(16).toString('hex')) {
  const key = await new Promise<Buffer>((ok, fail) =>
    argon2(
      'argon2id',
      {
        message: password,
        nonce: Buffer.from(salt, 'hex'),
        memory: 19456,
        passes: 2,
        parallelism: 1,
        tagLength: 32,
      },
      (err, k) => (err ? fail(err) : ok(k)),
    ),
  )
  return [scheme, salt, key.toString('hex')].join(':')
}
async function legacyHash(password: string, salt: string) {
  const key = await new Promise<Buffer>((ok, fail) =>
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 ** 2 }, (err, k) =>
      err ? fail(err) : ok(k),
    ),
  )
  return salt + ':' + key.toString('hex')
}
export async function matches(password: string, stored?: string) {
  const hash =
    stored && /^[a-f0-9]{32}:[a-f0-9]{128}$/.test(stored)
      ? await legacyHash(password, stored.split(':')[0])
      : await passwordHash(password, stored?.startsWith(scheme + ':') ? stored.split(':')[1] : undefined)
  return (
    !!stored && stored.length === hash.length && timingSafeEqual(Buffer.from(hash), Buffer.from(stored))
  )
}
export type Account = { id: number; name: string; admission: string }

export async function current(token: string) {
  if (!token) return
  return one<Account & { admin: number; is_owner: number }>(
    `SELECT u.id,u.name,u.admission, CASE WHEN a.owner IS NULL THEN 0 ELSE 1 END admin,
 CASE WHEN e.owner IS NULL THEN 0 ELSE 1 END is_owner
 FROM sliegh.users u JOIN sliegh.sessions s ON s.owner=u.id LEFT JOIN sliegh.admins a ON a.owner=u.id
 LEFT JOIN sliegh.event_owner e ON e.owner=a.owner
 WHERE s.token=? AND s.expires>?`,
    digest(token),
    Date.now(),
  )
}
export function participantInvite() {
  const invite = process.env.WHATSAPP_GROUP_URL?.trim()
  return invite?.startsWith('https://chat.whatsapp.com/') ? invite : undefined
}

export async function profile(user: Account) {
  const files = await rows(
    `SELECT id,name,created,CASE WHEN status='Uploading' AND created<? THEN 'Unconfirmed' ELSE status END status FROM sliegh.files WHERE owner=? ORDER BY id DESC`,
    Date.now() - 120000,
    user.id,
  )
  const admin = !!(await one('SELECT owner FROM sliegh.admins WHERE owner=?', user.id))
  const whatsappGroup = admin ? undefined : participantInvite()
  return { name: user.name, admission: user.admission, files, admin, whatsappGroup }
}
