import { useState, useEffect } from 'react'
import { api } from '../../../services/api'
import {
  getShowHomeTop,
  type ShowHomeTopDog,
} from '../../../lib/staticData/shows/home'
import { displayBreed } from '../../../lib/breedMapping'
import type { CalendarEvent } from '../../Events/eventListUtils'
import type { TopDog, SpeedRecord, CoursingRecord } from '../types'
import { validateHeroStats, validateHeroShowStats, validateArray } from '../utils/validators'
import { buildCombinedRanking } from '../../TopDogs/mergeCombinedRanking'
import { buildPairedBreedSlides, type BreedSlide } from '../utils/breedSeasonSlides'
import { buildPairedDoninoSlides } from '../utils/doninoSeasonSlides'
import type { CombinedRankingDog } from '../../TopDogs/mergeCombinedRanking'

interface HeroStats {
  events: number
  results: number
  dogs: number
  unique_dogs: number
  judges: number
  breeds: number
  donino_records: number
}

interface HeroShowStats {
  exhibitions: number
  appearances: number
  dogs: number
  unique_dogs: number
  judges: number
  breeds: number
}

import { resolveActiveSeason } from '../../../lib/season'

const CURRENT_SEASON = Number(resolveActiveSeason())

export function useHomeData() {
  const [stats, setStats] = useState<HeroStats | null>(null)
  const [showStats, setShowStats] = useState<HeroShowStats | null>(null)
  const featuredEvents: CalendarEvent[] = []
  const featuredShows: Record<string, unknown>[] = []
  const [competitionSlides, setCompetitionSlides] = useState<BreedSlide<CombinedRankingDog>[]>([])
  const [racingSlides, setRacingSlides] = useState<BreedSlide<any>[]>([])
  const [showSlides, setShowSlides] = useState<BreedSlide<ShowHomeTopDog>[]>([])
  const [showMonoSlides, setShowMonoSlides] = useState<BreedSlide<ShowHomeTopDog>[]>([])
  const [topShowDogs, setTopShowDogs] = useState<ShowHomeTopDog[]>([])
  const [doninoSpeedRecords, setDoninoSpeedRecords] = useState<SpeedRecord[]>([])
  const [doninoCoursingRecords, setDoninoCoursingRecords] = useState<CoursingRecord[]>([])
  const [doninoSpeedSlides, setDoninoSpeedSlides] = useState<BreedSlide<SpeedRecord>[]>([])
  const [doninoCoursingSlides, setDoninoCoursingSlides] = useState<BreedSlide<CoursingRecord>[]>([])
  const [heroLoading, setHeroLoading] = useState(true)
  const [seasonLoading, setSeasonLoading] = useState(true)
  const [doninoLoading, setDoninoLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    let isMounted = true

    async function loadAllHomeData() {
      try {
        // Phase 1 (Critical): Hero stats and Sport Season Top (immediate LCP render)
        const [
          statsData,
          showStatsData,
          placementData,
          scoreData,
          speedData,
        ] = await Promise.all([
          api.getStats(),
          api.getShowHeroStats(),
          api.getTopPlacement(String(CURRENT_SEASON), '', 0, 'gold', null, 0),
          api.getTopScore(String(CURRENT_SEASON), '', 0, 'rating_score', null, 0),
          api.getTopSpeed(String(CURRENT_SEASON), '', 0, 'best_speed', null, 0),
        ])

        if (!isMounted) return

        // 1. Process Hero Stats
        if (statsData.success) {
          const validatedStats = validateHeroStats(statsData.data)
          if (validatedStats) setStats(validatedStats)
        }

        if (showStatsData.success && showStatsData.data) {
          const validatedShowStats = validateHeroShowStats(showStatsData.data)
          if (validatedShowStats) setShowStats(validatedShowStats)
        }

        // 2. Process Season Top Rankings (paired by breed, ordered by popularity >= 3 unique dogs)
        const placement = extractTopDogs(placementData.success ? placementData.data : null)
        const score = extractTopDogs(scoreData.success ? scoreData.data : null)
        const combined =
          placement.length > 0 || score.length > 0
            ? buildCombinedRanking(
                placement as unknown as Record<string, unknown>[],
                score as unknown as Record<string, unknown>[],
              )
            : []
        const speedDogs = extractTopDogs(speedData.success ? speedData.data : null)

        if (combined.length > 0 || speedDogs.length > 0) {
          const pairedSport = buildPairedBreedSlides(
            combined,
            speedDogs as unknown as Record<string, unknown>[],
            { minUniqueDogs: 3, dogsPerSlide: 3, assignRank: true },
          )
          setCompetitionSlides(pairedSport.leftSlides)
          setRacingSlides(pairedSport.rightSlides)
        }

        // Unblock critical view immediately for minimal LCP
        setHeroLoading(false)
        setSeasonLoading(false)

        // Phase 2 (Background): Secondary tabs (Shows & Donino) + early-season popularity blend
        const loadSecondary = async () => {
          if (!isMounted) return
          try {
            // Early-season stability: if current season has < 100 unique sport dogs, blend previous season counts
            const currentSportIds = new Set<string>()
            for (const d of combined) currentSportIds.add(String(d.dog_id))
            for (const d of speedDogs) currentSportIds.add(String(d.dog_id))
            if (currentSportIds.size < 100 && CURRENT_SEASON > 2015) {
              const prevSeason = String(CURRENT_SEASON - 1)
              const [prevPlace, prevSpeed] = await Promise.all([
                api.getTopPlacement(prevSeason, '', 0, 'gold', null, 0),
                api.getTopSpeed(prevSeason, '', 0, 'best_speed', null, 0),
              ])
              if (isMounted) {
                const prevCombined = extractTopDogs(prevPlace.success ? prevPlace.data : null)
                const prevSpeedDogs = extractTopDogs(prevSpeed.success ? prevSpeed.data : null)
                const bonus = new Map<string, number>()
                const seenPrev = new Set<string>()
                for (const d of [...prevCombined, ...prevSpeedDogs]) {
                  const b = (d.breed || '').trim().toUpperCase()
                  const id = String(d.dog_id)
                  if (!b || seenPrev.has(`${b}:${id}`)) continue
                  seenPrev.add(`${b}:${id}`)
                  bonus.set(b, (bonus.get(b) ?? 0) + 1)
                }
                if (bonus.size > 0) {
                  const blended = buildPairedBreedSlides(
                    combined,
                    speedDogs as unknown as Record<string, unknown>[],
                    { minUniqueDogs: 3, dogsPerSlide: 3, assignRank: true, popularityBonusCounts: bonus },
                  )
                  setCompetitionSlides(blended.leftSlides)
                  setRacingSlides(blended.rightSlides)
                }
              }
            }

            const [showHomeTopData, doninoSpeedData, doninoCoursingData] = await Promise.all([
              getShowHomeTop(String(CURRENT_SEASON)),
              api.getSpeedRecords('', '', 1000),
              api.getCoursingRecords('', 1000),
            ])

            if (!isMounted) return

            if (showHomeTopData.success && showHomeTopData.data) {
              const payload = showHomeTopData.data
              const dogs = Array.isArray(payload)
                ? payload
                : Array.isArray(payload.dogs)
                  ? payload.dogs
                  : []
              setTopShowDogs(dogs.slice(0, 3))

              const rawSlides = !Array.isArray(payload) && Array.isArray(payload.breed_slides)
                ? payload.breed_slides
                : []
              const rawMonoSlides = !Array.isArray(payload) && Array.isArray(payload.mono_breed_slides)
                ? payload.mono_breed_slides
                : []

              if (rawSlides.length > 0) {
                setShowSlides(
                  rawSlides.map((s) => ({
                    breedKey: s.breed,
                    breedLabel: displayBreed(s.breed).primary || s.breed,
                    dogCount: s.dog_count,
                    dogs: (s.dogs || []).map((d, i) => ({ ...d, rank: d.rank ?? i + 1 })),
                  })),
                )
              } else if (dogs.length > 0) {
                setShowSlides([
                  {
                    breedKey: '',
                    breedLabel: 'Все породы',
                    dogCount: dogs.length,
                    dogs: dogs.slice(0, 3).map((d, i) => ({ ...d, rank: i + 1 })),
                  },
                ])
              }

              if (rawMonoSlides.length > 0) {
                setShowMonoSlides(
                  rawMonoSlides.map((s) => ({
                    breedKey: s.breed,
                    breedLabel: displayBreed(s.breed).primary || s.breed,
                    dogCount: s.dog_count,
                    dogs: (s.dogs || []).map((d, i) => ({ ...d, rank: d.rank ?? i + 1 })),
                  })),
                )
              }
            }

            // 3. Process Donino Records (paired by breed, ordered by unique dogs >= 3)
            const validatedSpeedRecords = doninoSpeedData.success
              ? validateArray<SpeedRecord>(doninoSpeedData.data)
              : null
            const validatedCoursingRecords = doninoCoursingData.success
              ? validateArray<CoursingRecord>(doninoCoursingData.data)
              : null

            if (validatedSpeedRecords) setDoninoSpeedRecords(validatedSpeedRecords)
            if (validatedCoursingRecords) setDoninoCoursingRecords(validatedCoursingRecords)

            if (validatedSpeedRecords || validatedCoursingRecords) {
              const pairedDonino = buildPairedDoninoSlides(
                validatedSpeedRecords ?? [],
                validatedCoursingRecords ?? [],
                3,
                3,
              )
              setDoninoSpeedSlides(pairedDonino.speedSlides)
              setDoninoCoursingSlides(pairedDonino.coursingSlides)
            }
          } catch (e) {
            console.warn('Phase 2 background load error:', e)
          } finally {
            if (isMounted) setDoninoLoading(false)
          }
        }

        if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
          window.requestIdleCallback(() => { void loadSecondary() }, { timeout: 2000 })
        } else {
          setTimeout(() => { void loadSecondary() }, 1000)
        }
      } catch (err) {
        if (!isMounted) return
        console.warn('Home data fetch warning:', err)
        setError(err instanceof Error ? err : new Error(String(err)))
      } finally {
        if (isMounted) {
          setHeroLoading(false)
          setSeasonLoading(false)
        }
      }
    }

    loadAllHomeData()

    return () => {
      isMounted = false
    }
  }, [])

  return {
    stats,
    showStats,
    featuredEvents,
    featuredShows,
    competitionSlides,
    racingSlides,
    showSlides,
    showMonoSlides,
    topShowDogs,
    doninoSpeedRecords,
    doninoCoursingRecords,
    doninoSpeedSlides,
    doninoCoursingSlides,
    heroLoading,
    seasonLoading,
    doninoLoading,
    loading: heroLoading || seasonLoading,
    error,
  }
}

function extractTopDogs(data: unknown): TopDog[] {
  if (!data) return []
  if (Array.isArray(data)) return data as TopDog[]
  if (typeof data === 'object' && data !== null && 'items' in data && Array.isArray(data.items)) {
    return data.items as TopDog[]
  }
  return []
}
