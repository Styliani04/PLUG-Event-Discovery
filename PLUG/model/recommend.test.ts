import test from 'node:test'
import assert from 'node:assert/strict'
import { templates } from '../src/catalog.ts'
import { buildEventMatchMap } from '../src/recommend.ts'

const today = '2027-01-02'
const events = templates.map((t) => ({ ...t, dateValue: today, date: 'Sat 2 Jan', day: '02' }))
const alex = {
  interests: ['Indie music'],
  favoriteCategories: ['Music & concerts'],
  bio: '',
  detail: '',
  location: 'Riverton',
  customInterest: '',
}
const get = (user = alex, saved: string[] = [], going: string[] = []) =>
  buildEventMatchMap(events, user, saved, going, today)

test('rankings respond to interests, time, price and location', () => {
  const score = (changes = {}) => get({ ...alex, ...changes }).get('maple')!.score
  assert.ok(score() > score({ interests: [], favoriteCategories: [] }))
  assert.ok(score() > score({ location: 'Berlin' }))
  assert.ok(score({ preferredTime: 'Evening' }) > score({ preferredTime: 'Morning' }))
  assert.ok(score({ budget: 15 }) > score({ budget: 0 }))
  assert.equal([...get().values()].filter((m) => m.isRecommended).length, 3)
})
test('other saves and plans inform predictions without counting the candidate itself', () => {
  const score = (saved: string[], going: string[] = []) =>
    get(alex, saved, going).get('maple')!.score
  assert.equal(score(['maple']), score([]))
  assert.ok(score(['indie-rooftop']) > score([]))
  assert.ok(score([], ['indie-rooftop']) > score([]))
})
test('past, hosted and already joined events are excluded', () => {
  const list = events.slice(0, 3)
  assert.equal(
    buildEventMatchMap(
      [{ ...list[0], owner: true }, { ...list[1], dateValue: '2026-12-31' }, list[2]],
      alex,
      [],
      [list[2].id],
      today,
    ).size,
    0,
  )
})
test('custom interests and incidental words', () => {
  assert.ok(
    get({ ...alex, interests: ['Other'], customInterest: 'vinyl' })
      .get('maple')!
      .matchedSignals.includes('vinyl'),
  )
  assert.ok(
    !get({ ...alex, interests: ['Cooking'] })
      .get('climate-founders-night')!
      .matchedSignals.includes('Cooking'),
  )
})
