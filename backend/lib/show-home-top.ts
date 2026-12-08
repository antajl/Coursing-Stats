import {
  bestShowMonoAward,
  compactShowTitles,
  compareShowDogs,
  compareShowDogsMono,
  showMonoRankScoreForCategory,
  type ShowTitleCounts,
} from './show-award-ranking'

export type ShowHomeSourceDog = {
  id: string
  name_lat: string
  name_ru?: string
  breed: string
  sex?: string
  total_shows: number
  best_award?: string | null
  rank_score?: number
  titles: Partial<ShowTitleCounts>
  competition_dog_id?: number | null
}

const SKIP_BREEDS = new Set(['', 'БЕЗ ПОРОДЫ', 'МЕТИС', 'НЕИЗВЕСТНО', 'UNKNOWN'])

function toCompactTitles(titles: Partial<ShowTitleCounts> | undefined): Partial<ShowTitleCounts> {
  if (!titles) return {}
  return compactShowTitles(titles as ShowTitleCounts)
}

function toHomeDogRow(
  d: ShowHomeSourceDog,
  rank: number,
  rankScoreOverride?: number,
  bestAwardOverride?: string | null,
) {
  return {
    id: d.id,
    name_lat: d.name_lat,
    name_ru: d.name_ru || '',
    breed: d.breed || '',
    sex: d.sex || '',
    total_shows: d.total_shows || 0,
    best_award: bestAwardOverride !== undefined ? bestAwardOverride : (d.best_award ?? null),
    rank_score: rankScoreOverride !== undefined ? rankScoreOverride : (d.rank_score ?? 0),
    rank,
    titles: toCompactTitles(d.titles),
    competition_dog_id: d.competition_dog_id ?? null,
  }
}

export function buildShowHomeTopPayload(
  year: string,
  yearDogs: ShowHomeSourceDog[],
  options: {
    prevYearDogs?: ShowHomeSourceDog[]
    maxBreeds?: number
    minDogs?: number
  } = {},
) {
  const { prevYearDogs, maxBreeds = 20, minDogs = 3 } = options

  const sortedGeneral = [...yearDogs].sort((a, b) =>
    compareShowDogs(
      { rank_score: a.rank_score ?? 0, titles: (a.titles ?? {}) as ShowTitleCounts, total_shows: a.total_shows },
      { rank_score: b.rank_score ?? 0, titles: (b.titles ?? {}) as ShowTitleCounts, total_shows: b.total_shows },
    ),
  )

  const byBreed = new Map<string, ShowHomeSourceDog[]>()
  for (const d of sortedGeneral) {
    const key = (d.breed || '').trim().toUpperCase()
    if (SKIP_BREEDS.has(key)) continue
    let list = byBreed.get(key)
    if (!list) {
      list = []
      byBreed.set(key, list)
    }
    list.push(d)
  }

  // Early-season fallback: if current year has < 100 dogs, blend previous year counts for stable ordering
  const popularityCounts = new Map<string, number>()
  for (const [key, list] of byBreed.entries()) {
    popularityCounts.set(key, list.length)
  }
  if (yearDogs.length < 100 && prevYearDogs && prevYearDogs.length > 0) {
    for (const d of prevYearDogs) {
      const key = (d.breed || '').trim().toUpperCase()
      if (SKIP_BREEDS.has(key) || !byBreed.has(key)) continue
      popularityCounts.set(key, (popularityCounts.get(key) ?? 0) + 1)
    }
  }

  let selectedBreeds = [...byBreed.entries()]
    .filter(([, list]) => list.length >= minDogs)
    .sort((a, b) => {
      const diff = (popularityCounts.get(b[0]) ?? 0) - (popularityCounts.get(a[0]) ?? 0)
      return diff !== 0 ? diff : a[0].localeCompare(b[0], 'ru')
    })

  if (selectedBreeds.length === 0) {
    selectedBreeds = [...byBreed.entries()].sort(
      (a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'ru'),
    )
  }

  selectedBreeds = selectedBreeds.slice(0, maxBreeds)

  const breed_slides = selectedBreeds.map(([breedName, matching]) => ({
    breed: breedName,
    dog_count: matching.length,
    dogs: matching.slice(0, 3).map((d, i) => toHomeDogRow(d, i + 1)),
  }))

  const mono_breed_slides = selectedBreeds.map(([breedName, matching]) => {
    const monoMatching = matching
      .map((d) => {
        const titles = (d.titles ?? {}) as ShowTitleCounts
        const monoScore = showMonoRankScoreForCategory(titles, 'all')
        return { dog: d, monoScore, titles }
      })
      .filter((item) => item.monoScore > 0)
      .sort((a, b) =>
        compareShowDogsMono(
          { rank_score: a.monoScore, titles: a.titles, total_shows: a.dog.total_shows },
          { rank_score: b.monoScore, titles: b.titles, total_shows: b.dog.total_shows },
          'all',
        ),
      )

    return {
      breed: breedName,
      dog_count: monoMatching.length,
      dogs: monoMatching
        .slice(0, 3)
        .map((item, i) =>
          toHomeDogRow(
            item.dog,
            i + 1,
            item.monoScore,
            bestShowMonoAward(item.titles, 'all') ?? item.dog.best_award ?? null,
          ),
        ),
    }
  })

  return {
    schema: 'coursing-stats/show-home-top-v1',
    year,
    dogs: sortedGeneral.slice(0, 3).map((d, i) => toHomeDogRow(d, i + 1)),
    breed_slides,
    mono_breed_slides,
    updated_at: new Date().toISOString().slice(0, 10),
  }
}
