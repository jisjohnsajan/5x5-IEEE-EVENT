import { createServer } from 'node:http'
import { createHash, randomBytes } from 'node:crypto'
import { readFileSync, appendFileSync, existsSync } from 'node:fs'
import { once } from 'node:events'

const path = process.argv[2]
if (!path) throw Error('Pass the path to your downloaded Desktop OAuth client JSON.')
const client = JSON.parse(readFileSync(path, 'utf8')).installed
if (!client?.client_id || !client.client_secret)
  throw Error('Use a Desktop app client from Google Auth Platform.')
const env = '.env.local'
if (
  existsSync(env) &&
  /^\s*GOOGLE_(CLIENT_ID|CLIENT_SECRET|REFRESH_TOKEN|FOLDER_ID)\s*=/m.test(readFileSync(env, 'utf8'))
)
  throw Error('Back up and remove existing Google entries from .env.local before reconnecting.')
const nonce = () => randomBytes(32).toString('base64url')
const state = nonce(),
  verifier = nonce()
const server = createServer()
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const redirect_uri = 'http://127.0.0.1:' + server.address().port + '/'
const authorization = new URL('https://accounts.google.com/o/oauth2/v2/auth')
authorization.search = new URLSearchParams({
  client_id: client.client_id,
  redirect_uri,
  response_type: 'code',
  scope: 'https://www.googleapis.com/auth/drive.file',
  access_type: 'offline',
  prompt: 'consent',
  state,
  code_challenge_method: 'S256',
  code_challenge: createHash('sha256').update(verifier).digest('base64url'),
})
console.log(
  'Open this URL on this computer and authorize the organizer account within five minutes.\n' +
    authorization,
)
const code = await new Promise((resolve, reject) => {
  const timeout = setTimeout(() => {
    server.close()
    reject(Error('Authorization timed out.'))
  }, 300000)
  server.on('request', (req, res) => {
    const params = new URL(req.url, redirect_uri).searchParams
    if (params.get('state') !== state) {
      res.writeHead(400)
      res.end('Invalid request')
      return
    }
    clearTimeout(timeout)
    res.setHeader('Content-Type', 'text/plain')
    res.end('Return to your terminal to check the result.')
    server.close()
    if (!params.get('code')) reject(Error('Authorization declined.'))
    else resolve(params.get('code'))
  })
})
const tokens = await fetch('https://oauth2.googleapis.com/token', {
  method: 'POST',
  body: new URLSearchParams({
    code,
    client_id: client.client_id,
    client_secret: client.client_secret,
    code_verifier: verifier,
    redirect_uri,
    grant_type: 'authorization_code',
  }),
})
const { access_token, refresh_token } = await tokens.json()
if (!tokens.ok || !access_token || !refresh_token)
  throw Error('No refresh token. Check OAuth configuration and grant offline access.')
const folder = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', {
  method: 'POST',
  headers: { Authorization: 'Bearer ' + access_token, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    name: 'IEEE 5x5 - Sleigh The Code submissions',
    mimeType: 'application/vnd.google-apps.folder',
  }),
})
const { id } = await folder.json()
if (!folder.ok || !id)
  throw Error('Folder creation failed. Check that the Drive API is enabled and the account has storage.')
const settings = {
  GOOGLE_CLIENT_ID: client.client_id,
  GOOGLE_CLIENT_SECRET: client.client_secret,
  GOOGLE_REFRESH_TOKEN: refresh_token,
  GOOGLE_FOLDER_ID: id,
}
appendFileSync(
  env,
  '\n' +
    Object.entries(settings)
      .map(([key, value]) => key + '=' + value)
      .join('\n') +
    '\n',
  { mode: 0o600 },
)
console.log(
  'Saved settings to .env.local. Restart Next.js. Folder: https://drive.google.com/drive/folders/' + id,
)
