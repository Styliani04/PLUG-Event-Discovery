import type { EventItem } from './catalog'
import { features, predict, type Preferences } from './features.ts'
import weights from './weights.json' with { type: 'json' }

export function buildEventMatchMap(
  events: EventItem[],
  user: Preferences,
  saved: string[],
  going: string[],
  today: string,
) {
  const history = events
    .filter((e) => saved.includes(e.id) || going.includes(e.id))
    .map((e) => ({ id: e.id, category: e.category, going: going.includes(e.id) }))
  const matches = new Map<
    string,
    {
      score: number
      percent: number
      matchedSignals: string[]
      isRecommended: boolean
    }
  >()
  for (const event of events) {
    if (!event.dateValue || event.dateValue < today || event.owner || going.includes(event.id))
      continue
    const { values, matchedSignals } = features(
      user,
      { ...event, dateValue: event.dateValue },
      history,
    )
    const score = predict(values, weights)
    matches.set(event.id, {
      score,
      percent: Math.round(score * 100),
      matchedSignals,
      isRecommended: false,
    })
  }
  const ranked = [...matches.values()].sort((a, b) => b.score - a.score)
  for (const match of ranked.slice(0, 3)) match.isRecommended = true
  return matches
}
