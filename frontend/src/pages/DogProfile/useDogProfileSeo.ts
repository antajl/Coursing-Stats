import { useMemo } from 'react'
import { parseDogName, toDogTitleCase } from '../../lib/dogName'
import { displayBreed } from '../../lib/breedMapping'
import { showDogProfilePath } from '../../lib/showDogProfilePath'
import { formatRunsCount } from './historyFormatters'
import type { ShowDogCardData } from '../Shows/ShowDogCard'

export interface DogProfileSeoOptions {
  headerDog: {
    id: any
    name_lat?: string | null
    name_ru?: string | null
    breed?: string | null
    sex?: string | null
  } | null
  headerBreed: string
  dog: any
  showDog: ShowDogCardData | null
  competitionId?: string
  titles: { title: string }[]
  hasCoursingData: boolean
  hasRacingData: boolean
  coursing: any
  racing: any
  hasSpeedRecords: boolean
  hasCoursingRecords: boolean
  hasShowData: boolean
  speedStats: any
  coursingStats: any
}

function pluralRu(count: number, one: string, few: string, many: string): string {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod100 >= 11 && mod100 <= 19) return `${count} ${many}`
  if (mod10 === 1) return `${count} ${one}`
  if (mod10 >= 2 && mod10 <= 4) return `${count} ${few}`
  return `${count} ${many}`
}

export function buildDogProfileSeo({
  headerDog,
  headerBreed,
  dog,
  showDog,
  competitionId,
  titles,
  hasCoursingData,
  hasRacingData,
  coursing,
  racing,
  hasSpeedRecords,
  hasCoursingRecords,
  hasShowData,
  speedStats,
  coursingStats,
}: DogProfileSeoOptions) {
  const { primary: primaryDogName, secondary: secondaryDogName } = parseDogName(
    headerDog?.name_lat,
    headerDog?.name_ru,
  )
  const dogName = primaryDogName || toDogTitleCase(headerDog?.name_lat || headerDog?.name_ru || 'Собака')
  const displayName =
    secondaryDogName && secondaryDogName !== dogName
      ? `${dogName} (${secondaryDogName})`
      : dogName
  const dogBreed = displayBreed(headerDog?.breed || headerBreed || '').primary || headerDog?.breed || headerBreed || ''
  const dogTitles = titles.map((t) => t.title).join(', ')

  const rawPath = dog
    ? `/dog/${dog.id}`
    : showDog
      ? showDogProfilePath(showDog)
      : competitionId
        ? `/dog/${competitionId}`
        : '/'
  const profilePath = rawPath.endsWith('/') ? rawPath : `${rawPath}/`
  const canonicalUrl = `https://coursing-stats.ru${profilePath}`

  const hasDonino = hasSpeedRecords || hasCoursingRecords
  const hasSport = hasCoursingData || hasRacingData
  const showCount = showDog?.total_shows || showDog?.history?.length || 0

  const seoFacts: string[] = []
  if (hasCoursingData) {
    seoFacts.push(`курсинг: ${formatRunsCount(coursing.total_starts || 0)}`)
  }
  if (hasRacingData) {
    seoFacts.push(`бега: ${formatRunsCount(racing.total_starts || 0)}`)
  }
  if (hasShowData && showCount > 0) {
    seoFacts.push(`выставки РКФ: ${showCount}`)
  }
  if (hasSpeedRecords && speedStats?.bestSpeed != null) {
    seoFacts.push(`Донино: ${speedStats.bestSpeed.toFixed(1)} км/ч`)
  }
  if (hasCoursingRecords && coursingStats?.bestTime != null) {
    seoFacts.push(`350 м: ${coursingStats.bestTime.toFixed(2)} с`)
  }

  const gold = (coursing?.gold || 0) + (racing?.gold || 0)
  const silver = (coursing?.silver || 0) + (racing?.silver || 0)
  const bronze = (coursing?.bronze || 0) + (racing?.bronze || 0)
  const totalMedals = gold + silver + bronze
  let medalText = ''
  if (totalMedals > 0) {
    medalText =
      gold > 0 && silver === 0 && bronze === 0
        ? pluralRu(gold, 'победа (золото)', 'победы (золото)', 'побед (золото)')
        : pluralRu(totalMedals, 'медаль', 'медали', 'медалей')
  }

  const disciplines = [
    hasCoursingData ? 'курсинг' : null,
    hasRacingData ? 'бега' : null,
    hasShowData ? 'выставки РКФ' : null,
  ].filter((d): d is string => Boolean(d))
  if (disciplines.length === 0 && hasDonino) {
    disciplines.push('Донино')
  }
  const disciplineText = disciplines.join(', ')

  const titleFocus = hasSport && hasShowData
    ? 'результаты и титулы'
    : hasSport
      ? 'результаты забегов и медали'
      : hasShowData
        ? 'титулы и результаты'
        : 'результаты и статистика'
  const titleBody = disciplineText ? `${disciplineText}: ${titleFocus}` : titleFocus
  const seoTitle = dogBreed
    ? `${displayName} (${dogBreed}) — ${titleBody} | Курсинг Статс`
    : `${displayName} — ${titleBody} | Курсинг Статс`

  const scopeText = hasSport && hasShowData
    ? 'спортивной и выставочной карьеры'
    : hasSport
      ? 'спортивной карьеры'
      : hasShowData
        ? 'выставочной карьеры'
        : 'карьеры собаки'
  const description = seoFacts.length > 0
    ? `${displayName}${dogBreed ? ` (${dogBreed})` : ''}: ${medalText ? `${medalText}, ` : ''}${seoFacts.join('; ')}. Полная статистика ${scopeText} на Coursing Stats.`
    : `Профиль собаки ${displayName}${dogBreed ? ` (${dogBreed})` : ''}: статистика ${scopeText} на Coursing Stats.`

  const keywords = [
    dogName,
    secondaryDogName,
    headerDog?.name_ru,
    headerDog?.name_lat,
    dogBreed,
    hasCoursingData ? 'курсинг' : null,
    hasRacingData ? 'бега борзых' : null,
    hasShowData ? 'выставки' : null,
    hasShowData ? 'РКФ' : null,
    hasDonino ? 'Донино' : null,
    'статистика',
    dogTitles,
  ]
    .filter(Boolean)
    .join(', ')

  const alternateNames = Array.from(
    new Set(
      [secondaryDogName, headerDog?.name_ru, headerDog?.name_lat].filter(
        (n): n is string => Boolean(n && n !== dogName),
      ),
    ),
  )

  return {
    dogName,
    displayName,
    dogBreed,
    profilePath,
    canonicalUrl,
    seoTitle,
    description,
    keywords,
    alternateNames,
  }
}

export function useDogProfileSeo(options: DogProfileSeoOptions) {
  const {
    headerDog,
    headerBreed,
    dog,
    showDog,
    competitionId,
    titles,
    hasCoursingData,
    hasRacingData,
    coursing,
    racing,
    hasSpeedRecords,
    hasCoursingRecords,
    hasShowData,
    speedStats,
    coursingStats,
  } = options

  return useMemo(
    () =>
      buildDogProfileSeo({
        headerDog,
        headerBreed,
        dog,
        showDog,
        competitionId,
        titles,
        hasCoursingData,
        hasRacingData,
        coursing,
        racing,
        hasSpeedRecords,
        hasCoursingRecords,
        hasShowData,
        speedStats,
        coursingStats,
      }),
    [
      headerDog,
      headerBreed,
      dog,
      showDog,
      competitionId,
      titles,
      hasCoursingData,
      hasRacingData,
      coursing,
      racing,
      hasSpeedRecords,
      hasCoursingRecords,
      hasShowData,
      speedStats,
      coursingStats,
    ],
  )
}
