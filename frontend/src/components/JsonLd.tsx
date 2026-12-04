import { useEffect } from 'react'
import { Helmet } from 'react-helmet-async'

interface JsonLdProps {
  data: Record<string, unknown>
}

function normalizeJsonLdGraph(data: Record<string, unknown>): Record<string, unknown> {
  if (!Array.isArray(data['@graph'])) return data
  return {
    ...data,
    '@graph': data['@graph'].map((item) => {
      if (item && typeof item === 'object' && '@context' in item) {
        const { '@context': _ctx, ...rest } = item as Record<string, unknown>
        return rest
      }
      return item
    }),
  }
}

export function JsonLd({ data }: JsonLdProps) {
  useEffect(() => {
    const stale = document.head.querySelectorAll('script[type="application/ld+json"]:not([data-rh])')
    stale.forEach((node) => node.remove())
  }, [])

  return (
    <Helmet>
      <script type="application/ld+json">{JSON.stringify(normalizeJsonLdGraph(data))}</script>
    </Helmet>
  )
}

export function breadcrumbListSchema(items: { name: string; url: string }[]): Record<string, unknown> {
  const origin = 'https://coursing-stats.ru'
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url.startsWith('http') ? item.url : `${origin}${item.url}`,
    })),
  }
}

export function faqPageSchema(faqs: { question: string; answer: string }[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  }
}

export function personSchema({
  name,
  jobTitle,
  url,
  description,
  worksFor = 'Российская Кинологическая Федерация (РКФ)',
  alternateName,
  city,
}: {
  name: string
  jobTitle: string
  url: string
  description?: string
  worksFor?: string
  alternateName?: string[]
  city?: string | null
}): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name,
    jobTitle,
    url,
    ...(alternateName && alternateName.length > 0 ? { alternateName } : {}),
    ...(city ? { address: { '@type': 'PostalAddress', addressLocality: city } } : {}),
    ...(description ? { description } : {}),
    ...(worksFor
      ? {
          worksFor: {
            '@type': 'Organization',
            name: worksFor,
          },
        }
      : {}),
  }
}

export function profilePageSchema(options: {
  url: string
  name: string
  alternateName?: string | string[] | null
  description?: string
  breed?: string
}): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemPage',
    '@id': options.url,
    url: options.url,
    name: options.name,
    ...(options.description ? { description: options.description } : {}),
    mainEntity: {
      '@type': 'Thing',
      name: options.name,
      ...(options.alternateName ? { alternateName: options.alternateName } : {}),
      ...(options.breed ? { description: `Порода: ${options.breed}` } : {}),
      url: options.url,
    },
  }
}

export const itemPageSchema = profilePageSchema

function toIsoDate(dateStr?: string | null): string | null {
  if (!dateStr) return null
  const s = String(dateStr).trim()
  const dmy4 = s.match(/^(\d{2})[./](\d{2})[./](\d{4})$/)
  if (dmy4) {
    return `${dmy4[3]}-${dmy4[2]}-${dmy4[1]}`
  }
  const dmy2 = s.match(/^(\d{2})[./](\d{2})[./](\d{2})$/)
  if (dmy2) {
    const yr = parseInt(dmy2[3], 10)
    const fullYr = yr < 50 ? 2000 + yr : 1900 + yr
    return `${fullYr}-${dmy2[2]}-${dmy2[1]}`
  }
  const iso = s.match(/^(\d{4}-\d{2}-\d{2})/)
  if (iso) {
    return iso[1]
  }
  const embedded4 = s.match(/(?:^|[^\d])(\d{2})\.(\d{2})\.(\d{4})(?:[^\d]|$)/)
  if (embedded4) {
    return `${embedded4[3]}-${embedded4[2]}-${embedded4[1]}`
  }
  const embedded2 = s.match(/(?:^|[^\d])(\d{2})\.(\d{2})\.(\d{2})(?:[^\d]|$)/)
  if (embedded2) {
    const yr = parseInt(embedded2[3], 10)
    const fullYr = yr < 50 ? 2000 + yr : 1900 + yr
    return `${fullYr}-${embedded2[2]}-${embedded2[1]}`
  }
  return null
}

export function sportsEventSchema(options: {
  url: string
  name: string
  startDate?: string | null
  endDate?: string | null
  location?: string | null
  organizer?: string | null
  organizerUrl?: string | null
  description?: string
}): Record<string, unknown> {
  const startIso = toIsoDate(options.startDate)
  if (!startIso) {
    return itemPageSchema({
      url: options.url,
      name: options.name,
      description: options.description,
    })
  }
  const endIso = toIsoDate(options.endDate) || startIso

  return {
    '@context': 'https://schema.org',
    '@type': 'SportsEvent',
    '@id': options.url,
    url: options.url,
    name: options.name,
    startDate: startIso,
    ...(endIso ? { endDate: endIso } : {}),
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    organizer: {
      '@type': 'Organization',
      name: options.organizer || 'Российская кинологическая федерация (РКФ)',
      url: options.organizerUrl || 'https://rkf.org.ru',
    },
    ...(options.location
      ? {
          location: {
            '@type': 'Place',
            name: options.location,
            address: {
              '@type': 'PostalAddress',
              addressLocality: options.location,
              addressCountry: 'RU',
            },
          },
        }
      : {}),
    ...(options.description ? { description: options.description } : {}),
  }
}

// Organization schema для Курсинг Статс
export const organizationSchema = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'Курсинг Статс',
  alternateName: ['Coursing Stats', 'coursing-stats.ru'],
  url: 'https://coursing-stats.ru/',
  logo: 'https://coursing-stats.ru/apple-touch-icon.png',
  description:
    'Рейтинги и статистика собак в России: курсинг и бега борзых, рекорды Донино, выставки РКФ, профили и судьи.',
  sameAs: [
    'https://t.me/coursing_stats_bot',
    'https://github.com/antajl/Coursing-Stats'
  ],
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'customer service',
    url: 'https://coursing-stats.ru/'
  }
}

// WebSite schema
export const webSiteSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'Курсинг Статс',
  alternateName: ['Coursing Stats', 'КурсингСтатс', 'coursing-stats.ru'],
  url: 'https://coursing-stats.ru/',
  description:
    'Рейтинги собак по курсингу и бегам борзых, рекорды Донино, выставки РКФ, профили и статистика судей.',
  potentialAction: {
    '@type': 'SearchAction',
    target: 'https://coursing-stats.ru/competitions/ranking/2026/?search={search_term_string}',
    'query-input': 'required name=search_term_string'
  }
}

// Dataset schema для замеров скорости полигона Донино
export const doninoDatasetSchema = {
  '@context': 'https://schema.org',
  '@type': 'Dataset',
  '@id': 'https://coursing-stats.ru/speed-records/#dataset',
  name: 'База инструментальных замеров скорости собак пород борзых (Полигон Донино)',
  description:
    'База радарных замеров пиковой скорости (км/ч) и времени спринта на 350 м радаром Stalker Pro II бегового клуба «Курсинг в Донино» с 2017 по 2026 год.',
  url: 'https://coursing-stats.ru/speed-records/',
  license: 'https://creativecommons.org/licenses/by/4.0/',
  isAccessibleForFree: true,
  keywords: [
    'курсинг',
    'бега борзых',
    'скорость собак',
    'радар Донино',
    'салюки',
    'уиппет',
    'русская псовая борзая',
    'басенджи',
    'левретка',
  ],
  creator: {
    '@type': 'Organization',
    name: 'Беговой клуб «Курсинг в Донино»',
    url: 'https://coursing-stats.ru/speed-records/',
  },
  distribution: [
    {
      '@type': 'DataDownload',
      encodingFormat: 'application/json',
      contentUrl: 'https://coursing-stats.ru/data/v1/donino/speed_records.json',
    },
    {
      '@type': 'DataDownload',
      encodingFormat: 'application/json',
      contentUrl: 'https://coursing-stats.ru/data/v1/donino/coursing_records.json',
    },
  ],
  temporalCoverage: '2017/2026',
  spatialCoverage: 'Донино, Раменский район, Московская область, Россия',
}
