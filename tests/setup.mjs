import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
const dir = mkdtempSync(join(tmpdir(), 'drive-setup-'))
const cwd = process.cwd()
const log = console.log
const request = global.fetch
let callback, challenge
try {
  process.chdir(dir)
  process.argv[2] = 'client.json'
  writeFileSync(
    'client.json',
    JSON.stringify({ installed: { client_id: 'client', client_secret: 'secret' } }),
  )
  console.log = (message) => {
    if (!message.includes('accounts.google.com')) return
    const params = new URL(message.split('\n')[1]).searchParams
    challenge = params.get('code_challenge')
    const url = new URL(params.get('redirect_uri'))
    url.searchParams.set('state', params.get('state'))
    url.searchParams.set('code', 'fake')
    callback = request(url)
  }
  global.fetch = async (url, options) => {
    if (url.endsWith('/token')) {
      assert.equal(
        createHash('sha256').update(options.body.get('code_verifier')).digest('base64url'),
        challenge,
      )
      return Response.json({ access_token: 'test', refresh_token: 'refresh' })
    }
    assert.equal(options.headers.Authorization, 'Bearer test')
    assert.equal(JSON.parse(options.body).mimeType, 'application/vnd.google-apps.folder')
    return Response.json({ id: 'folder' })
  }
  await import('../scripts/drive.mjs')
  assert.equal((await callback).status, 200)
  assert.match(
    readFileSync('.env.local', 'utf8'),
    /GOOGLE_REFRESH_TOKEN=refresh\nGOOGLE_FOLDER_ID=folder/,
  )
  log('Local OAuth callback, simulated token exchange and folder setup passed.')
} finally {
  console.log = log
  global.fetch = request
  process.chdir(cwd)
  rmSync(dir, { recursive: true, force: true })
}
