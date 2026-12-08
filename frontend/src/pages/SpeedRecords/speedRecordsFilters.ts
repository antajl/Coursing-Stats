import { formatRecordDate, getRecordYear } from '../../lib/recordDates'
import { matchesBreedFilter, matchesBreedSearch } from '../../lib/breedMapping'
import { matchesDog } from '../../lib/searchEngine'
import { computeDoninoDeltas } from './doninoRankDelta'
import {
  buildDoninoDogIndex,
  compareRecordsByField,
  extractUniqueBreeds,
  matchesSexSearch,
} from './speedRecordsFilterHelpers'

export { buildDoninoDogIndex, extractUniqueBreeds }

export interface SpeedFilterOptions {
  filterYears: string[]
  filterBreeds: string[]
  filterSexes: string[]
  searchQuery: string
  sortField: string
  sortDirection: string
  filterMinSpeed?: string
  filterMaxSpeed?: string
}

export interface CoursingFilterOptions {
  filterYears: string[]
  filterBreeds: string[]
  searchQuery: string
  sortField: string
  sortDirection: string
  filterMinTime?: string
  filterMaxTime?: string
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function extractBestSpeedRecords(records: any[]) {
  const result: any[] = []
  const seenSpeedKeys = new Set<string>()
  const sorted = [...records].sort((a, b) => Number(b.speed_km_h) - Number(a.speed_km_h))

  for (const record of sorted) {
    const key = `${record.name}_${record.breed}`
    if (!seenSpeedKeys.has(key)) {
      seenSpeedKeys.add(key)
      result.push(record)
    }
  }

  return result
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function extractBestCoursingRecords(records: any[]) {
  const result: any[] = []
  const seenKeys = new Set<string>()
  const sorted = [...records].sort((a, b) => Number(a.time_seconds) - Number(b.time_seconds))

  for (const record of sorted) {
    const key = `${record.name}_${record.breed}`
    if (!seenKeys.has(key)) {
      seenKeys.add(key)
      result.push(record)
    }
  }

  return result
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function filterSpeedRecords(baseRecords: any[], options: SpeedFilterOptions) {
  const {
    filterYears,
    filterBreeds,
    filterSexes,
    searchQuery,
    sortField,
    sortDirection,
    filterMinSpeed,
    filterMaxSpeed,
  } = options

  let filtered = baseRecords

  if (filterYears.length > 0) {
    filtered = filtered
      .map((record) => {
        const allRuns = [
          {
            speed_km_h: Number(record.speed_km_h),
            date: record.date,
            track_type: record.track_type,
            screenshot_url: record.screenshot_url,
          },
          ...(Array.isArray(record.history) ? record.history : []).map((h: any) => ({
            speed_km_h: Number(h.speed_km_h),
            date: h.date,
            track_type: h.track_type,
            screenshot_url: h.screenshot_url,
          })),
        ]
        const matchingRuns = allRuns.filter((run) => {
          const y = getRecordYear(run.date)
          return y != null && filterYears.includes(String(y))
        })
        if (matchingRuns.length === 0) return null
        matchingRuns.sort(
          (a, b) => b.speed_km_h - a.speed_km_h || String(b.date || '').localeCompare(String(a.date || ''))
        )
        const best = matchingRuns[0]
        const history = matchingRuns
          .slice(1)
          .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')))
        return {
          ...record,
          speed_km_h: best.speed_km_h,
          date: best.date,
          track_type: best.track_type,
          screenshot_url: best.screenshot_url,
          history,
        }
      })
      .filter((r): r is (typeof baseRecords)[number] => r !== null)
  }

  if (filterBreeds.length > 0) {
    filtered = filtered.filter((record) =>
      filterBreeds.some((fb) => matchesBreedFilter(record.breed, fb))
    )
  }

  if (filterSexes.length > 0) {
    filtered = filtered.filter((record) => filterSexes.includes(record.sex))
  }

  if (searchQuery) {
    const searchLower = searchQuery.toLowerCase()
    filtered = filtered.filter((record) => {
      const nameMatch = matchesDog(
        {
          name: record.name,
          aliases: (record as { aliases?: string[] }).aliases,
        },
        searchQuery
      )
      const breedMatch = matchesBreedSearch(record.breed, searchQuery)
      const sexMatch = matchesSexSearch(record.sex, searchLower)

      const speedMatch = record.speed_km_h.toString().includes(searchQuery)
      const formattedDate = formatRecordDate(record.date)
      const dateMatch = formattedDate.includes(searchQuery) || String(record.date).includes(searchQuery)

      return nameMatch || breedMatch || sexMatch || speedMatch || dateMatch
    })
  }

  if (filterMinSpeed) {
    const min = parseFloat(filterMinSpeed)
    if (!Number.isNaN(min)) filtered = filtered.filter((r) => r.speed_km_h >= min)
  }
  if (filterMaxSpeed) {
    const max = parseFloat(filterMaxSpeed)
    if (!Number.isNaN(max)) filtered = filtered.filter((r) => r.speed_km_h <= max)
  }

  const sorted = [...filtered].sort((a, b) =>
    compareRecordsByField(a, b, sortField, sortDirection, (r) => r.speed_km_h, 'higher-is-better')
  )

  const isResultLeaderboard = sortField === 'result' && sortDirection === 'desc'
  const deltas = isResultLeaderboard ? computeDoninoDeltas(sorted, 'speed') : null
  return sorted.map((record, index) => {
    const key = `${record.name}::${record.breed}`
    return {
      ...record,
      rank: isResultLeaderboard ? index + 1 : undefined,
      delta: deltas ? deltas.get(key) : undefined,
    }
  })
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function filterCoursingRecords(baseRecords: any[], options: CoursingFilterOptions) {
  const {
    filterYears,
    filterBreeds,
    searchQuery,
    sortField,
    sortDirection,
    filterMinTime,
    filterMaxTime,
  } = options

  let filtered = baseRecords

  if (filterYears.length > 0) {
    filtered = filtered
      .map((record) => {
        const allRuns = [
          { time_seconds: Number(record.time_seconds), date: record.date },
          ...(Array.isArray(record.history) ? record.history : []).map((h: any) => ({
            time_seconds: Number(h.time_seconds),
            date: h.date,
          })),
        ]
        const matchingRuns = allRuns.filter((run) => {
          const y = getRecordYear(run.date)
          return y != null && filterYears.includes(String(y))
        })
        if (matchingRuns.length === 0) return null
        matchingRuns.sort(
          (a, b) => a.time_seconds - b.time_seconds || String(b.date || '').localeCompare(String(a.date || ''))
        )
        const best = matchingRuns[0]
        const history = matchingRuns
          .slice(1)
          .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')))
        return {
          ...record,
          time_seconds: best.time_seconds,
          date: best.date,
          history,
        }
      })
      .filter((r): r is (typeof baseRecords)[number] => r !== null)
  }

  if (filterBreeds.length > 0) {
    filtered = filtered.filter((record) =>
      filterBreeds.some((fb) => matchesBreedFilter(record.breed, fb))
    )
  }

  if (searchQuery) {
    const searchLower = searchQuery.toLowerCase()
    const normalizedTimeNeedle = searchQuery.replace(',', '.')
    filtered = filtered.filter((record) => {
      const nameMatch = matchesDog(
        {
          name: record.name,
          aliases: (record as { aliases?: string[] }).aliases,
        },
        searchQuery
      )
      const breedMatch = matchesBreedSearch(record.breed, searchQuery)
      const sexMatch = matchesSexSearch(record.sex, searchLower)
      const timeDot = Number(record.time_seconds).toFixed(2)
      const timeMatch =
        String(record.time_seconds).includes(normalizedTimeNeedle) ||
        timeDot.includes(normalizedTimeNeedle)
      const formattedDate = formatRecordDate(record.date)
      const dateMatch = formattedDate.includes(searchQuery) || String(record.date).includes(searchQuery)

      return nameMatch || breedMatch || sexMatch || timeMatch || dateMatch
    })
  }

  if (filterMinTime) {
    const min = parseFloat(filterMinTime)
    if (!Number.isNaN(min)) filtered = filtered.filter((r) => r.time_seconds >= min)
  }
  if (filterMaxTime) {
    const max = parseFloat(filterMaxTime)
    if (!Number.isNaN(max)) filtered = filtered.filter((r) => r.time_seconds <= max)
  }

  const sorted = [...filtered].sort((a, b) =>
    compareRecordsByField(a, b, sortField, sortDirection, (r) => r.time_seconds, 'lower-is-better')
  )

  const isResultLeaderboard = sortField === 'result' && sortDirection === 'desc'
  const deltas = isResultLeaderboard ? computeDoninoDeltas(sorted, 'coursing') : null
  return sorted.map((record, index) => {
    const key = `${record.name}::${record.breed}`
    return {
      ...record,
      rank: isResultLeaderboard ? index + 1 : undefined,
      delta: deltas ? deltas.get(key) : undefined,
    }
  })
}
