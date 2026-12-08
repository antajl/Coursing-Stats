import fs from 'fs'
import path from 'path'
import { buildShowHomeTopPayload, type ShowHomeSourceDog } from '../../lib/show-home-top'

const INDEXES_DIR = path.resolve('data/v1/shows/indexes')

function loadRankingYear(year: string): ShowHomeSourceDog[] {
  const filePath = path.join(INDEXES_DIR, `dog-ranking-${year}.json`)
  if (!fs.existsSync(filePath)) return []
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'))
  if (Array.isArray(raw)) return raw
  if (raw && Array.isArray(raw.shards)) {
    const out: ShowHomeSourceDog[] = []
    for (const s of raw.shards) {
      const sp = path.join(INDEXES_DIR, s)
      if (fs.existsSync(sp)) out.push(...JSON.parse(fs.readFileSync(sp, 'utf8')))
    }
    return out
  }
  return []
}

const year = process.argv[2] || '2026'
const prevYear = String(Number(year) - 1)
const dogsYear = loadRankingYear(year)
const dogsPrev = dogsYear.length < 100 ? loadRankingYear(prevYear) : []
const payload = buildShowHomeTopPayload(year, dogsYear, {
  prevYearDogs: dogsPrev,
  maxBreeds: 20,
  minDogs: 3,
})

const outPath = path.join(INDEXES_DIR, `home-top-${year}.json`)
fs.writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')
const kb = (fs.statSync(outPath).size / 1024).toFixed(1)
console.log(
  `Wrote home-top-${year}.json (${kb} KB): ${payload.breed_slides.length} general breeds, ${payload.mono_breed_slides.length} mono breeds`,
)
