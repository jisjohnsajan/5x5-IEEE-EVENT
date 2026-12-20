export type Timing = { duration: number; fast: number; base: number; bonus: number }

type Result = { owner: number; points: number; elapsed: number }
export function ranked<T extends Result>(entries: T[]) {
  const sorted = entries
    .slice()
    .sort((a, b) => b.points - a.points || a.elapsed - b.elapsed || a.owner - b.owner)
  let rank = 0
  return sorted.map((row, i) => {
    const prev = sorted[i - 1]
    if (!prev || row.points !== prev.points || row.elapsed !== prev.elapsed) rank = i + 1
    return { ...row, rank }
  })
}

type Attempt = {
  owner: number
  activity: number
  points: number
  started: number
  submitted: number | null
  verdict: string
}
export function standings(runs: Attempt[]) {
  const byActivity = new Map<number, Result[]>()
  const totals = new Map<number, Result>()
  for (const r of runs) {
    if (r.verdict !== 'approved' || r.submitted === null) continue
    const { owner, points, activity } = r
    const elapsed = r.submitted - r.started
    const list = byActivity.get(activity) ?? []
    list.push({ owner, points, elapsed })
    byActivity.set(activity, list)
    const total = totals.get(owner) ?? { owner, points: 0, elapsed: 0 }
    total.points += points
    total.elapsed += elapsed
    totals.set(owner, total)
  }
  const overall = new Map(ranked([...totals.values()]).map((r) => [r.owner, r.rank]))
  const perActivity = new Map<string, number>()
  for (const [id, results] of byActivity)
    for (const r of ranked(results)) perActivity.set(id + '-' + r.owner, r.rank)
  return { overall, perActivity }
}
export function score(rule: Timing, elapsed: number) {
  if (elapsed < 0 || elapsed > rule.duration) return 0
  if (elapsed <= rule.fast) return rule.base + rule.bonus
  return Math.max(1, Math.ceil((rule.base * (rule.duration - elapsed)) / (rule.duration - rule.fast)))
}
