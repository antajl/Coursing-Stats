import { getBreedFciGroup, FCI_GROUPS } from '../../../lib/fciGroups'
import type { BreedHubDefinition } from '../../../lib/breed-hubs-data'
import type { BreedStatsData } from '../../../components/BreedCard/types'

export type StatsMap = Record<string, BreedStatsData>

export interface BreedsSummary {
  breedsCount: number
  dogsTotal: number
  startsTotal: number
  goldTotal: number
  bestSpeed: number
  bestSpeedBreedSlug?: string
}

export function summarizeBreeds(breeds: BreedHubDefinition[], statsMap: StatsMap): BreedsSummary {
  let dogsTotal = 0
  let startsTotal = 0
  let goldTotal = 0
  let bestSpeed = 0
  let bestSpeedBreedSlug: string | undefined

  for (const b of breeds) {
    const s = statsMap[b.slug]
    if (!s) continue
    dogsTotal += s.dogs
    startsTotal += s.starts
    goldTotal += s.gold
    if (s.maxSpeed > bestSpeed) {
      bestSpeed = s.maxSpeed
      bestSpeedBreedSlug = b.slug
    }
  }

  return {
    breedsCount: breeds.length,
    dogsTotal,
    startsTotal,
    goldTotal,
    bestSpeed,
    bestSpeedBreedSlug,
  }
}

export interface RankedBreed {
  slug: string
  nameRu: string
  value: number
}

export type BreedMetric = 'maxSpeed' | 'starts' | 'dogs' | 'gold'

export function topBreedsBy(
  breeds: BreedHubDefinition[],
  statsMap: StatsMap,
  metric: BreedMetric,
  limit = 10
): RankedBreed[] {
  const rows = breeds
    .map((b) => ({
      slug: b.slug,
      nameRu: b.nameRu,
      value: statsMap[b.slug]?.[metric] ?? 0,
    }))
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value)

  return rows.slice(0, limit)
}

export interface SpeedHistogramBin {
  label: string
  min: number
  max: number
}

export const SPEED_BINS: readonly SpeedHistogramBin[] = [
  { label: 'до 45', min: 0, max: 45 },
  { label: '45–50', min: 45, max: 50 },
  { label: '50–55', min: 50, max: 55 },
  { label: '55–60', min: 55, max: 60 },
  { label: '60–65', min: 60, max: 65 },
  { label: '65+', min: 65, max: 999 },
]

/** Рекордные скорости всех пород с данными — для гистограммы распределения. */
export function speedHistogramValues(breeds: BreedHubDefinition[], statsMap: StatsMap): number[] {
  return breeds
    .map((b) => statsMap[b.slug]?.maxSpeed ?? 0)
    .filter((v) => v > 0)
}

export interface BreedChampion {
  slug: string
  nameRu: string
  year: number
  dogName: string
  starts: number
}

/** Чемпионы последних сезонов: топ пород по забегам с их последним лидером. */
export function championsByBreed(
  breeds: BreedHubDefinition[],
  statsMap: StatsMap,
  limit = 8
): BreedChampion[] {
  return breeds
    .filter((b) => (statsMap[b.slug]?.starts ?? 0) > 0 && statsMap[b.slug]?.latestLeader?.dog_name)
    .map((b) => ({
      slug: b.slug,
      nameRu: b.nameRu,
      year: statsMap[b.slug].latestLeader!.year,
      dogName: statsMap[b.slug].latestLeader!.dog_name,
      starts: statsMap[b.slug].starts,
    }))
    .sort((a, b) => b.starts - a.starts)
    .slice(0, limit)
}

export interface FciGroupRow {
  group: number
  shortName: string
  breedsCount: number
  dogs: number
  starts: number
  bestSpeed: number
}

export function fciGroupBreakdown(
  breeds: BreedHubDefinition[],
  statsMap: StatsMap
): FciGroupRow[] {
  const rows = new Map<number, FciGroupRow>()

  for (const b of breeds) {
    const g = getBreedFciGroup(b.slug)
    const s = statsMap[b.slug]
    const row = rows.get(g) ?? {
      group: g,
      shortName: FCI_GROUPS[g]?.shortName ?? `Группа ${g}`,
      breedsCount: 0,
      dogs: 0,
      starts: 0,
      bestSpeed: 0,
    }
    row.breedsCount += 1
    row.dogs += s?.dogs ?? 0
    row.starts += s?.starts ?? 0
    if ((s?.maxSpeed ?? 0) > row.bestSpeed) row.bestSpeed = s?.maxSpeed ?? 0
    rows.set(g, row)
  }

  return [...rows.values()].sort((a, b) => {
    // Пороги вне классификации (группа 0) всегда в конце таблицы
    const aUnclassed = a.group === 0 ? 1 : 0
    const bUnclassed = b.group === 0 ? 1 : 0
    if (aUnclassed !== bUnclassed) return aUnclassed - bUnclassed
    return b.starts - a.starts || b.breedsCount - a.breedsCount
  })
}