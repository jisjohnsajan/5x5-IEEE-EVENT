import { rows, one, disconnect } from '../lib/database.ts'
const [admission, email, action = 'grant'] = process.argv.slice(2)
try {
  if (!admission || !email || !['grant', 'revoke'].includes(action))
    throw Error('Usage: npm run admin -- ADMISSION EMAIL [grant|revoke]')
  const user = await one(
    'SELECT id FROM sliegh.users WHERE admission=? AND email=?',
    admission.toUpperCase(),
    email.toLowerCase(),
  )
  if (!user) throw Error('No matching registered account. Verify both identifiers.')
  await rows(
    action === 'grant'
      ? 'INSERT INTO sliegh.admins(owner) VALUES(?) ON CONFLICT DO NOTHING'
      : 'DELETE FROM sliegh.admins WHERE owner=?',
    user.id,
  )
  await rows('DELETE FROM sliegh.sessions WHERE owner=?', user.id)
  console.log('Organizer access ' + (action === 'grant' ? 'granted' : 'revoked') + '. Sign in again.')
} finally {
  await disconnect()
}
