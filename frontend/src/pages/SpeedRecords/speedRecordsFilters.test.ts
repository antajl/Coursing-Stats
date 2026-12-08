import { describe, expect, it } from 'vitest'
import {
  buildDoninoDogIndex,
  extractBestCoursingRecords,
  extractBestSpeedRecords,
  extractUniqueBreeds,
  filterCoursingRecords,
  filterSpeedRecords,
} from './speedRecordsFilters'

describe('speedRecordsFilters', () => {
  const sampleSpeedRecords = [
    { name: 'Астра', breed: 'whippet', sex: 'С', speed_km_h: 60.5, date: '2025-06-01' },
    { name: 'Астра', breed: 'whippet', sex: 'С', speed_km_h: 62.0, date: '2026-05-15' },
    { name: 'Барон', breed: 'borzoi', sex: 'К', speed_km_h: 58.0, date: '2026-06-01' },
    { name: 'Вега', breed: 'saluki', sex: 'С', speed_km_h: 65.0, date: '2026-07-01' },
  ]

  it('extractBestSpeedRecords picks top speed for each dog+breed', () => {
    const best = extractBestSpeedRecords(sampleSpeedRecords)
    expect(best).toHaveLength(3)
    const astra = best.find((r) => r.name === 'Астра')
    expect(astra.speed_km_h).toBe(62.0)
  })

  it('extractBestCoursingRecords picks lowest time for each dog+breed', () => {
    const coursing = [
      { name: 'Астра', breed: 'whippet', time_seconds: 19.5, date: '2025-06-01' },
      { name: 'Астра', breed: 'whippet', time_seconds: 18.2, date: '2026-05-15' },
    ]
    const best = extractBestCoursingRecords(coursing)
    expect(best).toHaveLength(1)
    expect(best[0].time_seconds).toBe(18.2)
  })

  it('filterSpeedRecords filters by breed and min speed', () => {
    const best = extractBestSpeedRecords(sampleSpeedRecords)
    const filtered = filterSpeedRecords(best, {
      filterYears: [],
      filterBreeds: ['whippet'],
      filterSexes: [],
      searchQuery: '',
      sortField: 'result',
      sortDirection: 'desc',
      filterMinSpeed: '60',
      filterMaxSpeed: '',
    })

    expect(filtered).toHaveLength(1)
    expect(filtered[0].name).toBe('Астра')
  })

  it('filterSpeedRecords filters by sex Russian synonyms in search', () => {
    const best = extractBestSpeedRecords(sampleSpeedRecords)
    const females = filterSpeedRecords(best, {
      filterYears: [],
      filterBreeds: [],
      filterSexes: [],
      searchQuery: 'сука',
      sortField: 'result',
      sortDirection: 'desc',
      filterMinSpeed: '',
      filterMaxSpeed: '',
    })
    expect(females.every((r) => r.sex === 'С')).toBe(true)
  })

  it('filterCoursingRecords ranks sorted results in leaderboard mode', () => {
    const coursing = [
      { name: 'Вега', breed: 'saluki', time_seconds: 18.0, date: '2026-06-01' },
      { name: 'Астра', breed: 'whippet', time_seconds: 19.0, date: '2026-05-15' },
    ]
    const filtered = filterCoursingRecords(coursing, {
      filterYears: [],
      filterBreeds: [],
      searchQuery: '',
      sortField: 'result',
      sortDirection: 'desc',
      filterMinTime: '',
      filterMaxTime: '',
    })

    expect(filtered[0].name).toBe('Вега')
    expect(filtered[0].rank).toBe(1)
    expect(filtered[1].name).toBe('Астра')
    expect(filtered[1].rank).toBe(2)
  })

  it('extractUniqueBreeds sorts breeds by frequency descending', () => {
    const breeds = extractUniqueBreeds(sampleSpeedRecords, [])
    expect(breeds[0]).toBe('whippet')
  })

  it('buildDoninoDogIndex produces unique canonical breeds list', () => {
    const index = buildDoninoDogIndex(sampleSpeedRecords, [])
    expect(index.length).toBeGreaterThan(0)
    expect(index[0]).toHaveProperty('breed')
  })

  it('filterSpeedRecords scopes history to selected year without duplicating best or leaking other years', () => {
    const records = [
      {
        name: 'Драм',
        breed: 'Уиппет',
        sex: 'С',
        speed_km_h: 64,
        date: '2026-05-11',
        history: [
          { speed_km_h: 63, date: '2025-08-20' },
          { speed_km_h: 61, date: '2025-06-10' },
        ],
      },
    ]

    const only2025 = filterSpeedRecords(records, {
      filterYears: ['2025'],
      filterBreeds: [],
      filterSexes: [],
      searchQuery: '',
      sortField: 'result',
      sortDirection: 'desc',
    })
    expect(only2025).toHaveLength(1)
    expect(only2025[0].speed_km_h).toBe(63)
    expect(only2025[0].date).toBe('2025-08-20')
    expect(only2025[0].history).toEqual([
      expect.objectContaining({ speed_km_h: 61, date: '2025-06-10' }),
    ])

    const only2026 = filterSpeedRecords(records, {
      filterYears: ['2026'],
      filterBreeds: [],
      filterSexes: [],
      searchQuery: '',
      sortField: 'result',
      sortDirection: 'desc',
    })
    expect(only2026).toHaveLength(1)
    expect(only2026[0].speed_km_h).toBe(64)
    expect(only2026[0].history).toEqual([])

    const allYears = filterSpeedRecords(records, {
      filterYears: [],
      filterBreeds: [],
      filterSexes: [],
      searchQuery: '',
      sortField: 'result',
      sortDirection: 'desc',
    })
    expect(allYears[0].history).toHaveLength(2)
  })

  it('filterCoursingRecords scopes history to selected year and supports date/time/sex search', () => {
    const records = [
      {
        name: 'Таир',
        breed: 'Уиппет',
        sex: 'С',
        time_seconds: 22.74,
        date: '2026-08-01',
        history: [
          { time_seconds: 22.81, date: '2026-06-06' },
          { time_seconds: 23.15, date: '2025-09-12' },
        ],
      },
    ]

    const only2025 = filterCoursingRecords(records, {
      filterYears: ['2025'],
      filterBreeds: [],
      searchQuery: '12.09.2025',
      sortField: 'result',
      sortDirection: 'desc',
    })
    expect(only2025).toHaveLength(1)
    expect(only2025[0].time_seconds).toBe(23.15)
    expect(only2025[0].history).toEqual([])

    const byCommaTime = filterCoursingRecords(records, {
      filterYears: ['2026'],
      filterBreeds: [],
      searchQuery: '22,74',
      sortField: 'result',
      sortDirection: 'desc',
    })
    expect(byCommaTime).toHaveLength(1)
    expect(byCommaTime[0].history).toEqual([
      expect.objectContaining({ time_seconds: 22.81, date: '2026-06-06' }),
    ])

    const bySex = filterCoursingRecords(records, {
      filterYears: ['2026'],
      filterBreeds: [],
      searchQuery: 'сука',
      sortField: 'result',
      sortDirection: 'desc',
    })
    expect(bySex).toHaveLength(1)
  })
})
