import { canonicalBreed, displayBreed } from '../../../lib/breedMapping'
import type { BreedSlide } from './breedSeasonSlides'
import type { SpeedRecord, CoursingRecord } from '../types'

export const TARGET_DONINO_BREEDS = [
  'УИППЕТ',
  'РУССКАЯ ПСОВАЯ БОРЗАЯ',
  'БАСЕНДЖИ',
  'САЛЮКИ',
  'РОДЕЗИЙСКИЙ РИДЖБЕК',
]

/**
 * Группирует замеры скорости Донино по каноническим породам,
 * оставляет лучший результат собаки и возвращает слайды для карусели.
 */
export function buildDoninoSpeedSlides(
  records: SpeedRecord[],
  targetBreeds = TARGET_DONINO_BREEDS,
  limitPerSlide = 3,
): BreedSlide<SpeedRecord>[] {
  return targetBreeds
    .map((targetBreed) => {
      const canonTarget = canonicalBreed(targetBreed)
      const matches = records.filter(
        (r) => canonicalBreed(r.breed) === canonTarget,
      )

      // Оставляем лучший замер скорости для каждой уникальной собаки
      const bestByName = new Map<string, SpeedRecord>()
      for (const r of matches) {
        const nameKey = (r.name || '').trim().toLowerCase()
        if (!nameKey) continue
        const sp = Number(r.speed_km_h || 0)
        const existing = bestByName.get(nameKey)
        if (!existing || sp > Number(existing.speed_km_h || 0)) {
          bestByName.set(nameKey, r)
        }
      }

      const allUniqueDogs = Array.from(bestByName.values()).sort(
        (a, b) => Number(b.speed_km_h || 0) - Number(a.speed_km_h || 0),
      )

      const dogs = allUniqueDogs.slice(0, limitPerSlide).map((d, i) => ({
        ...d,
        rank: i + 1,
      }))

      return {
        breedKey: targetBreed,
        breedLabel: displayBreed(targetBreed).primary || targetBreed,
        dogCount: allUniqueDogs.length,
        dogs,
      }
    })
    .filter((slide) => slide.dogs.length > 0)
}

/**
 * Группирует спринтерские бега 350 м Донино по каноническим породам,
 * оставляет лучшее (наименьшее) время собаки и возвращает слайды для карусели.
 */
export function buildDoninoCoursingSlides(
  records: CoursingRecord[],
  targetBreeds = TARGET_DONINO_BREEDS,
  limitPerSlide = 3,
): BreedSlide<CoursingRecord>[] {
  return targetBreeds
    .map((targetBreed) => {
      const canonTarget = canonicalBreed(targetBreed)
      const matches = records.filter(
        (r) => canonicalBreed(r.breed) === canonTarget,
      )

      // Оставляем лучшее (наименьшее) время для каждой уникальной собаки
      const bestByName = new Map<string, CoursingRecord>()
      for (const r of matches) {
        const nameKey = (r.name || '').trim().toLowerCase()
        const time = Number(r.time_seconds || 0)
        if (!nameKey || time <= 0) continue
        const existing = bestByName.get(nameKey)
        if (!existing || time < Number(existing.time_seconds || 999)) {
          bestByName.set(nameKey, r)
        }
      }

      const allUniqueDogs = Array.from(bestByName.values()).sort(
        (a, b) => Number(a.time_seconds || 0) - Number(b.time_seconds || 0),
      )

      const dogs = allUniqueDogs.slice(0, limitPerSlide).map((d, i) => ({
        ...d,
        rank: i + 1,
      }))

      return {
        breedKey: targetBreed,
        breedLabel: displayBreed(targetBreed).primary || targetBreed,
        dogCount: allUniqueDogs.length,
        dogs,
      }
    })
    .filter((slide) => slide.dogs.length > 0)
}

const SKIP_DONINO_BREEDS = new Set([
  'БЕЗ ПОРОДЫ',
  'МЕТИС',
  'НЕИЗВЕСТНО',
  'UNKNOWN',
  '',
])

export type PairedDoninoSlides = {
  speedSlides: BreedSlide<SpeedRecord>[]
  coursingSlides: BreedSlide<CoursingRecord>[]
}

/**
 * Группирует рекорды Донино (скорость + спринт 350 м) в синхронизированные пары по породе,
 * отсортированные по числу уникальных собак (порог minUniqueDogs, по умолчанию 3).
 */
export function buildPairedDoninoSlides(
  speedRecords: SpeedRecord[],
  coursingRecords: CoursingRecord[],
  minUniqueDogs = 3,
  limitPerSlide = 3,
): PairedDoninoSlides {
  const speedByBreed = new Map<string, Map<string, SpeedRecord>>()
  const coursingByBreed = new Map<string, Map<string, CoursingRecord>>()
  const totalUniqueByBreed = new Map<string, Set<string>>()

  for (const r of speedRecords) {
    const breedKey = canonicalBreed(r.breed)
    if (!breedKey || SKIP_DONINO_BREEDS.has(breedKey)) continue
    const nameKey = (r.name || '').trim().toLowerCase()
    if (!nameKey) continue

    let uniq = totalUniqueByBreed.get(breedKey)
    if (!uniq) {
      uniq = new Set()
      totalUniqueByBreed.set(breedKey, uniq)
    }
    uniq.add(nameKey)

    let byName = speedByBreed.get(breedKey)
    if (!byName) {
      byName = new Map()
      speedByBreed.set(breedKey, byName)
    }
    const existing = byName.get(nameKey)
    if (!existing || Number(r.speed_km_h || 0) > Number(existing.speed_km_h || 0)) {
      byName.set(nameKey, r)
    }
  }

  for (const r of coursingRecords) {
    const breedKey = canonicalBreed(r.breed)
    if (!breedKey || SKIP_DONINO_BREEDS.has(breedKey)) continue
    const nameKey = (r.name || '').trim().toLowerCase()
    const time = Number(r.time_seconds || 0)
    if (!nameKey || time <= 0) continue

    let uniq = totalUniqueByBreed.get(breedKey)
    if (!uniq) {
      uniq = new Set()
      totalUniqueByBreed.set(breedKey, uniq)
    }
    uniq.add(nameKey)

    let byName = coursingByBreed.get(breedKey)
    if (!byName) {
      byName = new Map()
      coursingByBreed.set(breedKey, byName)
    }
    const existing = byName.get(nameKey)
    if (!existing || time < Number(existing.time_seconds || 999)) {
      byName.set(nameKey, r)
    }
  }

  const orderedBreeds = [...totalUniqueByBreed.entries()]
    .filter(([, names]) => names.size >= minUniqueDogs)
    .sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0], 'ru'))

  const speedSlides: BreedSlide<SpeedRecord>[] = []
  const coursingSlides: BreedSlide<CoursingRecord>[] = []

  for (const [breedKey] of orderedBreeds) {
    const label = displayBreed(breedKey).primary || breedKey

    const spUnique = Array.from(speedByBreed.get(breedKey)?.values() ?? []).sort(
      (a, b) => Number(b.speed_km_h || 0) - Number(a.speed_km_h || 0),
    )
    speedSlides.push({
      breedKey,
      breedLabel: label,
      dogCount: spUnique.length,
      dogs: spUnique.slice(0, limitPerSlide).map((d, i) => ({ ...d, rank: i + 1 })),
    })

    const coUnique = Array.from(coursingByBreed.get(breedKey)?.values() ?? []).sort(
      (a, b) => Number(a.time_seconds || 0) - Number(b.time_seconds || 0),
    )
    coursingSlides.push({
      breedKey,
      breedLabel: label,
      dogCount: coUnique.length,
      dogs: coUnique.slice(0, limitPerSlide).map((d, i) => ({ ...d, rank: i + 1 })),
    })
  }

  return { speedSlides, coursingSlides }
}
