import { randomUUID } from 'node:crypto'

export function credentials() {
  const {
    GOOGLE_CLIENT_ID: client_id,
    GOOGLE_CLIENT_SECRET: client_secret,
    GOOGLE_REFRESH_TOKEN: refresh_token,
    GOOGLE_FOLDER_ID: folder,
  } = process.env
  if (client_id && client_secret && refresh_token && folder)
    return { client_id, client_secret, refresh_token, folder }
}
export async function upload(
  file: File,
  name: string,
  config: NonNullable<ReturnType<typeof credentials>>,
) {
  const { folder, ...client } = config
  const token = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ ...client, grant_type: 'refresh_token' }),
    signal: AbortSignal.timeout(15000),
  })
  if (!token.ok) throw Error('Drive authorization failed')
  const { access_token } = await token.json()
  if (!access_token) throw Error('Missing access token')
  const boundary = randomUUID()
  const metadata = JSON.stringify({ name, parents: [folder] })
  const body = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n`,
    `--${boundary}\r\nContent-Type: application/octet-stream\r\n\r\n`,
    file,
    `\r\n--${boundary}--\r\n`,
  ])
  const response = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
    {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + access_token,
        'Content-Type': 'multipart/related; boundary=' + boundary,
      },
      body,
      signal: AbortSignal.timeout(60000),
    },
  )
  if (!response.ok) throw Error('Drive rejected upload')
  const { id } = await response.json()
  if (typeof id !== 'string' || !id) throw Error('Missing Drive file ID')
  return id
}
