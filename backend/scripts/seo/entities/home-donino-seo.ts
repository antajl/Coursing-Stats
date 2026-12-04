/**
 * Homepage and Donino analytics SEO HTML builders.
 */

import { escapeHtml } from '../html-shell.js'
import { toDogTitleCase, resolveDogNames } from './dog-seo.js'
import { hubNavHtml, type HubMeta } from './hub-seo.js'
import type { BreedSpeedRow } from './breeds-seo.js'

export interface HomeTopDogItem {
  dog_id: number
  name_ru?: string
  name_lat?: string
  breed?: string
  gold?: number
  silver?: number
  bronze?: number
  total_starts?: number
}

export interface DoninoBreedAnalyticsRow {
  breed: string
  maxSpeedKmh: number
  speedCount: number
  bestTime350: number | null
  timeCount: number
}

function formatKmh(speed: number): string {
  return speed % 1 === 0 ? `${speed} км/ч` : `${speed.toFixed(1)} км/ч`
}

export function buildHomeHubHtml(
  hub: Pick<HubMeta, 'path' | 'h1' | 'paragraph'>,
  topDogs: HomeTopDogItem[],
  topSpeedBreeds: BreedSpeedRow[],
): string {
  const dogsHtml = topDogs
    .slice(0, 5)
    .map((d) => {
      const { primary } = resolveDogNames(d.name_lat, d.name_ru)
      const name = primary || 'Собака'
      const breed = d.breed ? toDogTitleCase(d.breed) : ''
      const medals: string[] = []
      if (d.gold) medals.push(`золото: ${d.gold}`)
      if (d.silver) medals.push(`серебро: ${d.silver}`)
      if (d.bronze) medals.push(`бронза: ${d.bronze}`)
      const medalStr = medals.length > 0 ? ` (${medals.join(', ')})` : ''
      const startsStr = typeof d.total_starts === 'number' ? `, забегов: ${d.total_starts}` : ''
      return `<li><a href="/dog/${d.dog_id}/">${escapeHtml(name)}</a> — ${escapeHtml(breed)}${escapeHtml(medalStr)}${escapeHtml(startsStr)}</li>`
    })
    .join('\n')

  const speedRows = topSpeedBreeds.filter((b) => b.maxSpeed > 0).slice(0, 8)
  const breedsTableRows = speedRows
    .map(
      (b, idx) =>
        `<tr><td>${idx + 1}</td><td><a href="/breeds/${escapeHtml(b.slug)}/">${escapeHtml(b.nameRu)}</a></td><td>${escapeHtml(formatKmh(b.maxSpeed))}</td><td>${b.dogs}</td><td>${b.starts}</td></tr>`,
    )
    .join('\n')

  return [
    `<main>`,
    `<h1>${escapeHtml(hub.h1)}</h1>`,
    `<p>${escapeHtml(hub.paragraph)}</p>`,
    dogsHtml
      ? [
          `<section id="top-dogs">`,
          `<h2>Лидеры рейтинга курсинга и бегов 2026</h2>`,
          `<ol>`,
          dogsHtml,
          `</ol>`,
          `</section>`,
        ].join('\n')
      : '',
    speedRows.length > 0
      ? [
          `<section id="fastest-breeds">`,
          `<h2>Самые быстрые породы собак по замерам скорости</h2>`,
          `<table>`,
          `<thead><tr><th>Место</th><th>Порода</th><th>Макс. скорость</th><th>Собак</th><th>Забегов</th></tr></thead>`,
          `<tbody>`,
          breedsTableRows,
          `</tbody>`,
          `</table>`,
          `<p><a href="/breeds/">Весь рейтинг пород</a></p>`,
          `</section>`,
        ].join('\n')
      : '',
    `<section id="domains">`,
    `<h2>Разделы платформы Курсинг Статс</h2>`,
    `<ul>`,
    `<li><a href="/competitions/ranking/2026/"><strong>Соревнования РКФ</strong></a> — рейтинг собак, календарь состязаний и протоколы курсинга и бегов с 2015 года.</li>`,
    `<li><a href="/speed-records/2026/"><strong>Полигон Донино</strong></a> — радарные замеры пиковой скорости (км/ч), спринты на 350 м и клубный чемпионат.</li>`,
    `<li><a href="/shows/ranking/2026/"><strong>Выставки РКФ</strong></a> — архив сертификатных выставок, титулы (CAC, CACIB, ЧРКФ, BOB, BIS) и статистика судей.</li>`,
    `</ul>`,
    `</section>`,
    hubNavHtml(hub.path),
    `</main>`,
  ]
    .filter(Boolean)
    .join('\n')
}

export function buildDoninoAnalyticsHubHtml(
  hub: Pick<HubMeta, 'path' | 'h1' | 'paragraph'>,
  rows: DoninoBreedAnalyticsRow[],
): string {
  const topRows = rows.slice(0, 20)
  const tableRows = topRows
    .map((r) => {
      const speedText = r.maxSpeedKmh > 0 ? formatKmh(r.maxSpeedKmh) : '—'
      const timeText = r.bestTime350 !== null && r.bestTime350 > 0 ? `${r.bestTime350.toFixed(2)} с` : '—'
      return `<tr><td>${escapeHtml(r.breed)}</td><td>${escapeHtml(speedText)}</td><td>${r.speedCount}</td><td>${escapeHtml(timeText)}</td><td>${r.timeCount}</td></tr>`
    })
    .join('\n')

  return [
    `<main>`,
    `<h1>${escapeHtml(hub.h1)}</h1>`,
    `<p>${escapeHtml(hub.paragraph)}</p>`,
    topRows.length > 0
      ? [
          `<section id="donino-breed-speeds">`,
          `<h2>Скоростной спектр пород на полигоне Донино</h2>`,
          `<p>Инструментальные замеры максимальной скорости радаром (км/ч) и лучшее время прохождения круговой дистанции 350 м (секунды) по данным бегового полигона Донино.</p>`,
          `<table>`,
          `<thead><tr><th>Порода</th><th>Макс. скорость (км/ч)</th><th>Замеров радаром</th><th>Лучшее время 350 м</th><th>Забегов 350 м</th></tr></thead>`,
          `<tbody>`,
          tableRows,
          `</tbody>`,
          `</table>`,
          `</section>`,
        ].join('\n')
      : '',
    `<nav aria-label="Разделы Донино" class="hub-toc">`,
    `<ul>`,
    `<li><a href="/speed-records/"><strong>Рекорды скорости Донино</strong> — все замеры радаром и 350 м</a></li>`,
    `<li><a href="/donino/championship/"><strong>Клубный чемпионат Донино</strong> — результаты этапов и лиги</a></li>`,
    `</ul>`,
    `</nav>`,
    hubNavHtml(hub.path),
    `</main>`,
  ]
    .filter(Boolean)
    .join('\n')
}

export interface DoninoChampionshipStageSummary {
  id: number
  stage_num: number
  date_start: string
  title: string
  participants_count: number
  status: string
  winners: Array<{
    dog_name: string
    breed: string
    league?: string
    time?: number | null
  }>
}

export function buildDoninoChampionshipHubHtml(
  hub: Pick<HubMeta, 'path' | 'h1' | 'paragraph'>,
  stages: DoninoChampionshipStageSummary[],
): string {
  const stageItems = stages
    .map((s) => {
      const titleLink = s.id
        ? `<a href="/event/${s.id}/"><strong>${escapeHtml(s.title)}</strong></a>`
        : `<strong>${escapeHtml(s.title)}</strong>`
      const meta = [s.date_start, s.participants_count > 0 ? `участников: ${s.participants_count}` : '']
        .filter(Boolean)
        .join(', ')
      const topWinners = (s.winners || [])
        .slice(0, 3)
        .map((w) => {
          const name = toDogTitleCase(w.dog_name)
          const breed = w.breed ? toDogTitleCase(w.breed) : ''
          const timeStr = typeof w.time === 'number' && w.time > 0 ? `, ${w.time.toFixed(2)} с` : ''
          return `${name}${breed ? ` (${breed})` : ''}${timeStr}`
        })
        .join('; ')
      const winnersHtml = topWinners ? `<p>Победители: ${escapeHtml(topWinners)}</p>` : ''
      return `<li>${titleLink}${meta ? ` — ${escapeHtml(meta)}` : ''}${winnersHtml}</li>`
    })
    .join('\n')

  return [
    `<main>`,
    `<h1>${escapeHtml(hub.h1)}</h1>`,
    `<p>${escapeHtml(hub.paragraph)}</p>`,
    stages.length > 0
      ? [
          `<section id="championship-stages">`,
          `<h2>Этапы клубного чемпионата Донино (350 м)</h2>`,
          `<p>Серия турниров по рейсингу со стартом из боксов и электронным фотофинишем. Распределение по лигам: «Прогресс», «Чемпионов», «Абсолют».</p>`,
          `<ul>`,
          stageItems,
          `</ul>`,
          `</section>`,
        ].join('\n')
      : '',
    `<nav aria-label="Разделы Донино" class="hub-toc">`,
    `<ul>`,
    `<li><a href="/speed-records/"><strong>Рекорды скорости Донино</strong> — радарные замеры (км/ч) и 350 м</a></li>`,
    `<li><a href="/donino/analytics/"><strong>Аналитика полигона Донино</strong> — скоростной спектр пород</a></li>`,
    `</ul>`,
    `</nav>`,
    hubNavHtml(hub.path),
    `</main>`,
  ]
    .filter(Boolean)
    .join('\n')
}
