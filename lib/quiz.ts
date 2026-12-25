import { createHmac } from 'node:crypto'

export const prefix = 'human-ai:v1:'
export const photos = 11
export type Quiz = { texts: string[]; key: string; salt?: string }

export function validQuiz(q: Quiz) {
  return (
    Array.isArray(q?.texts) &&
    q.texts.length >= 5 &&
    q.texts.length <= 20 &&
    q.texts.every((t) => typeof t === 'string' && t.trim() && t.length <= 2000) &&
    new Set(q.texts).size === q.texts.length &&
    typeof q.key === 'string' &&
    /^[HA]+$/.test(q.key) &&
    q.key.length === q.texts.length + photos &&
    [q.key.slice(0, -photos), q.key.slice(-photos)].every((s) =>
      ['H', 'A'].every((c) => s.split(c).length >= 3),
    )
  )
}

// The stored random salt keeps the draw stable across sessions and server instances.
export function draw(q: Quiz, owner: number, activity: number, started: number) {
  const hash = (i: number) =>
    createHmac('sha256', q.salt!).update([owner, activity, started, i].join(':')).digest('hex')
  const indices = [...q.key]
    .map((_, i) => ({ i, sort: hash(i) }))
    .sort((a, b) => a.sort.localeCompare(b.sort))
    .map((v) => v.i)
  const part = (image: boolean) => {
    const pool = indices.filter((i) => i >= q.texts.length === image)
    const subset = ['A', 'H'].flatMap((c) => pool.filter((i) => q.key[i] === c).slice(0, 2))
    subset.push(pool.find((i) => !subset.includes(i))!)
    return subset.sort((a, b) => hash(-1 - a).localeCompare(hash(-1 - b)))
  }
  const texts = part(false),
    images = part(true)
  return {
    texts: texts.map((i) => q.texts[i]),
    images: images.map((i) => i - q.texts.length + 1),
    key: [...texts, ...images].map((i) => q.key[i]).join(''),
    tag: hash(-100).slice(0, 8).toUpperCase(),
  }
}
