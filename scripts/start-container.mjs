for (const key of ['SUPABASE_DB_URL','GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','GOOGLE_REFRESH_TOKEN','GOOGLE_FOLDER_ID']) {
  if (!process.env[key]?.trim()) throw new Error('Missing container setting ' + key)
}
process.argv = [process.execPath, 'next', 'start', '-H', '0.0.0.0']
await import('next/dist/bin/next')
