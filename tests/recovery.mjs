import { chromium } from 'playwright'
import { DatabaseSync } from 'node:sqlite'
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const dir = mkdtempSync(join(tmpdir(), 'sleigh-test-'))
const mail = join(dir, 'mail'),
  dbfile = join(dir, 'test.sqlite'),
  mock = join(dir, 'mock.cjs')
writeFileSync(
  mock,
  `const original=global.fetch
global.fetch=async(url,init)=>{
 if(String(url)==='https://api.resend.com/emails'){
 require('fs').writeFileSync(process.env.OUTBOX,JSON.parse(init.body).text)
 return new Response('{}')
 }
 return original(url,init)
}`,
)
const server = spawn(
  process.execPath,
  ['-r', mock, 'node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '3311'],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      SUPABASE_DB_URL: '',
      DATABASE_PATH: dbfile,
      OUTBOX: mail,
      RESET_EMAIL_FROM: 'test@example.org',
      RESEND_API_KEY: 'mock',
      SECURE_COOKIES: 'false',
    },
  },
)
const baseURL = 'http://127.0.0.1:3311'
let b
try {
  b = await chromium.launch({ channel: 'msedge' })
  const p = await b.newPage({ baseURL })
  p.setDefaultTimeout(9000)
  await new Promise((r) => setTimeout(r, 1800))
  assert(server.exitCode === null)
  await p.goto('/#login', { waitUntil: 'domcontentloaded' })
  await p.request.get('/api/event?public=1')
  assert(existsSync(dbfile))
  const session = await b.newContext({ baseURL })
  const post = (action, form) =>
    session.request.post('/api/account?action=' + action, {
      form,
      headers: { 'X-Sleigh-The-Code': '1' },
    })
  const email = 'sample@example.org',
    password = 'Test-reset-123'
  assert.equal(
    (
      await post('register', {
        name: 'Recovery Test',
        admission: 'REC01',
        email,
        phone: '1234567890',
        className: 'Demo',
        password: 'Old-pass1',
      })
    ).status(),
    200,
  )
  await p.getByText('Forgot password?', { exact: true }).click()
  await p.fill('[name=email]', email)
  await p.getByText('Send reset link').click()
  await p.getByText('Check your inbox').waitFor()
  for (let i = 0; i < 60 && !existsSync(mail); i++) await p.waitForTimeout(100)
  const token = readFileSync(mail, 'utf8').split('#reset=')[1]
  const db = new DatabaseSync(dbfile)
  const expiry = db.prepare('select expires from password_resets').get().expires
  db.exec('update password_resets set expires=0')
  const reset = () => post('reset', { token, password, confirm: password })
  assert.equal((await reset()).status(), 400)
  db.prepare('update password_resets set expires=?').run(expiry)
  await p.goto('/#reset=' + token)
  await p.fill('[name=password]', password)
  await p.fill('[name=confirm]', password)
  await p.getByRole('button', { name: 'Reset password', exact: true }).click()
  await p.getByText(/Password updated/).waitFor()
  assert.equal(await (await session.request.get('/api/account')).json(), null)
  assert.equal((await reset()).status(), 400)
  assert.equal((await post('login', { identifier: email, password: 'Old-pass1' })).status(), 401)
  assert.equal((await post('login', { identifier: email, password })).status(), 200)
  db.close()
  console.log('Reset UI, expiry, replay, session invalidation and login passed.')
} finally {
  await b?.close()
  server.kill()
  await new Promise((r) => setTimeout(r, 500))
  rmSync(dir, { recursive: true, force: true })
}
