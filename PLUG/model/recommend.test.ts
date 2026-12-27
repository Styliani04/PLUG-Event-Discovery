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

import { interval, overlaps, externalLink } from '../src/plans.ts'
import { pair, probability } from '../src/buddy.ts'
import buddyWeights from '../src/buddyWeights.json' with { type: 'json' }

test('dismissing hides a candidate, reviews and dismissals change related scores', () => {
  const score = (n: number) =>
    buildEventMatchMap(events, alex, [], [], today, { 'indie-rooftop': { stars: n } }).get('maple')!
      .score
  assert.ok(score(5) > score(3) && score(3) > score(1))
  const hidden = buildEventMatchMap(events, alex, [], [], today, {
    'indie-rooftop': { hidden: true },
  })
  assert.ok(!hidden.has('indie-rooftop'))
  assert.ok(hidden.get('maple')!.score < score(3))
  assert.equal([...hidden.values()].find((m) => m.rank === 1)?.local, true)
})
test('overnight events, end cutoff and adjacent plans', () => {
  const a = { ...events[0], time: '23:00–02:00' }
  const b = { ...events[1], dateValue: '2027-01-03', time: '01:30–02:30' }
  assert.ok(overlaps(a, b))
  assert.ok(!overlaps(a, { ...b, time: '02:00–03:00' }))
  const end = interval(a)[1]
  assert.equal(buildEventMatchMap([a], alex, [], [], b.dateValue, {}, end - 1).size, 1)
  assert.equal(buildEventMatchMap([a], alex, [], [], b.dateValue, {}, end).size, 0)
})
test('creator links require HTTPS and no embedded credentials', () => {
  assert.equal(externalLink('https://example.org/info'), 'https://example.org/info')
  for (const link of [
    'javascript:void(0)',
    'http://example.org',
    'https://user@example.org',
    'bad',
  ])
    assert.equal(externalLink(link), '')
})
test('buddy preferences influence pair ranking', () => {
  const a = { ...alex, socialStyle: 'Small group', preferredTime: 'Evening' }
  assert.ok(
    probability(pair(a, a, 19), buddyWeights) >
      probability(
        pair(a, { ...a, socialStyle: 'Open group', preferredTime: 'Morning' }, 19),
        buddyWeights,
      ),
  )
})
