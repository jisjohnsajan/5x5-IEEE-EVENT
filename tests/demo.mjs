import { spawn } from 'node:child_process'
import { mkdtempSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { DatabaseSync } from 'node:sqlite'
import { setTimeout as wait } from 'node:timers/promises'
import assert from 'node:assert/strict'
const file = join(mkdtempSync(join(tmpdir(), 'sleigh-demo-')), 'demo.sqlite')
const server = spawn(
  process.execPath,
  ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '3100'],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      DATABASE_PATH: file,
      SUPABASE_DB_URL: '',
      GOOGLE_CLIENT_ID: '',
      GOOGLE_CLIENT_SECRET: '',
      GOOGLE_FOLDER_ID: '',
      GOOGLE_REFRESH_TOKEN: '',
      SECURE_COOKIES: 'false',
    },
  },
)
const base = 'http://127.0.0.1:3100/api/'
try {
  for (let i = 0; i < 50; i++) {
    if (server.exitCode !== null) throw Error('Demo startup failed')
    if ((await fetch(base + 'event?public=1').catch(() => null))?.ok) break
    await wait(200)
  }
  assert.ok(existsSync(file), 'Demo database was not isolated')
  async function account(admission, name, password) {
    let cookie = ''
    async function post(path, fields) {
      const body = new FormData()
      for (const [key, value] of Object.entries({ admission, ...fields })) body.set(key, value)
      const res = await fetch(base + path, {
        method: 'POST',
        body,
        headers: { cookie, 'X-Sleigh-The-Code': '1' },
      })
      const result = await res.json()
      if (!res.ok) throw Error(result.error)
      cookie = res.headers.get('set-cookie')?.split(';')[0] || cookie
      return result
    }
    await post('account?action=register', {
      name,
      password,
      phone: '0000000000',
      email: admission.toLowerCase() + '@example.invalid',
      className: 'S3 CSE A',
      vml: 'VML-' + admission,
    })
    return (fields) => post('event', fields)
  }
  const admin = await account('DEMOADMIN', 'Demo Organizer', 'DemoAdmin!25')
  const student = await account('DEMOSTUDENT', 'Demo Participant', 'DemoStudent!25')
  const db = new DatabaseSync(file)
  db.exec("INSERT INTO admins(owner) SELECT id FROM users WHERE admission='DEMOADMIN'")
  db.close()
  async function publish(title, instructions, solution = '') {
    const response = await admin({
      action: 'publish',
      title,
      instructions,
      solution,
      duration: 20,
      fast: 5,
      bonus: 25,
      base: 100,
    })
    return response.activities[0].id
  }
  const first = await publish('Binary bells', 'Convert binary 101 to decimal.', '5')
  await student({ action: 'start', id: first })
  await student({ action: 'submit', id: first, answer: '5' })
  const second = await publish('Winter invention', 'Suggest a winter gadget and explain its purpose.')
  await student({ action: 'start', id: second })
  await student({
    action: 'submit',
    id: second,
    answer: 'A glove with a temperature sensor that alerts you when your hands get too cold.',
  })
  await publish('Snowflake sequence', 'Find the next number in this sequence. 2, 4, 8, 16, ...', '32')
  console.log(
    'Demo ready at http://localhost:3100/#login. Temporary local accounts only. Drive disabled.',
  )
} catch (err) {
  server.kill()
  throw err
}
