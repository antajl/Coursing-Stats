import { canonicalBreed, displayBreed } from '../../../lib/breedMapping'
import { computeBreedDeltas } from '../../TopDogs/filterUtils'

/** Породы без смысла для ротации «популярных» на главной. */
const SKIP_BREEDS = new Set([
  'БЕЗ ПОРОДЫ',
  'МЕТИС',
  'НЕИЗВЕСТНО',
  'UNKNOWN',
  '',
])

export type BreedSlide<T> = {
  breedKey: string
  breedLabel: string
  dogCount: number
  dogs: T[]
}

/** @deprecated alias — competition slides */
export type BreedRankingSlide = BreedSlide<import('../../TopDogs/mergeCombinedRanking').CombinedRankingDog>

function breedKeyOf(breed: string | undefined | null): string {
  return canonicalBreed(breed || '') || (breed || '').trim().toUpperCase()
}

/**
 * Top N breeds by dog count; each slide keeps source order (already ranked)
 * and re-assigns display rank 1..k and breed-specific rank delta when `assignRank` is true.
 */
export function buildTopBreedSlidesFromRows<
  T extends {
    breed?: string
    rank?: number
    rank_delta?: number | 'NEW' | null
    rank_delta_breed?: number | 'NEW' | null
    dog_id?: number
    id?: number
  }
>(
  rows: T[],
  topBreeds = 5,
  dogsPerSlide = 3,
  assignRank = true,
): BreedSlide<T>[] {
  const counts = new Map<string, number>()
  for (const row of rows) {
    const key = breedKeyOf(row.breed)
    if (!key || SKIP_BREEDS.has(key)) continue
    counts.set(key, (counts.get(key) || 0) + 1)
  }

  const rankedBreeds = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ru'))
    .slice(0, topBreeds)

  return rankedBreeds
    .map(([breedKey, dogCount]) => {
      const breedDeltas = assignRank ? computeBreedDeltas(rows, breedKey) : null
      const dogs = rows
        .filter((row) => breedKeyOf(row.breed) === breedKey)
        .slice(0, dogsPerSlide)
        .map((row, i) => {
          if (!assignRank) return row
          const id = row.dog_id ?? row.id
          const breedDelta =
            id != null && breedDeltas?.has(id)
              ? breedDeltas.get(id)
              : (row.rank_delta_breed ?? null)

          return {
            ...row,
            rank: i + 1,
            rank_delta: breedDelta,
          }
        })

      return {
        breedKey,
        breedLabel: displayBreed(breedKey).primary || breedKey,
        dogCount,
        dogs,
      }
    })
    .filter((slide) => slide.dogs.length > 0)
}

/** Competition combined ranking → top breed slides. */
export function buildTopBreedSlides<
  T extends {
    breed?: string
    rank?: number
    rank_delta?: number | 'NEW' | null
    rank_delta_breed?: number | 'NEW' | null
    dog_id?: number
    id?: number
  }
>(
  combined: T[],
  topBreeds = 5,
  dogsPerSlide = 3,
): BreedSlide<T>[] {
  return buildTopBreedSlidesFromRows(combined, topBreeds, dogsPerSlide, true)
}

export type PairedBreedSlides<L, R> = {
  breedKeys: string[]
  leftSlides: BreedSlide<L>[]
  rightSlides: BreedSlide<R>[]
}

type PairedRowBase = {
  breed?: string
  rank?: number
  rank_delta?: number | 'NEW' | null
  rank_delta_breed?: number | 'NEW' | null
  dog_id?: number
  id?: number
}

/**
 * Builds synchronized left/right breed slides ordered by total unique dogs across both columns.
 * Breeds with fewer than `minUniqueDogs` are omitted; if one column has 0 dogs for a breed,
 * an empty slide (`dogs: []`, `dogCount: 0`) is emitted so the UI can render a clean placeholder.
 */
export function buildPairedBreedSlides<L extends PairedRowBase, R extends PairedRowBase>(
  leftRows: L[],
  rightRows: R[],
  options: {
    minUniqueDogs?: number
    dogsPerSlide?: number
    maxBreeds?: number
    assignRank?: boolean
    popularityBonusCounts?: Map<string, number>
  } = {},
): PairedBreedSlides<L, R> {
  const {
    minUniqueDogs = 3,
    dogsPerSlide = 3,
    maxBreeds,
    assignRank = true,
    popularityBonusCounts,
  } = options

  const breedStats = new Map<
    string,
    { uniqueIds: Set<string>; leftCount: number; rightCount: number }
  >()

  const addRows = (rows: PairedRowBase[], side: 'left' | 'right') => {
    rows.forEach((row, idx) => {
      const key = breedKeyOf(row.breed)
      if (!key || SKIP_BREEDS.has(key)) return
      let entry = breedStats.get(key)
      if (!entry) {
        entry = { uniqueIds: new Set(), leftCount: 0, rightCount: 0 }
        breedStats.set(key, entry)
      }
      const id = row.dog_id ?? row.id ?? `${side}-${idx}`
      entry.uniqueIds.add(String(id))
      if (side === 'left') entry.leftCount += 1
      else entry.rightCount += 1
    })
  }

  addRows(leftRows, 'left')
  addRows(rightRows, 'right')

  let rankedBreeds = [...breedStats.entries()]
    .filter(([, stat]) => stat.uniqueIds.size >= minUniqueDogs)
    .sort((a, b) => {
      const scoreA = a[1].uniqueIds.size + (popularityBonusCounts?.get(a[0]) ?? 0)
      const scoreB = b[1].uniqueIds.size + (popularityBonusCounts?.get(b[0]) ?? 0)
      return scoreB - scoreA || a[0].localeCompare(b[0], 'ru')
    })

  if (maxBreeds != null && maxBreeds > 0) {
    rankedBreeds = rankedBreeds.slice(0, maxBreeds)
  }

  const buildSideSlide = <T extends PairedRowBase>(
    rows: T[],
    breedKey: string,
    dogCount: number,
  ): BreedSlide<T> => {
    const breedDeltas = assignRank ? computeBreedDeltas(rows, breedKey) : null
    const dogs = rows
      .filter((row) => breedKeyOf(row.breed) === breedKey)
      .slice(0, dogsPerSlide)
      .map((row, i) => {
        if (!assignRank) return row
        const id = row.dog_id ?? row.id
        const breedDelta =
          id != null && breedDeltas?.has(id)
            ? breedDeltas.get(id)
            : (row.rank_delta_breed ?? null)
        return {
          ...row,
          rank: i + 1,
          rank_delta: breedDelta,
        }
      })

    return {
      breedKey,
      breedLabel: displayBreed(breedKey).primary || breedKey,
      dogCount,
      dogs,
    }
  }

  const breedKeys: string[] = []
  const leftSlides: BreedSlide<L>[] = []
  const rightSlides: BreedSlide<R>[] = []

  for (const [breedKey, stat] of rankedBreeds) {
    breedKeys.push(breedKey)
    leftSlides.push(buildSideSlide(leftRows, breedKey, stat.leftCount))
    rightSlides.push(buildSideSlide(rightRows, breedKey, stat.rightCount))
  }

  return { breedKeys, leftSlides, rightSlides }
}
