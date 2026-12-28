import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { Pool, types } from 'pg'

let local: DatabaseSync | undefined
let pool: Pool | undefined
function sqlite() {
  if (process.env.VERCEL) throw new Error('Configure SUPABASE_DB_URL before accepting registrations.')
  if (local) return local
  const file = resolve(
    /* turbopackIgnore: true */ process.env.DATABASE_PATH || '.data/sliegh-the-code.sqlite',
  )
  mkdirSync(dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(
 id INTEGER PRIMARY KEY, name TEXT NOT NULL, admission TEXT UNIQUE NOT NULL,
 vml TEXT, email TEXT UNIQUE NOT NULL, phone TEXT NOT NULL, password TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS password_resets(
 owner INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,token TEXT UNIQUE NOT NULL,expires BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(
 token TEXT PRIMARY KEY, owner INTEGER REFERENCES users(id), expires BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS files(
 id INTEGER PRIMARY KEY, owner INTEGER NOT NULL REFERENCES users(id), name TEXT NOT NULL,
 created BIGINT NOT NULL, status TEXT NOT NULL, driveId TEXT UNIQUE);
CREATE INDEX IF NOT EXISTS history ON files(owner,id);
CREATE TABLE IF NOT EXISTS attempts(identifier TEXT PRIMARY KEY, count INTEGER, untilTime BIGINT);
CREATE TABLE IF NOT EXISTS admins(owner INTEGER PRIMARY KEY REFERENCES users(id));
CREATE TABLE IF NOT EXISTS event_owner(
 singleton INTEGER PRIMARY KEY DEFAULT 1 CHECK(singleton=1),
 owner INTEGER NOT NULL UNIQUE REFERENCES admins(owner) ON DELETE RESTRICT);
CREATE TABLE IF NOT EXISTS class_history(
 id INTEGER PRIMARY KEY,owner INTEGER NOT NULL REFERENCES users(id),
 class_name TEXT NOT NULL,changed BIGINT NOT NULL,changed_by INTEGER NOT NULL REFERENCES users(id));
CREATE INDEX IF NOT EXISTS class_owner ON class_history(owner,id DESC);
CREATE TABLE IF NOT EXISTS activities(
 id INTEGER PRIMARY KEY, title TEXT NOT NULL, instructions TEXT NOT NULL, solution TEXT,
 target INTEGER REFERENCES users(id), creator INTEGER NOT NULL REFERENCES users(id),
 duration INTEGER NOT NULL CHECK(duration>0), fast INTEGER NOT NULL CHECK(fast>0 AND fast<duration),
 base INTEGER NOT NULL CHECK(base>0), bonus INTEGER NOT NULL CHECK(bonus>=0),
 opens BIGINT NOT NULL, closes BIGINT, created BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS runs(
 activity INTEGER NOT NULL REFERENCES activities(id), owner INTEGER NOT NULL REFERENCES users(id),
 started BIGINT NOT NULL, deadline BIGINT NOT NULL, submitted BIGINT, answer TEXT,
 attachment INTEGER REFERENCES files(id), verdict TEXT NOT NULL DEFAULT 'running'
 CHECK(verdict IN ('running','pending','approved','rejected','expired')),
 points INTEGER NOT NULL DEFAULT 0 CHECK(points>=0), reviewer INTEGER REFERENCES users(id),
 PRIMARY KEY(activity,owner));
CREATE INDEX IF NOT EXISTS participant_runs ON runs(owner,activity);`)
  const columns = db
    .prepare('PRAGMA table_info(activities)')
    .all()
    .map((c) => c.name)
  if (!columns.includes('event_name'))
    db.exec("ALTER TABLE activities ADD COLUMN event_name TEXT NOT NULL DEFAULT 'Sleigh The Code'")
  if (!columns.includes('event_day'))
    db.exec('ALTER TABLE activities ADD COLUMN event_day INTEGER CHECK(event_day BETWEEN 1 AND 366)')
  local = db
  return db
}
function postgres() {
  if (pool) return pool
  const url = new URL(process.env.SUPABASE_DB_URL!)
  // Stateless queries can share database connections across Vercel instances.
  if (process.env.VERCEL && url.hostname.endsWith('.pooler.supabase.com') && url.port === '5432')
    url.port = '6543'
  const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
  if (!loopback)
    for (const key of ['ssl', 'sslmode', 'sslcert', 'sslkey', 'sslrootcert'])
      url.searchParams.delete(key)
  // int8 columns contain millisecond timestamps and aggregate scores.
  types.setTypeParser(20, Number)
  pool = new Pool({
    connectionString: url.toString(),
    max: loopback ? 8 : 3,
    idleTimeoutMillis: loopback ? 10000 : 3000,
    connectionTimeoutMillis: 8000,
    ssl: loopback
      ? false
      : { rejectUnauthorized: true, ca: process.env.SUPABASE_CA?.replaceAll('\\n', '\n') },
  })
  pool.on('error', (err) => console.error('Idle PostgreSQL connection closed', err.name))
  return pool
}
export type Param = number | string | null
export async function rows<T = Record<string, unknown>>(sql: string, ...params: Param[]): Promise<T[]> {
  if (process.env.SUPABASE_DB_URL) {
    let index = 0
    const result = await postgres().query(
      sql.replaceAll('?', () => '$' + ++index),
      params,
    )
    return result.rows as T[]
  }
  return sqlite()
    .prepare(sql.replaceAll('sliegh.', ''))
    .all(...params) as T[]
}
export async function one<T = Record<string, unknown>>(sql: string, ...params: Param[]) {
  return (await rows<T>(sql, ...params))[0] as T | undefined
}
export async function consumeReset(token: string, hash: string) {
  if (process.env.SUPABASE_DB_URL)
    return (await one<{ ok: boolean }>('SELECT sliegh.consume_reset(?,?) AS ok', token, hash))?.ok
  const db = sqlite()
  db.exec('BEGIN IMMEDIATE')
  try {
    const row = db
      .prepare('DELETE FROM password_resets WHERE token=? AND expires>? RETURNING owner')
      .get(token, Date.now())
    if (row) {
      db.prepare('UPDATE users SET password=? WHERE id=?').run(hash, row.owner)
      db.prepare('DELETE FROM sessions WHERE owner=?').run(row.owner)
      db.prepare(
        'DELETE FROM attempts WHERE identifier IN (SELECT admission FROM users WHERE id=? UNION SELECT email FROM users WHERE id=?)',
      ).run(row.owner, row.owner)
    }
    db.exec('COMMIT')
    return !!row
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
}
export async function changeRole(
  action: 'promote' | 'demote',
  tokenHash: string,
  actor: number,
  owner: number,
  admission: string,
) {
  if (process.env.SUPABASE_DB_URL) {
    const result = await one<{ saved: boolean }>(
      action === 'demote'
        ? 'SELECT sliegh.demote(?,?,?,?) AS saved'
        : 'SELECT sliegh.promote(?,?,?,?) AS saved',
      tokenHash,
      actor,
      owner,
      admission,
    )
    return !!result?.saved
  }
  const db = sqlite()
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = db
      .prepare(
        action === 'demote'
          ? `DELETE FROM admins WHERE owner IN (
      SELECT u.id FROM users u JOIN sessions s ON s.owner=? JOIN event_owner e ON e.owner=s.owner
      WHERE u.id=? AND u.admission=? AND u.id<>s.owner AND s.token=? AND s.expires>?)`
          : `INSERT OR IGNORE INTO admins(owner)
      SELECT u.id FROM users u JOIN sessions s ON s.owner=? JOIN admins a ON a.owner=s.owner
      WHERE u.id=? AND u.admission=? AND u.id<>s.owner AND s.token=? AND s.expires>?`,
      )
      .run(actor, owner, admission, tokenHash, Date.now())
    if (result.changes) db.prepare('DELETE FROM sessions WHERE owner=?').run(owner)
    db.exec('COMMIT')
    return !!result.changes
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}
export async function disconnect() {
  await pool?.end()
  local?.close()
}
