import { describe, it, expect } from 'vitest'
import {
  summarizeBreeds,
  topBreedsBy,
  fciGroupBreakdown,
  speedHistogramValues,
  championsByBreed,
  SPEED_BINS,
  type StatsMap,
} from './aggregates'

const breeds: Array<Parameters<typeof summarizeBreeds>[0][number]> = [
  {
    slug: 'whippet',
    canonicalKey: 'УИППЕТ',
    nameRu: 'Уиппет',
    nameLat: 'Whippet',
    fci: 'FCI 162',
    category: 'sighthound' as const,
    lead: '',
    description: '',
    faqs: [],
  },
  {
    slug: 'greyhound',
    canonicalKey: 'ГРЕЙХАУНД',
    nameRu: 'Грейхаунд',
    nameLat: 'Greyhound',
    fci: 'FCI 275',
    category: 'sighthound' as const,
    lead: '',
    description: '',
    faqs: [],
  },
  {
    slug: 'basenji',
    canonicalKey: 'БАСЕНДЖИ',
    nameRu: 'Басенджи',
    nameLat: 'Basenji',
    fci: 'FCI 288',
    category: 'primitive' as const,
    lead: '',
    description: '',
    faqs: [],
  },
]

const statsMap: StatsMap = {
  whippet: {
    dogs: 12,
    starts: 120,
    gold: 8,
    maxSpeed: 65,
    seasonsCount: 5,
    latestLeader: { year: 2026, dog_name: 'ARIES KHAN' },
  },
  greyhound: {
    dogs: 5,
    starts: 40,
    gold: 3,
    maxSpeed: 70,
    seasonsCount: 3,
    latestLeader: { year: 2025, dog_name: 'SILVER RUN' },
  },
  basenji: { dogs: 3, starts: 0, gold: 0, maxSpeed: 0, seasonsCount: 0 },
}

describe('summarizeBreeds', () => {
  it('sums dogs, starts and gold across breeds', () => {
    const s = summarizeBreeds(breeds, statsMap)
    expect(s.breedsCount).toBe(3)
    expect(s.dogsTotal).toBe(20)
    expect(s.startsTotal).toBe(160)
    expect(s.goldTotal).toBe(11)
  })

  it('tracks the best speed and its breed', () => {
    const s = summarizeBreeds(breeds, statsMap)
    expect(s.bestSpeed).toBe(70)
    expect(s.bestSpeedBreedSlug).toBe('greyhound')
  })

  it('tolerates breeds missing from the stats map', () => {
    const s = summarizeBreeds([...breeds, { ...breeds[0], slug: 'saluki' }], statsMap)
    expect(s.breedsCount).toBe(4)
    expect(s.dogsTotal).toBe(20)
  })
})

describe('topBreedsBy', () => {
  it('sorts by metric descending and skips zero values', () => {
    const rows = topBreedsBy(breeds, statsMap, 'starts')
    expect(rows.map((r) => r.slug)).toEqual(['whippet', 'greyhound'])
    expect(rows[0].value).toBe(120)
  })

  it('respects the limit', () => {
    const rows = topBreedsBy(breeds, statsMap, 'dogs', 1)
    expect(rows).toHaveLength(1)
    expect(rows[0].slug).toBe('whippet')
  })

  it('sorts by speed', () => {
    const rows = topBreedsBy(breeds, statsMap, 'maxSpeed')
    expect(rows.map((r) => r.value)).toEqual([70, 65])
  })

  it('sorts by gold medals', () => {
    const rows = topBreedsBy(breeds, statsMap, 'gold')
    expect(rows.map((r) => r.slug)).toEqual(['whippet', 'greyhound'])
  })
})

describe('speedHistogramValues и SPEED_BINS', () => {
  it('collects positive max speeds for breeds with data', () => {
    const values = speedHistogramValues(breeds, statsMap)
    expect(values).toEqual([65, 70])
  })

  it('bins cover the whole observed range without gaps', () => {
    const values = speedHistogramValues(breeds, statsMap)
    const total = values.filter((v) =>
      SPEED_BINS.some((bin) => v >= bin.min && v < bin.max)
    ).length
    expect(total).toBe(values.length)
  })
})

describe('championsByBreed', () => {
  it('returns breeds with a latest leader, ordered by starts', () => {
    const champs = championsByBreed(breeds, statsMap, 8)
    expect(champs.map((c) => c.slug)).toEqual(['whippet', 'greyhound'])
    expect(champs[0]).toMatchObject({ year: 2026, dogName: 'ARIES KHAN', starts: 120 })
  })

  it('skips breeds without a named leader', () => {
    const noLeaders: StatsMap = {
      whippet: { dogs: 1, starts: 5, gold: 0, maxSpeed: 0, seasonsCount: 0 },
    }
    expect(championsByBreed(breeds, noLeaders)).toEqual([])
  })
})

describe('fciGroupBreakdown', () => {
  it('aggregates breeds per FCI group', () => {
    const rows = fciGroupBreakdown(breeds, statsMap)
    const group10 = rows.find((r) => r.group === 10)
    const group5 = rows.find((r) => r.group === 5)
    expect(group10?.breedsCount).toBe(2)
    expect(group10?.starts).toBe(160)
    expect(group10?.bestSpeed).toBe(70)
    expect(group5?.breedsCount).toBe(1)
    expect(group5?.starts).toBe(0)
  })

  it('orders groups by starts descending', () => {
    const rows = fciGroupBreakdown(breeds, statsMap)
    expect(rows[0].group).toBe(10)
  })

  it('maps every core breed hub to a known FCI group', async () => {
    const { CORE_BREED_HUBS } = await import('../../../lib/breed-hubs-data')
    const { FCI_GROUPS, getBreedFciGroup } = await import('../../../lib/fciGroups')
    const unmapped = CORE_BREED_HUBS.filter((b) => !FCI_GROUPS[getBreedFciGroup(b.slug)])
    expect(unmapped.map((b) => b.slug)).toEqual([])
  })

  it('pushes unclassified breeds (group 0) to the end', () => {
    const mixed = [
      ...breeds,
      { ...breeds[2], slug: 'pitbull', canonicalKey: 'ПИТБУЛЬ' },
    ]
    const mixedStats: StatsMap = {
      ...statsMap,
      pitbull: { dogs: 9, starts: 500, gold: 1, maxSpeed: 0, seasonsCount: 1 },
    }
    const rows = fciGroupBreakdown(mixed, mixedStats)
    expect(rows[rows.length - 1].group).toBe(0)
    expect(rows[0].group).toBe(10)
  })
})