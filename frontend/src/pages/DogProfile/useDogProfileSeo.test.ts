import { describe, expect, it } from 'vitest'
import { buildDogProfileSeo } from './useDogProfileSeo'

function makeOptions(overrides: Record<string, any> = {}) {
  return {
    headerDog: {
      id: 1,
      name_lat: 'Rex',
      name_ru: 'Рекс',
      breed: 'Уиппет',
      sex: 'M',
    },
    headerBreed: 'Уиппет',
    dog: { id: 1 },
    showDog: null,
    competitionId: '1',
    titles: [],
    hasCoursingData: false,
    hasRacingData: false,
    coursing: {},
    racing: {},
    hasSpeedRecords: false,
    hasCoursingRecords: false,
    hasShowData: false,
    speedStats: null,
    coursingStats: null,
    ...overrides,
  }
}

const showDog = {
  id: '1000000',
  name_lat: 'Rex',
  name_ru: 'Рекс',
  breed: 'Уиппет',
  sex: 'M',
  total_shows: 4,
  titles: {},
  competition_dog_id: null,
} as any

describe('buildDogProfileSeo', () => {
  it('uses coursing-only wording when only coursing data exists', () => {
    const seo = buildDogProfileSeo(
      makeOptions({
        hasCoursingData: true,
        coursing: { total_starts: 3, gold: 1 },
      }),
    )

    expect(seo.seoTitle).toContain('курсинг')
    expect(seo.seoTitle).not.toContain('бега')
    expect(seo.seoTitle).not.toContain('выставки')
    expect(seo.description).toContain('курсинг: 3 забега')
    expect(seo.description).not.toContain('бега:')
    expect(seo.description).not.toContain('выставки РКФ:')
  })

  it('uses racing-only wording when only racing data exists', () => {
    const seo = buildDogProfileSeo(
      makeOptions({
        hasRacingData: true,
        racing: { total_starts: 2, silver: 1 },
      }),
    )

    expect(seo.seoTitle).toContain('бега')
    expect(seo.seoTitle).not.toContain('курсинг')
    expect(seo.seoTitle).not.toContain('выставки')
    expect(seo.description).toContain('бега: 2 забега')
    expect(seo.description).not.toContain('курсинг:')
    expect(seo.description).not.toContain('выставки РКФ:')
  })

  it('uses show wording for show-only profiles', () => {
    const seo = buildDogProfileSeo(
      makeOptions({
        dog: null,
        showDog,
        competitionId: '1000000',
        hasShowData: true,
      }),
    )

    expect(seo.seoTitle).toContain('выставки РКФ')
    expect(seo.seoTitle).not.toContain('курсинг')
    expect(seo.seoTitle).not.toContain('бега')
    expect(seo.description).toContain('выставки РКФ: 4')
    expect(seo.description).not.toContain('курсинг:')
    expect(seo.description).not.toContain('бега:')
  })

  it('combines sport and show disciplines when both exist', () => {
    const seo = buildDogProfileSeo(
      makeOptions({
        hasCoursingData: true,
        coursing: { total_starts: 5 },
        showDog: { ...showDog, total_shows: 2 },
        hasShowData: true,
      }),
    )

    expect(seo.seoTitle).toContain('курсинг')
    expect(seo.seoTitle).toContain('выставки РКФ')
    expect(seo.description).toContain('курсинг: 5 забегов')
    expect(seo.description).toContain('выставки РКФ: 2')
  })

  it('mentions Donino only when speed records exist', () => {
    const seo = buildDogProfileSeo(
      makeOptions({
        hasSpeedRecords: true,
        speedStats: { bestSpeed: 64.25 },
      }),
    )

    expect(seo.seoTitle).toContain('Донино')
    expect(seo.description).toContain('Донино: 64.3 км/ч')
    expect(seo.description).not.toContain('курсинг:')
    expect(seo.description).not.toContain('бега:')
  })
})
