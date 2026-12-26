import { chromium, request } from 'playwright'
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { checkActivities } from './activities.mjs'
if (process.env.TEST_PG) {
  const url = new URL(process.env.TEST_PG)
  assert.ok(
    ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) && !url.search,
    'TEST_PG must be an isolated loopback database',
  )
}
const dir = mkdtempSync(join(tmpdir(), 'sleigh-the-code-'))
const baseURL = 'http://127.0.0.1:3197'
const server = spawn(
  process.execPath,
  [
    '--require',
    './tests/mock-drive.cjs',
    'node_modules/next/dist/bin/next',
    'start',
    '-H',
    '127.0.0.1',
    '-p',
    '3197',
  ],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      SUPABASE_DB_URL: process.env.TEST_PG || '',
      DATABASE_PATH: join(dir, 'test.sqlite'),
      GOOGLE_CLIENT_ID: 'test',
      GOOGLE_CLIENT_SECRET: 'test',
      GOOGLE_FOLDER_ID: 'test',
      GOOGLE_REFRESH_TOKEN: 'test',
      SECURE_COOKIES: 'false',
      WHATSAPP_GROUP_URL: 'https://chat.whatsapp.com/test?s=cl&p=i&iam=2',
    },
  },
)
let browser
try {
  for (let i = 0; i < 50; i++) {
    if (server.exitCode !== null) throw Error('Test server exited')
    if (await fetch(baseURL).catch(() => null)) break
    await delay(200)
  }
  const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || (existsSync(edge) ? edge : undefined),
    args: ['--disable-webgl'],
  })
  const page = await browser.newPage({ baseURL, reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(6000)
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  const phone = await browser.newPage({
    baseURL,
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  })
  await phone.route(/\/(globe|model)\.webp/, (route) => route.abort())
  await phone.goto('/')
  await phone.getByRole('img', { name: /100% online/ }).waitFor()
  const globe = phone.getByRole('img', { name: /Christmas snow globe/ })
  await globe.waitFor()
  assert.ok(
    await globe.evaluate((el) => getComputedStyle(el).backgroundImage.includes('data:image/jpeg')),
  )
  await phone.locator('[aria-label="Shake the globe"]').tap()
  await phone.waitForFunction(() => {
    const canvas = document.querySelector('[aria-label="Shake the globe"] canvas')
    return canvas && canvas.width > 1
  })
  assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth), 375)
  await phone.close()
  if (!process.env.TEST_PG) {
    await page.request.get('/api/event?public=1')
    assert.ok(
      existsSync(join(dir, 'test.sqlite')),
      'Refusing to register test users outside the temporary database',
    )
  }
  const button = (name) => page.getByRole('button', { name, exact: true }).click()
  const fill = (name, value) => page.locator('[name="' + name + '"]').fill(value)
  const visible = (text) => page.getByText(text, { exact: true }).first().waitFor()
  const login = () => page.locator('.loginLink').click()
  for (const width of [1440, 1920, 1024, 768, 430, 390, 375]) {
    await page.setViewportSize({ width, height: width > 1000 ? 900 : 820 })
    await page.evaluate(() => document.fonts.ready)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
    if (process.env.PREVIEWS && [1440, 375].includes(width))
      await page.screenshot({ path: 'work/home' + width + '.jpg' })
  }
  const invite = page.getByRole('link', { name: 'Open WhatsApp' })
  const signup = async (n) => {
    await page.locator('a[href="#register"]').first().click()
    await page.locator('form.pair').waitFor()
    assert.equal(await page.locator('form.pair input:required').count(), 6)
    assert.equal(await page.locator('input[name=vml]').evaluate((el) => el.required), false)
    await fill('name', 'Student ' + n)
    await fill('email', 'student' + n + '@example.org')
    await fill('admission', 'ADM0' + n)
    if (n === 1) await fill('vml', 'VML0' + n)
    await fill('className', 'S3 CSE')
    await fill('phone', '1234567890')
    await fill('password', 'sample-password')
    await button('Register')
    await visible('Welcome, Student ' + n)
    await invite.waitFor()
    assert.equal(await invite.getAttribute('href'), 'https://chat.whatsapp.com/test?s=cl&p=i&iam=2')
    assert.equal(await invite.getAttribute('target'), '_blank')
    assert.ok(await page.locator('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth))
  }
  const valid = {
    name: 'Test User',
    admission: 'CHECK01',
    phone: '1234567890',
    vml: 'VML1',
    email: 'check@example.org',
    className: 'CSE',
    password: 'Test-pass-11',
  }
  const register = (multipart) =>
    page.request.post('/api/account?action=register', {
      headers: { 'X-Sleigh-The-Code': '1' },
      multipart,
    })
  for (const [key, invalid] of Object.entries({
    name: ' ',
    admission: '@',
    phone: 'abcd',
    email: 'a@b',
    className: '  ',
    password: 'short',
  })) {
    for (const value of ['', invalid]) {
      const r = await register({ ...valid, [key]: value })
      assert.equal(r.status(), 400, key)
      assert.ok((await r.json()).error)
    }
  }
  assert.equal((await register({ ...valid, vml: 'x'.repeat(51) })).status(), 400)
  await signup(1)
  for (const data of [{ admission: 'adm01' }, { email: 'STUDENT1@example.org' }])
    assert.equal((await register({ ...valid, ...data })).status(), 409)
  console.log('Six required fields, optional VML, duplicate email and admission checks passed.')
  const upload = async (name) => {
    await page
      .locator('input[type=file]')
      .setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from('hello world') })
    await button('Upload')
  }
  await upload('notes.txt')
  await visible('Uploaded')
  await upload('failure.txt')
  await visible('Failed')
  if (process.env.PREVIEWS) await page.screenshot({ path: 'work/dashboard.jpg' })
  await button('Sign out')
  assert.equal(await (await page.request.get('/api/account')).json(), null)
  assert.equal(
    (
      await page.request.post('/api/account?action=upload', { headers: { 'X-Sleigh-The-Code': '1' } })
    ).status(),
    401,
  )
  await signup(2)
  await visible('No files uploaded yet.')
  await button('Sign out')
  for (const identifier of ['adm01', 'student1@example.org']) {
    await login()
    await fill('identifier', identifier)
    await fill('password', 'sample-password')
    await button('Log in')
    await visible('Uploaded')
    await button('Sign out')
  }
  await page.locator('a[href="#mission-1"]').first().click()
  await page.locator('dialog').getByText('Human vs AI', { exact: true }).waitFor()
  await button('Close')
  await button('Do I need to attend in person?')
  await page.getByText('Sleigh The Code is entirely online.').waitFor()
  await button('How do I register?')
  const ownerId = await checkActivities(baseURL, join(dir, 'test.sqlite'))
  await login()
  await fill('identifier', 'ADM02')
  await fill('password', 'sample-password')
  await button('Log in')
  const countdown = page.locator('.inlineClock summary')
  await countdown.waitFor()
  await invite.waitFor()
  assert.equal(await page.getByRole('button', { name: 'Make admin' }).count(), 0)
  for (const target of ['ADM02', 'ADM01']) {
    const denied = await page.request.post('/api/event', {
      headers: { 'X-Sleigh-The-Code': '1' },
      multipart: {
        action: 'promote',
        admission: 'ADM02',
        owner: '1',
        confirmAdmission: target,
        adminPassword: 'sample-password',
      },
    })
    assert.equal(denied.status(), 403)
  }
  assert.match(await countdown.innerText(), /First deadline/)
  assert.match(await countdown.locator('time').innerText(), /00:(19|20):/)
  const initial = await countdown.locator('time').innerText()
  await page.waitForFunction(
    (v) => document.querySelector('.inlineClock summary time')?.textContent !== v,
    initial,
  )
  await countdown.click()
  assert.deepEqual(await page.locator('.deadlineItem b').allTextContents(), [
    'First deadline',
    'Later deadline',
    'Start anytime',
  ])
  assert.match(await page.locator('.deadlineList').innerText(), /Starlight · Day 2/)
  assert.match(await page.locator('.deadlineList').innerText(), /20 min after start/)
  assert.ok(await page.locator('dialog').evaluate((d) => d.scrollWidth <= d.clientWidth))
  await countdown.click()
  await page.getByLabel('Your answer').fill('winter')
  await button('Submit answer')
  await countdown.getByText('Later deadline').waitFor()
  const reminder = page.getByRole('dialog', { name: 'Have you joined the WhatsApp group?' })
  await reminder.waitFor()
  assert.match(await reminder.innerText(), /Start anytime/)
  const joinGroup = reminder.getByRole('link', { name: 'Join WhatsApp group' })
  assert.equal(await joinGroup.getAttribute('href'), 'https://chat.whatsapp.com/test?s=cl&p=i&iam=2')
  await button('Already joined')
  await reminder.waitFor({ state: 'detached' })
  await button('Close')
  await page.locator('.floating summary').click()
  await page.locator('.floating a').click()
  await countdown.getByText('Later deadline').waitFor()
  await button('Sign out')
  await page.locator('dialog').waitFor({ state: 'hidden' })
  await page.locator('.deadlineClock').waitFor({ state: 'detached' })
  assert.equal(await (await page.request.get('/api/account')).json(), null)
  console.log(
    'Mobile participant clock, nearest deadline, live tick, expansion, handoff and logout passed.',
  )
  for (const n of [1, 2]) {
    const res = await register({
      ...valid,
      name: 'Taylor Snow',
      admission: 'TW' + n,
      vml: 'Winter' + n,
      email: 'taylor' + n + '@example.org',
    })
    assert.equal(res.ok(), true)
  }
  await page.request.post('/api/account?action=logout', { headers: { 'X-Sleigh-The-Code': '1' } })
  await page.reload()
  await page.getByLabel('Filter leaderboard').selectOption({ label: 'Exact tie' })
  assert.deepEqual(await page.locator('#leaderboard tbody tr td:first-child').allTextContents(), [
    '1',
    '1',
  ])
  await page.goto('/#login')
  await fill('identifier', 'ORG01')
  await fill('password', 'sample-password')
  await button('Log in')
  await page.getByText(/All accounts/).click()
  assert.equal(await invite.count(), 0)
  for (const adm of ['ADM01', 'ADM02']) {
    const details = page.locator('.rowDetails').filter({ hasText: adm })
    await details.locator('summary').click()
    assert.match(
      await details.locator('.taskRow').filter({ hasText: 'Exact tie' }).innerText(),
      /125 pts · Rank 1/i,
    )
  }
  console.log('Shared rank confirmed on the leaderboard and in the admin panel.')
  const search = page.getByRole('combobox', { name: 'Search accounts' })
  await search.fill('taylor sn')
  const options = page.getByRole('listbox').getByRole('option')
  assert.equal(await options.count(), 2)
  await options.filter({ hasText: 'Winter2' }).click()
  await visible('Class history')
  assert.match(await page.locator('.rowDetails[open]').innerText(), /TW2/)
  await search.fill('Winter1')
  await search.press('ArrowDown')
  await search.press('Enter')
  assert.match(await page.locator('.rowDetails[open]').innerText(), /TW1/)
  await search.fill('no-such-name')
  await visible('No accounts found.')
  console.log('Duplicate-name lookup, VML, pointer, keyboard and no-match checks passed.')
  await search.fill('Winter2')
  await options.filter({ hasText: 'Winter2' }).click()
  await button('Make admin')
  await button('Cancel promotion')
  await button('Make admin')
  async function confirmAccess(admission, password) {
    await fill('confirmAdmission', admission)
    await fill('adminPassword', password)
    await button('Confirm admin access')
  }
  await confirmAccess('TW2', 'not-the-password')
  await visible('Incorrect organizer password.')
  await confirmAccess('TW1', 'sample-password')
  await visible('Check the admission number and refresh the account list.')
  await confirmAccess('TW2', 'sample-password')
  await visible('Admin access granted to TW2. They must sign in again.')
  assert.equal(await page.locator('details.rowDetails').count(), 0)
  console.log('Promotion cancellation, authentication, target matching and role update passed.')
  const headers = { 'X-Sleigh-The-Code': '1' }
  const second = await request.newContext({ baseURL })
  const signInSecond = async () =>
    (
      await second.post('/api/account?action=login', {
        headers,
        form: { identifier: 'TW2', password: valid.password },
      })
    ).json()
  assert.equal((await signInSecond()).admin, true)
  const secondary = await (await second.get('/api/event')).json()
  assert.equal(secondary.canRemoveAdmins, false)
  assert.deepEqual(secondary.admins.map((a) => a.admission).sort(), ['ORG01', 'TW2'])
  assert.ok(secondary.admins.every((a) => a.email === null))
  assert.ok(secondary.participants.some((p) => p.admission === 'ADM01'))
  const ordinary = await browser.newPage({
    baseURL,
    storageState: await second.storageState(),
    viewport: { width: 390, height: 844 },
  })
  await ordinary.goto('/#login')
  await ordinary.getByText(/All accounts/).click()
  await ordinary.getByLabel('Filter accounts').selectOption('admins')
  await ordinary.getByText('Event owner · Admin', { exact: true }).waitFor()
  await ordinary.getByText('Admin · You', { exact: true }).waitFor()
  assert.equal(await ordinary.getByText('Remove admin access').count(), 0)
  await ordinary.getByLabel('Search accounts').fill('ORG01')
  await ordinary.getByRole('option').filter({ hasText: 'ORG01' }).click()
  await ordinary.getByText('Event owner · Admin', { exact: true }).waitFor()
  await ordinary.close()
  const admins = (await (await page.request.get('/api/event')).json()).admins.filter(
    (a) => a.role === 'Admin',
  )
  assert.deepEqual(
    admins.map((a) => a.admission),
    ['TW2'],
  )
  const self = {
    action: 'demote',
    owner: String(admins[0].id),
    confirmAdmission: 'TW2',
    adminPassword: valid.password,
  }
  for (const target of ['TW2', 'ORG01', 'ADM01']) {
    const denied = await second.post('/api/event', {
      headers,
      form: {
        ...self,
        admission: 'TW2',
        confirmAdmission: target,
        owner: target === 'ORG01' ? String(ownerId) : self.owner,
      },
    })
    assert.equal(denied.status(), 403)
  }
  await page.getByLabel('Filter accounts').selectOption('admins')
  await button('Remove admin access')
  await button('Cancel removal')
  await button('Remove admin access')
  await fill('confirmAdmission', 'TW2')
  await fill('adminPassword', 'sample-password')
  await button('Confirm removal')
  await visible('Admin access removed for TW2. They can sign in as a participant.')
  assert.equal((await second.get('/api/export')).status(), 401)
  assert.equal((await signInSecond()).admin, false)
  assert.equal((await (await second.get('/api/event')).json()).admins, undefined)
  assert.equal((await second.get('/api/export')).status(), 403)
  assert.equal(
    (await second.post('/api/event', { headers, form: { ...self, admission: 'TW2' } })).status(),
    403,
  )
  assert.equal(
    (await (await page.request.get('/api/event')).json()).participants.some(
      (p) => p.admission === 'TW2',
    ),
    true,
  )
  await second.dispose()
  console.log(
    'Owner-only removal, role protection, session invalidation and participant restoration passed.',
  )
  assert.deepEqual(errors, [])
  console.log(
    'Responsive layouts, registration, logout, login, uploads, isolation and event interactions passed.',
  )
} finally {
  await browser?.close()
  server.kill()
  if (server.exitCode === null && server.signalCode === null)
    await new Promise((ok) => server.once('exit', ok))
  rmSync(dir, { recursive: true, force: true })
}
