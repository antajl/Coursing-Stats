/**
 * Breeds directory & speed ranking SEO HTML and JSON-LD.
 */

import {
  SITE_ORIGIN,
  escapeHtml,
  breadcrumbJsonLd,
} from '../html-shell.js'
import { hubNavHtml, type HubMeta } from './hub-seo.js'

export interface BreedSpeedRow {
  slug: string
  nameRu: string
  maxSpeed: number
  dogs: number
  starts: number
}

export interface BreedHubLink {
  slug: string
  nameRu: string
}

export const DEFAULT_BREEDS_FAQS = [
  {
    question: 'Какая порода собак самая быстрая в бегах по реальным замерам?',
    answer:
      'По данным инструментальных замеров и протоколов бегов на Курсинг Статс лидируют уиппеты (до 65 км/ч в пике), грейхаунды (до 67–72 км/ч), русские псовые борзые и салюки (до 55–58 км/ч), а также басенджи, левретки и хортые борзые.',
  },
  {
    question: 'Как формируется рейтинг собак и пород в бегах и курсинге?',
    answer:
      'Сводный рейтинг строится автоматически на основе открытых протоколов состязаний РКФ и радарных замеров скорости с 2015 года. Учитываются пиковая скорость (км/ч), количество участников, число проведённых забегов и золотые медали.',
  },
  {
    question: 'Какие породы участвуют в собачьих бегах и курсинге в России?',
    answer:
      'В состязаниях участвуют не только борзые 10-й группы FCI (уиппет, салюки, РПБ, левретка, грейхаунд, афган), но и примитивные породы 5-й группы (басенджи, фараонова собака, чирнеко, поденко), а также родезийские риджбеки и спортивные породы в зачёте БЗМП.',
  },
  {
    question: 'Чем бега борзых (рейсинг) отличаются от курсинга?',
    answer:
      'В бегах (рейсинге) собаки стартуют из боксов по овальному треку, а победитель определяется по чистому времени и фотофинишу. В курсинге собаки бегут по пересечённой местности за механической приманкой, где судьи оценивают скорость, азарт, маневренность, выносливость и преследование.',
  },
]

export function buildBreedsHubHtml(
  hub: Pick<HubMeta, 'path' | 'h1' | 'paragraph'>,
  speedRows: BreedSpeedRow[],
  allBreeds: BreedHubLink[],
): string {
  const topSpeedRows = speedRows.filter((r) => r.maxSpeed > 0).slice(0, 25)

  const tableRowsHtml = topSpeedRows
    .map((r, idx) => {
      const speedText = r.maxSpeed % 1 === 0 ? `${r.maxSpeed} км/ч` : `${r.maxSpeed.toFixed(1)} км/ч`
      return `<tr><td>${idx + 1}</td><td><a href="/breeds/${escapeHtml(r.slug)}/">${escapeHtml(r.nameRu)}</a></td><td>${escapeHtml(speedText)}</td><td>${r.dogs}</td><td>${r.starts}</td></tr>`
    })
    .join('\n')

  const breedLinksHtml = allBreeds
    .map((b) => `<li><a href="/breeds/${escapeHtml(b.slug)}/">${escapeHtml(b.nameRu)}</a></li>`)
    .join('\n')

  const faqHtml = DEFAULT_BREEDS_FAQS.map(
    (f) => `<article><h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p></article>`,
  ).join('\n')

  return [
    `<main>`,
    `<h1>${escapeHtml(hub.h1)}</h1>`,
    `<p>${escapeHtml(hub.paragraph)}</p>`,
    topSpeedRows.length > 0
      ? [
          `<section id="speed-ranking">`,
          `<h2>Рейтинг самых быстрых пород собак по замерам скорости (км/ч)</h2>`,
          `<p>Сравнение пород по максимальной зафиксированной скорости в забегах и на радарных замерах. В рейтинг включены породы с подтверждёнными результатами на турнирах и треках.</p>`,
          `<table>`,
          `<thead><tr><th>Место</th><th>Порода</th><th>Макс. скорость</th><th>Собак</th><th>Забегов</th></tr></thead>`,
          `<tbody>`,
          tableRowsHtml,
          `</tbody>`,
          `</table>`,
          `</section>`,
        ].join('\n')
      : '',
    `<section id="all-breeds">`,
    `<h2>Все породы в курсинге, бегах и выставках (${allBreeds.length})</h2>`,
    `<ul>`,
    breedLinksHtml,
    `</ul>`,
    `</section>`,
    `<section id="faq">`,
    `<h2>Частые вопросы о рейтинге собак в бегах</h2>`,
    faqHtml,
    `</section>`,
    hubNavHtml(hub.path),
    `</main>`,
  ]
    .filter(Boolean)
    .join('\n')
}

export function breedsHubJsonLd(
  faqs: Array<{ question: string; answer: string }> = DEFAULT_BREEDS_FAQS,
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbJsonLd([
        { name: 'Главная', url: '/' },
        { name: 'Рейтинг пород', url: '/breeds/' },
      ]),
      {
        '@type': 'ItemPage',
        '@id': `${SITE_ORIGIN}/breeds/#page`,
        url: `${SITE_ORIGIN}/breeds/`,
        name: 'Рейтинг пород собак в бегах и курсинге: скорость (км/ч) и статистика',
        description:
          'Рейтинг самых быстрых пород собак по реальным замерам скорости в бегах и курсинге с 2015 года.',
        inLanguage: 'ru-RU',
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: f.answer,
          },
        })),
      },
    ],
  }
}
