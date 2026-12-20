const original = global.fetch
global.fetch = async (input, init) => {
  const url = String(input)
  if (url.startsWith('https://oauth2.googleapis.com/')) return Response.json({ access_token: 'test' })
  if (url.startsWith('https://www.googleapis.com/')) {
    const body = await init.body.text()
    if (
      init.headers.Authorization !== 'Bearer test' ||
      !body.includes('"parents":["test"]') ||
      !body.includes('ADM01_1_notes.txt') ||
      !body.includes('hello world')
    )
      return new Response(null, { status: 400 })
    return Response.json({ id: 'test-file' })
  }
  return original(input, init)
}
