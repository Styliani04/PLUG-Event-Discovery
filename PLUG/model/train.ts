// Run with Node 24. Both generation and fitting are deterministic.
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync, gunzipSync } from 'node:zlib'
import { templates } from '../src/catalog.ts'
import {
  features,
  interestKeywordMap,
  predict,
  type Vector,
  type History,
} from '../src/features.ts'

let seed = 7501
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const pick = <T>(arr: T[]) => arr[Math.floor(random() * arr.length)]
const sample = <T>(arr: T[], n: number) => {
  const pool = [...arr]
  return Array.from({ length: n }, () => pool.splice(Math.floor(random() * pool.length), 1)[0])
}
const groups = [
  ['Music & concerts', 'Nightlife', 'Festivals', 'Film & culture'],
  ['Sports & fitness', 'Outdoor & adventure', 'Travel'],
  ['Tech & gaming', 'Networking', 'Study & learning'],
  ['Workshops & classes', 'Art & exhibitions', 'Food & drink', 'Community & causes'],
]
const interests = Object.keys(interestKeywordMap)
const hobbies = [
  ['Indie music', 'Live music', 'Jazz', 'Electronic music', 'Film', 'Nightlife', 'Hip-hop & R&B'],
  ['Running', 'Yoga', 'Climbing', 'Football', 'Cycling', 'Travel', 'Hiking'],
  ['Gaming', 'Tech meetups', 'Networking', 'Study groups', 'Board games'],
  ['Photography', 'Painting', 'Pottery', 'Cooking', 'Coffee', 'Volunteering', 'Community events'],
]
const path = 'model/interactions.jsonl.gz'
function generate() {
  const rows = []
  for (let user = 0; user < 1800; user++) {
    const group = pick(groups)
    const city = pick(templates).location.split(', ').at(-1)!
    const favoriteCategories = sample(group, 1 + Math.floor(random() * 3))
    const customInterest =
      random() < 0.25 ? pick(['vinyl', 'trail', 'coffee', 'design', 'acoustic']) : ''
    const favorites = sample(hobbies[groups.indexOf(group)], 1 + Math.floor(random() * 3))
    const profile = {
      favoriteCategories,
      location: city,
      interests: [
        ...favorites,
        ...sample(
          interests.filter((i) => !favorites.includes(i)),
          Math.floor(random() * 3),
        ),
        ...(customInterest ? ['Other'] : []),
      ],
      customInterest,
      bio: 'I enjoy ' + pick(favorites),
      detail: 'Looking for ' + pick(interests),
      budget: pick([0, 10, 15, 25, 40, 60, undefined]),
      preferredTime: pick(['Morning', 'Afternoon', 'Evening', 'Evening', '']),
    }
    const priority = templates
      .map((t) => {
        const probe = features(profile, { ...t, dateValue: '2027-01-01' }, []).values
        return {
          t,
          rank: random() + 0.25 * probe.favorite + 0.25 * probe.local + 0.1 * probe.interests,
        }
      })
      .sort((a, b) => b.rank - a.rank)
      .map((r) => r.t)
    const history: History = priority
      .slice(0, Math.floor(random() * 6))
      .map((e) => ({ id: e.id, category: e.category, going: random() < 0.4 }))
    const enthusiasm = (random() - 0.5) * 1.8
    const traveler = random() < 0.2
    const candidates = templates.filter((t) => !history.some((h) => h.id === t.id))
    // Give local listings more exposure, with a mix of out-of-town options.
    const local = candidates.filter((t) => t.location.endsWith(', ' + city))
    const pool = [
      ...local,
      ...sample(
        candidates.filter((t) => !local.includes(t)),
        12 - local.length,
      ),
    ]
    for (const t of sample(pool, 12)) {
      const { image, ...base } = t
      const event = {
        ...base,

        price: random() < 0.18 ? 0 : Math.round(t.price * (0.5 + random()) + random() * 10),
        distance: Math.round(random() * 150) / 10,
        buddyCount: Math.floor(random() ** 2 * 160),
        dateValue: '2027-01-' + String(1 + Math.floor(random() * 28)).padStart(2, '0'),
      }
      const { values: x } = features(profile, event, history)
      // Simulated choice with unobserved travel, availability and personal variation.
      const affinity = 1.4 * x.favorite + 0.55 * x.related + 0.95 * x.interests + 0.4 * x.bio
      const convenience =
        (traveler ? 0.35 : 1.9) * x.local + 0.65 * x.nearby + 0.6 * x.timeFit + 0.35 * x.weekend
      const utility =
        -4 +
        enthusiasm +
        affinity +
        convenience +
        0.7 * x.saved +
        x.going +
        0.7 * x.popularity -
        0.9 * x.price +
        0.45 * x.free -
        (affinity > 2 ? 0.9 : 2) * x.overBudget
      const engaged = random() > 0.1 && random() < 1 / (1 + Math.exp(-utility))
      const action = engaged ? (random() < 0.35 ? 'going' : 'save') : 'skip'
      rows.push(JSON.stringify({ user, profile, history, event, action }))
    }
  }
  writeFileSync(path, gzipSync(rows.join('\n') + '\n'))
}
if (process.argv.includes('--generate')) generate()
const rows = gunzipSync(readFileSync(path))
  .toString()
  .trim()
  .split('\n')
  .map((line) => {
    const { user, profile, history, event, action } = JSON.parse(line)
    return { user, x: features(profile, event, history).values, y: Number(action !== 'skip') }
  })
const train = rows.filter((r) => r.user < 1440)
const test = rows.filter((r) => r.user >= 1440)
const keys = Object.keys(train[0].x) as (keyof Vector)[]
const weights = Object.fromEntries(keys.map((k) => [k, 0])) as Vector
for (let epoch = 0; epoch < 35; epoch++) {
  for (const { x, y } of train) {
    const error = y - predict(x, weights)
    for (const k of keys) weights[k] += (0.04 / (1 + epoch * 0.45)) * error * x[k]
  }
}
writeFileSync('src/weights.json', JSON.stringify(weights, null, 2) + '\n')
const mean = (a: number[]) => a.reduce((s, n) => s + n, 0) / a.length
const base = mean(train.map((r) => r.y))
function evaluate(score: (x: Vector) => number) {
  const loss = mean(test.map(({ x, y }) => -Math.log(y ? score(x) : 1 - score(x))))
  const top = [...Map.groupBy(test, (r) => r.user).values()].flatMap((group) =>
    group.sort((a, b) => score(b.x) - score(a.x)).slice(0, 3),
  )
  return { logLoss: loss, precisionAt3: mean(top.map((r) => r.y)) }
}
console.log({
  train: train.length,
  test: test.length,
  positiveRate: mean(test.map((r) => r.y)),
  baseline: evaluate(() => base),
  model: evaluate((x) => predict(x, weights)),
})
