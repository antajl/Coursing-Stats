import { useEffect, useRef } from 'react'
import type { SetURLSearchParams } from 'react-router-dom'
import { breedToSlug, resolveBreedParam } from '../../lib/breedMapping'

interface UseSpeedRecordsUrlSyncOptions {
  pathname: string
  routeYearParam: string | undefined
  searchParams: URLSearchParams
  setSearchParams: SetURLSearchParams
  activeSeason: string
  filterYears: string[]
  setFilterYears: (years: string[]) => void
  filterBreeds: string[]
  setFilterBreeds: (breeds: string[]) => void
  filterSexes: string[]
  setFilterSexes: (sexes: string[]) => void
  searchQuery: string
  sortField: string
  sortDirection: string
}

/**
 * Synchronizes SpeedRecords / DoninoAnalytics filter state with URL search params
 * and reacts to browser back/forward navigation.
 */
export function useSpeedRecordsUrlSync({
  pathname,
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
}: UseSpeedRecordsUrlSyncOptions) {
  const isFirstRender = useRef(true)

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }

    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        let changed = false

        const currentBreed = next.get('breed') || ''
        const rawTarget = filterBreeds.length > 0 ? filterBreeds[0] : ''
        const targetBreed = rawTarget ? breedToSlug(rawTarget) : ''
        if (targetBreed !== currentBreed) {
          if (targetBreed) next.set('breed', targetBreed)
          else next.delete('breed')
          next.delete('breeds')
          changed = true
        }

        if (!pathname.startsWith('/speed-records/')) {
          const currentYear = next.get('year')
          const targetYearParam =
            filterYears.length === 0
              ? 'all'
              : filterYears.length === 1 && filterYears[0] === activeSeason
                ? null
                : filterYears.join(',')
          if (targetYearParam !== null) {
            if (currentYear !== targetYearParam) {
              next.set('year', targetYearParam)
              next.delete('years')
              changed = true
            }
          } else if (currentYear === 'all' || (currentYear && currentYear !== activeSeason)) {
            next.delete('year')
            next.delete('years')
            changed = true
          }
        } else if (next.has('year') || next.has('years')) {
          next.delete('year')
          next.delete('years')
          changed = true
        }

        const trimmedSearch = searchQuery.trim()
        const currentSearch = next.get('search') || ''
        if (trimmedSearch !== currentSearch) {
          if (trimmedSearch) next.set('search', trimmedSearch)
          else next.delete('search')
          changed = true
        }

        const currentSex = next.get('sex') || ''
        const targetSex = filterSexes.join(',')
        if (targetSex !== currentSex) {
          if (targetSex) next.set('sex', targetSex)
          else next.delete('sex')
          next.delete('sexes')
          changed = true
        }

        const currentSort = next.get('sort') || ''
        const targetSort = sortField !== 'result' ? sortField : ''
        if (targetSort !== currentSort) {
          if (targetSort) next.set('sort', targetSort)
          else next.delete('sort')
          changed = true
        }

        const currentDir = next.get('dir') || ''
        const defaultDir = sortField === 'name' ? 'asc' : 'desc'
        const targetDir = sortDirection !== defaultDir ? sortDirection : ''
        if (targetDir !== currentDir) {
          if (targetDir) next.set('dir', targetDir)
          else next.delete('dir')
          changed = true
        }

        if (next.has('cSort')) { next.delete('cSort'); changed = true }
        if (next.has('cDir')) { next.delete('cDir'); changed = true }

        return changed ? next : prev
      },
      { replace: true },
    )
  }, [
    pathname,
    filterBreeds,
    filterYears,
    searchQuery,
    filterSexes,
    sortField,
    sortDirection,
    activeSeason,
    setSearchParams,
  ])

  useEffect(() => {
    const breedFromUrl = searchParams.get('breed') || searchParams.get('breeds') || ''
    const breedArr = breedFromUrl
      ? breedFromUrl
          .split(',')
          .map((b) => resolveBreedParam(b))
          .filter(Boolean)
      : []
    if (breedArr.join(',') !== filterBreeds.join(',')) {
      setFilterBreeds(breedArr)
    }

    const yearFromUrl = searchParams.get('year') ?? searchParams.get('years')
    if (yearFromUrl !== null) {
      const yearArr = yearFromUrl === '' || yearFromUrl === 'all' ? [] : yearFromUrl.split(',').filter(Boolean)
      if (yearArr.join(',') !== filterYears.join(',')) {
        setFilterYears(yearArr)
      }
    }

    const sexFromUrl = searchParams.get('sex') || searchParams.get('sexes') || ''
    const sexArr = sexFromUrl ? sexFromUrl.split(',') : []
    if (sexArr.join(',') !== filterSexes.join(',')) {
      setFilterSexes(sexArr)
    }
  }, [searchParams, routeYearParam])
}
