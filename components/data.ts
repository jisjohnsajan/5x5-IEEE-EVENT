import { useEffect, useState, useCallback } from 'react'
export type LiveEvent = {
  activities: {
    id: number
    title: string
    opens: number
    closes: number | null
    event_name: string
    event_day: number | null
  }[]
  scores: {
    owner: number
    name: string
    activity: number
    points: number
    elapsed: number
    completed: number
  }[]
  offline?: boolean
}
export function useEvent() {
  const [event, set] = useState<LiveEvent>({ activities: [], scores: [] })
  const update = useCallback(async () => {
    try {
      const r = await fetch('/api/event?public=1', { cache: 'no-store' })
      if (!r.ok) throw Error()
      set(await r.json())
    } catch {
      set((previous) => ({ ...previous, offline: true }))
    }
  }, [])
  useEffect(() => {
    update()
    const timer = setInterval(() => {
      if (!document.hidden) update()
    }, 20000)
    return () => clearInterval(timer)
  }, [update])
  return { event, update }
}
