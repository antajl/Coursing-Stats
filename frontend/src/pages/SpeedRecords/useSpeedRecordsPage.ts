import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { useSearchParams, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useSpeedRecords, useCoursingRecords } from '../../hooks/useStaticData'
import { getRecordYear, parseRecordHistory } from '../../lib/recordDates'
import { DEFAULT_ACTIVE_SEASON, resolveActiveSeason } from '../../lib/season'
import { resolveBreedParam } from '../../lib/breedMapping'
import { buildSexByDogMap, type SpeedRecordRow } from './stats/doninoStatsUtils'
import {
  buildDoninoDogIndex,
  extractBestCoursingRecords,
  extractBestSpeedRecords,
  extractUniqueBreeds,
  filterCoursingRecords,
  filterSpeedRecords,
} from './speedRecordsFilters'
import { useSpeedRecordsUrlSync } from './useSpeedRecordsUrlSync'

const EMPTY_RECORDS: Record<string, unknown>[] = []

function doninoRecordsFromQuery(
  result: { success: boolean; data?: unknown } | undefined,
): Record<string, unknown>[] {
  if (!result?.success || result.data == null) return EMPTY_RECORDS
  if (Array.isArray(result.data)) return result.data
  const wrapped = result.data as { records?: unknown }
  return Array.isArray(wrapped.records) ? wrapped.records : EMPTY_RECORDS
}

export function useSpeedRecordsPage() {
  const { year: routeYearParam } = useParams<{ year?: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const speedRecordsQuery = useSpeedRecords('', '', 10000, '', '')
  const coursingRecordsQuery = useCoursingRecords('', 10000, '', '')

  const [filterYears, setFilterYears] = useState<string[]>(() => {
    if (routeYearParam !== undefined) {
      return routeYearParam === 'all' ? [] : [routeYearParam]
    }
    const raw = searchParams.get('years') ?? searchParams.get('year')
    if (raw === null) return [DEFAULT_ACTIVE_SEASON]
    if (raw === '' || raw === 'all') return []
    return raw.split(',').filter(Boolean)
  })

  useEffect(() => {
    if (routeYearParam !== undefined) {
      const target = routeYearParam === 'all' ? [] : [routeYearParam]
      setFilterYears((prev) => (prev.join(',') !== target.join(',') ? target : prev))
    }
  }, [routeYearParam])

  const [filterBreeds, setFilterBreeds] = useState(() => {
    const raw = searchParams.get('breed') || searchParams.get('breeds')
    if (!raw) return []
    return raw
      .split(',')
      .map((b) => resolveBreedParam(b))
      .filter(Boolean)
  })

  const [filterSexes, setFilterSexes] = useState(() => {
    const raw = searchParams.get('sex') || searchParams.get('sexes')
    return raw ? raw.split(',') : []
  })

  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('search') || '')
  const [sortField] = useState<string>(() => {
    const raw = searchParams.get('sort')
    if (raw === 'speed_km_h' || raw === 'time_seconds' || raw === 'result') return 'result'
    if (raw === 'date') return 'date'
    if (raw === 'name') return 'name'
    return 'result'
  })
  const [sortDirection] = useState<string>(() => {
    const raw = searchParams.get('dir')
    if (raw === 'asc' || raw === 'desc') return raw
    return 'desc'
  })

  const speedRecordsData = useMemo(
    () => doninoRecordsFromQuery(speedRecordsQuery.data),
    [speedRecordsQuery.data],
  )
  const coursingRecordsData = useMemo(
    () => doninoRecordsFromQuery(coursingRecordsQuery.data),
    [coursingRecordsQuery.data],
  )

  const sexByDog = useMemo(
    () => buildSexByDogMap(speedRecordsData as unknown as SpeedRecordRow[]),
    [speedRecordsData],
  )

  const coursingRecords = useMemo(
    () =>
      coursingRecordsData.map((record) => ({
        ...record,
        history: parseRecordHistory(record.history),
        sex: (record.sex as string) || sexByDog.get(`${record.name}_${record.breed}`) || '',
      })),
    [coursingRecordsData, sexByDog],
  )

  const speedRecordsWithHistory = useMemo(
    () =>
      speedRecordsData.map((record) => ({
        ...record,
        history: parseRecordHistory(record.history),
      })),
    [speedRecordsData],
  )

  const bestCoursingRecords = useMemo(
    () => extractBestCoursingRecords(coursingRecords),
    [coursingRecords],
  )

  const bestSpeedRecords = useMemo(
    () => extractBestSpeedRecords(speedRecordsWithHistory),
    [speedRecordsWithHistory],
  )

  const loading = speedRecordsQuery.isLoading || coursingRecordsQuery.isLoading
  const error = speedRecordsQuery.error || coursingRecordsQuery.error
  const dropdownRef = useRef<HTMLDivElement>(null)

  const filteredRecords = useMemo(
    () =>
      filterSpeedRecords(bestSpeedRecords, {
        filterYears,
        filterBreeds,
        filterSexes,
        searchQuery,
        sortField,
        sortDirection,
      }),
    [bestSpeedRecords, filterYears, filterBreeds, filterSexes, searchQuery, sortField, sortDirection],
  )

  const filteredCoursingRecords = useMemo(
    () =>
      filterCoursingRecords(bestCoursingRecords, {
        filterYears,
        filterBreeds,
        searchQuery,
        sortField,
        sortDirection,
      }),
    [bestCoursingRecords, filterYears, filterBreeds, searchQuery, sortField, sortDirection],
  )

  const toggleFilter = useCallback((type: string, value: string) => {
    if (type === 'year') {
      setFilterYears((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]))
    } else if (type === 'breed') {
      setFilterBreeds((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]))
    } else if (type === 'sex') {
      setFilterSexes((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]))
    }
  }, [])

  const onYearChange = useCallback(
    (year: string) => {
      setFilterYears(year ? [year] : [])
      if (location.pathname.startsWith('/speed-records')) {
        const targetSlug = year === '' ? 'all' : year
        const nextParams = new URLSearchParams(searchParams)
        nextParams.delete('year')
        nextParams.delete('years')
        const qs = nextParams.toString()
        navigate(`/speed-records/${targetSlug}/${qs ? '?' + qs : ''}`)
      }
    },
    [location.pathname, navigate, searchParams],
  )

  const onBreedChange = useCallback((breed: string) => {
    setFilterBreeds(breed ? [breed] : [])
  }, [])

  const years = useMemo(() => {
    const set = new Set<string>()
    for (const r of bestSpeedRecords) {
      const y = String(getRecordYear(r.date))
      if (y) set.add(y)
    }
    for (const r of bestCoursingRecords) {
      const y = String(getRecordYear(r.date))
      if (y) set.add(y)
    }
    return [...set].sort().reverse()
  }, [bestSpeedRecords, bestCoursingRecords])

  const activeSeason = useMemo(() => resolveActiveSeason(years), [years])

  const hasUrlYear =
    routeYearParam !== undefined ||
    (searchParams.get('years') ?? searchParams.get('year')) !== null
  useEffect(() => {
    if (!hasUrlYear && years.length > 0) {
      const resolved = resolveActiveSeason(years)
      setFilterYears((prev) =>
        prev.length === 1 && prev[0] === DEFAULT_ACTIVE_SEASON ? [resolved] : prev,
      )
    }
  }, [hasUrlYear, years])

  useSpeedRecordsUrlSync({
    pathname: location.pathname,
    routeYearParam,
    searchParams,
    setSearchParams,
    activeSeason,
    filterYears,
    setFilterYears,
    filterBreeds,
    setFilterBreeds,
    filterSexes,
    setFilterSexes,
    searchQuery,
    sortField,
    sortDirection,
  })

  const breeds = useMemo(
    () => extractUniqueBreeds(bestSpeedRecords, bestCoursingRecords),
    [bestSpeedRecords, bestCoursingRecords],
  )

  const sexes = useMemo(
    () => [...new Set(bestSpeedRecords.map((r) => r.sex) as string[])].sort(),
    [bestSpeedRecords],
  )

  const dogIndex = useMemo(
    () => buildDoninoDogIndex(bestSpeedRecords, bestCoursingRecords),
    [bestSpeedRecords, bestCoursingRecords],
  )

  return {
    searchQuery,
    setSearchQuery,
    filterYears,
    onYearChange,
    currentSeason: activeSeason,
    filterBreeds,
    onBreedChange,
    filterSexes,
    sortField,
    sortDirection,
    dropdownRef,
    filteredRecords,
    filteredCoursingRecords,
    loading,
    error,
    toggleFilter,
    years,
    breeds,
    sexes,
    dogIndex,
  }
}
