import { mkdirSync } from 'node:fs'
import EmbeddedPostgres from 'embedded-postgres'
import { readFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
mkdirSync('work/postgres', { recursive: true })
const password = randomBytes(16).toString('hex')
const pg = new EmbeddedPostgres({
  databaseDir: './work/postgres/load-db',
  port: 55487,
  user: 'postgres',
  password,
  persistent: false,
  autoRehydrateSymlinks: true,
})
await pg.initialise()
await pg.start()
try {
  const client = pg.getPgClient()
  await client.connect()
  await client.query(readFileSync('supabase/migrations/202612190001_event.sql', 'utf8'))
  await client.query(readFileSync('supabase/migrations/202612190002_server_role.sql', 'utf8'))
  await client.query(readFileSync('supabase/migrations/202612190003_class_history.sql', 'utf8'))
  await client.query(readFileSync('supabase/migrations/202612190004_event_schedule.sql', 'utf8'))
  await client.query(readFileSync('supabase/migrations/202612190005_promotions.sql', 'utf8'))
  await client.query(readFileSync('supabase/migrations/202612190006_owner.sql', 'utf8'))
  await client.end()
  console.log('PostgreSQL schema verified')
  const child = spawn(
    process.execPath,
    [process.argv.includes('--roles') ? 'tests/check.mjs' : 'tests/load.mjs'],
    {
      stdio: 'inherit',
      env: {
        ...process.env,
        TEST_PG: 'postgresql://postgres:' + password + '@127.0.0.1:55487/postgres',
      },
    },
  )
  process.exitCode = await new Promise((ok) => child.once('exit', ok))
} finally {
  await pg.stop()
}
