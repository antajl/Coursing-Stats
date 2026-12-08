import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { useSearchParams, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import SkeletonLoader from '../../components/SkeletonLoader'
import { getShowDogRanking, getShowDogRankingPage0 } from '../../lib/staticData'
import { queryGlobalSearchShards } from '../../components/nav/searchShardClient'
import {
  compareShowDogs,
  compareShowDogsMonoTieBreak,
  showMonoRankScoreForCategory,
  type ShowMonoAgeCategory,
} from '../../../../backend/lib/show-award-ranking'
import ShowRankingFilters from './ShowRankingFilters'
import ShowRankingColumns, { type RankedShowDog } from './ShowRankingColumns'
import type { ShowDogCardData } from './ShowDogCard'
import { useDebounce } from '../../hooks/useDebounce'
import { dogNameSearchText, dogQuerySearchTokens } from '../../lib/dogName'
import { canonicalBreed, breedAliasKey, breedToSlug, resolveBreedParam, OFFICIAL_BREEDS_SET } from '../../lib/breedMapping'
import { initialSeasonYearFilter, resolveActiveSeason } from '../../lib/season'
import { matchesSexFilter } from '../TopDogs/filterUtils'

const SHOW_RANKING_YEARS = [
  '2026',
  '2025',
  '2024',
  '2023',
  '2022',
  '2021',
  '2020',
  '2019',
  '2018',
  '2017',
] as const

const SHOW_ACTIVE_SEASON = resolveActiveSeason(SHOW_RANKING_YEARS)

export type ShowRankingProps = {
  urlYear?: string
}

function filterShowDogs(
  dogs: RankedShowDog[],
  filterBreed: string,
  filterSex: string,
  debouncedSearchQuery: string,
): RankedShowDog[] {
  if (dogs.length === 0) return []

  const targetBreedKey = filterBreed ? breedAliasKey(canonicalBreed(filterBreed)) : ''
  const searchTokens = debouncedSearchQuery ? dogQuerySearchTokens(debouncedSearchQuery) : []
  const searchLower = debouncedSearchQuery ? debouncedSearchQuery.toLowerCase() : ''

  const hasBreed = Boolean(targetBreedKey)
  const hasSearch = searchTokens.length > 0
  const hasSex = Boolean(filterSex)

  if (!hasBreed && !hasSearch && !hasSex) {
    return dogs
  }

  const filtered = dogs.filter((dog) => {
    if (hasBreed) {
      if (!dog.breed) return false
      if (breedAliasKey(canonicalBreed(dog.breed)) !== targetBreedKey) return false
    }
    if (hasSex) {
      if (!matchesSexFilter(dog.sex, filterSex)) return false
    }
    if (hasSearch) {
      const haystack = dogNameSearchText(dog.name_lat, dog.name_ru)
      const nameMatch = searchTokens.some((token) => haystack.includes(token))
      const breedMatch = dog.breed.toLowerCase().includes(searchLower)
      if (!nameMatch && !breedMatch) return false
    }
    return true
  })

  return filtered.map((dog, i) => ({
    ...dog,
    overall_rank: dog.overall_rank ?? dog.rank,
    rank: i + 1,
  }))
}

export default function ShowRanking({ urlYear }: ShowRankingProps = {}) {
  const { year: routeYearParam } = useParams<{ year?: string }>()
  const routeYear = urlYear ?? routeYearParam
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('search') || '')
  const [filterYear, setFilterYear] = useState(() => {
    if (routeYear !== undefined) {
      return routeYear === 'all' ? '' : routeYear
    }
    return initialSeasonYearFilter(searchParams, SHOW_ACTIVE_SEASON)
  })

  useEffect(() => {
    if (routeYear !== undefined) {
      const target = routeYear === 'all' ? '' : routeYear
      setFilterYear((prev) => (prev !== target ? target : prev))
    }
  }, [routeYear])

  const [filterBreed, setFilterBreed] = useState(() => resolveBreedParam(searchParams.get('breed')))
  const [filterSex, setFilterSex] = useState(() => searchParams.get('sex') || '')
  const [monoAgeCategory, setMonoAgeCategory] = useState<ShowMonoAgeCategory>(() => {
    const ageParam = searchParams.get('mono_age')
    return ageParam === 'adult' || ageParam === 'junior' || ageParam === 'veteran' ? ageParam : 'all'
  })
  const [selectedMobileColumn, setSelectedMobileColumn] = useState<'general' | 'mono' | null>(() => {
    const colParam = searchParams.get('scope') || searchParams.get('col')
    return colParam === 'mono' || colParam === 'general' ? colParam : null
  })

  useEffect(() => {
    const colParam = searchParams.get('scope') || searchParams.get('col')
    if (colParam === 'mono' || colParam === 'general') {
      setSelectedMobileColumn(colParam)
    }
  }, [searchParams])

  useEffect(() => {
    const ageParam = searchParams.get('mono_age')
    const target = ageParam === 'adult' || ageParam === 'junior' || ageParam === 'veteran' ? ageParam : 'all'
    setMonoAgeCategory((prev) => (prev !== target ? target : prev))
  }, [searchParams])

  const [allowFullLoad, setAllowFullLoad] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  // Debounce only text typing in search input (never debounce clicks on breed/group/award pills)
  const debouncedSearchQuery = useDebounce(searchQuery, 250)

  const rankingYear = filterYear

  const {
    data: page0Data,
    isLoading: isPage0Loading,
    isFetched: isPage0Fetched,
    isError: isPage0Error,
  } = useQuery({
    queryKey: ['showDogRankingPage0', rankingYear],
    queryFn: () => getShowDogRankingPage0(rankingYear),
    staleTime: 5 * 60 * 1000,
    enabled: typeof rankingYear === 'string',
  })

  const page0Failed =
    isPage0Fetched && (!page0Data?.success || !page0Data.data || isPage0Error)

  // Reset allowFullLoad only when year changes
  useEffect(() => {
    setAllowFullLoad(false)
  }, [rankingYear])

  // Full season/all-time fetch: start only on filters, page0 failure, or scroll past page0
  useEffect(() => {
    const hasActiveFilters =
      Boolean(searchQuery.trim()) ||
      Boolean(filterBreed) ||
      Boolean(filterSex) ||
      monoAgeCategory !== 'all'

    if (hasActiveFilters || page0Failed) {
      setAllowFullLoad(true)
    }
  }, [page0Failed, searchQuery, filterBreed, filterSex, monoAgeCategory])

  const {
    data: rankingData,
    isFetched: isRankingFetched,
    isFetching: isRankingFetching,
    error: rankingError,
  } = useQuery({
    queryKey: ['showDogRanking', rankingYear],
    queryFn: () => getShowDogRanking(rankingYear),
    staleTime: 5 * 60 * 1000,
    enabled: allowFullLoad,
  })

  const isFullLoaded = Boolean(rankingData?.success && rankingData.data)

  const trimmedSearch = debouncedSearchQuery.trim()
  const useShardSearch = trimmedSearch.length >= 3 && !rankingData?.success
  const { data: shardSearchData } = useQuery({
    queryKey: ['showRankingShardSearch', trimmedSearch],
    queryFn: () => queryGlobalSearchShards(trimmedSearch),
    staleTime: 5 * 60 * 1000,
    enabled: useShardSearch,
  })

  // Synchronous memoized allDogs: zero delay, instant 256-shard fallback while full season JSON downloads
  const allDogs = useMemo<ShowDogCardData[]>(() => {
    if (rankingData?.success && rankingData.data) {
      return rankingData.data
    }
    const baseDogs: ShowDogCardData[] =
      page0Data?.success && page0Data.data ? page0Data.data : []

    if (!useShardSearch || !shardSearchData?.dogs?.length) {
      return baseDogs
    }

    const seen = new Set(baseDogs.map((d) => String(d.id)))
    const extra: ShowDogCardData[] = []
    for (const hit of shardSearchData.dogs) {
      if ((hit.kind !== 'x' && hit.kind !== 'b') || seen.has(hit.id)) continue
      seen.add(hit.id)
      extra.push({
        id: hit.id,
        name_lat: hit.namePrimary,
        name_ru: hit.nameSecondary,
        breed: hit.breedOrMeta,
        sex: '',
        total_shows: hit.weight,
        rank_score: 0,
        titles: {} as ShowDogCardData['titles'],
      })
    }
    return extra.length > 0 ? [...baseDogs, ...extra] : baseDogs
  }, [rankingData, page0Data, useShardSearch, shardSearchData])

  // Synchronize state with URL search params
  const isFirstRender = useRef(true)
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }

    if (!location.pathname.startsWith('/shows/ranking')) {
      return
    }

    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        let changed = false

        // Scope / Mobile column
        const currentScope = next.get('scope') || ''
        if (selectedMobileColumn === 'mono' && currentScope !== 'mono') {
          next.set('scope', 'mono')
          changed = true
        } else if (selectedMobileColumn !== 'mono' && currentScope === 'mono') {
          next.delete('scope')
          changed = true
        }

        // Mono age category
        const currentMonoAge = next.get('mono_age') || 'all'
        if (monoAgeCategory !== 'all' && currentMonoAge !== monoAgeCategory) {
          next.set('mono_age', monoAgeCategory)
          changed = true
        } else if (monoAgeCategory === 'all' && currentMonoAge !== 'all') {
          next.delete('mono_age')
          changed = true
        }

        // Breed
        const targetBreedSlug = breedToSlug(filterBreed)
        const currentBreed = next.get('breed') || ''
        if (targetBreedSlug !== currentBreed) {
          if (targetBreedSlug) next.set('breed', targetBreedSlug)
          else next.delete('breed')
          changed = true
        }

        // Sex
        const currentSex = next.get('sex') || ''
        if (filterSex !== currentSex) {
          if (filterSex) next.set('sex', filterSex)
          else next.delete('sex')
          changed = true
        }

        // Year
        if (next.has('year')) {
          next.delete('year')
          changed = true
        }

        // Search query
        const trimmedSearch = searchQuery.trim()
        const currentSearch = next.get('search') || ''
        if (trimmedSearch !== currentSearch) {
          if (trimmedSearch) next.set('search', trimmedSearch)
          else next.delete('search')
          changed = true
        }

        return changed ? next : prev
      },
      { replace: true },
    )
  }, [selectedMobileColumn, monoAgeCategory, filterBreed, filterSex, searchQuery, setSearchParams, location.pathname])

  // Respond to browser back/forward navigation
  useEffect(() => {
    const breedFromUrl = resolveBreedParam(searchParams.get('breed'))
    if (breedFromUrl !== filterBreed) {
      setFilterBreed(breedFromUrl)
    }

    const sexFromUrl = searchParams.get('sex') || ''
    if (sexFromUrl !== filterSex) {
      setFilterSex(sexFromUrl)
    }

    if (routeYear === undefined) {
      const yearFromUrl = searchParams.get('year')
      if (yearFromUrl !== null) {
        const targetYear = yearFromUrl === 'all' ? '' : yearFromUrl
        if (targetYear !== filterYear) {
          setFilterYear(targetYear)
        }
      }
    }

    const searchFromUrl = searchParams.get('search') || ''
    if (searchFromUrl !== searchQuery) {
      setSearchQuery(searchFromUrl)
    }
  }, [searchParams, routeYear])

  // Single-pass computation of unique breeds and compact dogIndex (uses precomputed page0.breeds when available)
  const { breeds, dogIndex } = useMemo(() => {
    const counts = new Map<string, number>()
    if (!isFullLoaded && page0Data?.success && page0Data.breeds) {
      for (let i = 0; i < page0Data.breeds.length; i++) {
        const [rawBreed, count] = page0Data.breeds[i]
        const b = canonicalBreed(rawBreed)
        if (b && OFFICIAL_BREEDS_SET.has(b)) {
          counts.set(b, (counts.get(b) || 0) + count)
        }
      }
    } else {
      for (let i = 0; i < allDogs.length; i++) {
        const b = canonicalBreed(allDogs[i].breed)
        if (b && OFFICIAL_BREEDS_SET.has(b)) {
          counts.set(b, (counts.get(b) || 0) + 1)
        }
      }
    }
    const idx: import('../../lib/competingBreeds').DogsIndexEntry[] = []
    const breedList: string[] = []
    for (const [breed, count] of counts.entries()) {
      idx.push({ breed, competition_count: count, dog_count: count })
      breedList.push(breed)
    }
    breedList.sort((a, b) => {
      const diff = (counts.get(b) || 0) - (counts.get(a) || 0)
      if (diff !== 0) return diff
      return a.localeCompare(b, 'ru')
    })
    return { breeds: breedList, dogIndex: idx }
  }, [isFullLoaded, page0Data, allDogs])

  const years = Array.from(
    new Set(['2017', '2018', '2019', '2021', '2022', '2023', '2024', '2025', '2026']),
  ).sort((a, b) => Number(b) - Number(a))

  // 1. Общий рейтинг РКФ
  const rankedGeneralDogs = useMemo<RankedShowDog[]>(() => {
    if (allDogs.length > 0 && typeof allDogs[0].rank === 'number') {
      return allDogs as RankedShowDog[]
    }
    return [...allDogs]
      .sort(compareShowDogs)
      .map((dog, i) => ({ ...dog, rank: i + 1 }))
  }, [allDogs])

  // 2. Монопородный рейтинг НКП (без всепородных BIG/BIS) с поддержкой возрастных лиг
  const rankedMonoDogs = useMemo<RankedShowDog[]>(() => {
    if (
      !isFullLoaded &&
      monoAgeCategory === 'all' &&
      page0Data?.success &&
      page0Data.monoDogs &&
      !(useShardSearch && shardSearchData?.dogs?.length)
    ) {
      return page0Data.monoDogs as RankedShowDog[]
    }
    const scored: Array<ShowDogCardData & { rank_score: number; rank: number }> = []
    for (let i = 0; i < allDogs.length; i++) {
      const dog = allDogs[i]
      const score = showMonoRankScoreForCategory(dog.titles, monoAgeCategory)
      if (score > 0) {
        scored.push({ ...dog, rank_score: score, rank: 0 })
      }
    }
    scored.sort((a, b) => {
      if (b.rank_score !== a.rank_score) return b.rank_score - a.rank_score
      return compareShowDogsMonoTieBreak(a, b, monoAgeCategory)
    })
    for (let i = 0; i < scored.length; i++) {
      scored[i].rank = i + 1
    }
    return scored
  }, [isFullLoaded, monoAgeCategory, page0Data, useShardSearch, shardSearchData, allDogs])

  const filteredGeneralDogs = useMemo(
    () => filterShowDogs(rankedGeneralDogs, filterBreed, filterSex, debouncedSearchQuery),
    [rankedGeneralDogs, filterBreed, filterSex, debouncedSearchQuery],
  )

  const filteredMonoDogs = useMemo(
    () => filterShowDogs(rankedMonoDogs, filterBreed, filterSex, debouncedSearchQuery),
    [rankedMonoDogs, filterBreed, filterSex, debouncedSearchQuery],
  )

  const isAllTimeWithoutSearch = rankingYear === '' && !debouncedSearchQuery.trim()

  const displayedGeneralDogs = useMemo(
    () => (isAllTimeWithoutSearch ? filteredGeneralDogs.slice(0, 100) : filteredGeneralDogs),
    [isAllTimeWithoutSearch, filteredGeneralDogs],
  )

  const displayedMonoDogs = useMemo(
    () => (isAllTimeWithoutSearch ? filteredMonoDogs.slice(0, 100) : filteredMonoDogs),
    [isAllTimeWithoutSearch, filteredMonoDogs],
  )

  const activeMobileColumn =
    selectedMobileColumn ??
    (displayedGeneralDogs.length === 0 && displayedMonoDogs.length > 0 ? 'mono' : 'general')

  const handleYearChange = useCallback((newYear: string) => {
    setFilterYear(newYear)
    const targetSlug = newYear === '' ? 'all' : newYear
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('year')
    const qs = nextParams.toString()
    navigate(`/shows/ranking/${targetSlug}/${qs ? '?' + qs : ''}`)
  }, [navigate, searchParams])

  const handleResetFilters = useCallback(() => {
    setFilterYear(SHOW_ACTIVE_SEASON)
    setFilterBreed('')
    setFilterSex('')
    setSelectedMobileColumn(null)
    setSearchQuery('')
    navigate(`/shows/ranking/${SHOW_ACTIVE_SEASON}/`)
  }, [navigate])

  const handleNearListEnd = useCallback(() => {
    setAllowFullLoad(true)
  }, [])

  const hasActiveFiltersForCounts =
    Boolean(debouncedSearchQuery.trim()) ||
    Boolean(filterBreed) ||
    Boolean(filterSex) ||
    monoAgeCategory !== 'all'

  const isWaitingFullForFilter =
    hasActiveFiltersForCounts &&
    !isFullLoaded &&
    !rankingError &&
    (!isRankingFetched || isRankingFetching) &&
    !(useShardSearch && (shardSearchData?.dogs?.length ?? 0) > 0)

  const showListSkeleton =
    (allDogs.length === 0 && (isPage0Loading || !isPage0Fetched)) || isWaitingFullForFilter
  const loadFailed =
    allDogs.length === 0 &&
    isPage0Fetched &&
    page0Failed &&
    allowFullLoad &&
    isRankingFetched &&
    (rankingError || (rankingData && !rankingData.success))

  return (
    <div className="max-w-full mx-auto">
      <ShowRankingFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filterYear={filterYear}
        onYearChange={handleYearChange}
        currentSeason={SHOW_ACTIVE_SEASON}
        yearValues={years}
        filterBreed={filterBreed}
        onBreedChange={setFilterBreed}
        breedValues={breeds}
        filterSex={filterSex}
        onSexChange={setFilterSex}
        filterAge={monoAgeCategory}
        onAgeChange={setMonoAgeCategory}
        dogIndex={dogIndex}
        onResetFilters={handleResetFilters}
        dropdownRef={dropdownRef}
      />

      {showListSkeleton ? (
        <div className="min-h-[360px]" aria-busy="true" aria-live="polite">
          <p className="mb-3 text-xs text-charcoal-500">
            {isWaitingFullForFilter
              ? 'Загрузка полного рейтинга…'
              : rankingYear
                ? 'Загрузка рейтинга сезона…'
                : 'Загрузка рейтинга за все года…'}
          </p>
          <SkeletonLoader variant="card" count={8} />
        </div>
      ) : loadFailed ? (
        <div className="min-h-[360px] flex items-center justify-center">
          <p className="text-sm text-red-600">
            Ошибка загрузки данных. Попробуйте позже.
          </p>
        </div>
      ) : (
        <ShowRankingColumns
          generalDogs={displayedGeneralDogs}
          monoDogs={displayedMonoDogs}
          generalTotalCount={
            !hasActiveFiltersForCounts && page0Data?.success ? page0Data.totalCount : undefined
          }
          monoTotalCount={
            !hasActiveFiltersForCounts && page0Data?.success ? page0Data.monoTotalCount : undefined
          }
          onNearListEnd={handleNearListEnd}
          isFullLoading={allowFullLoad && isRankingFetching && !isFullLoaded}
          filterYear={rankingYear}
          filterBreed={filterBreed}
          monoAgeCategory={monoAgeCategory}
          onMonoAgeCategoryChange={setMonoAgeCategory}
          activeMobileColumn={activeMobileColumn}
          onMobileColumnChange={setSelectedMobileColumn}
          resetKey={`${filterSex}|${searchQuery}`}
        />
      )}
    </div>
  )
}
