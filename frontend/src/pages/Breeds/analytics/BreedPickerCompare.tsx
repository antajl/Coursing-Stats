import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronDown } from 'lucide-react'
import { getBreedFciGroup, FCI_GROUPS } from '../../../lib/fciGroups'
import { formatSpeedText, getBreedDisciplinesText } from '../../../components/BreedCard/types'
import ModernDropdown from '../../../components/ui/ModernDropdown'
import type { BreedHubDefinition } from '../../../lib/breed-hubs-data'
import type { StatsMap } from './aggregates'

export interface BreedPickerCompareProps {
  breeds: BreedHubDefinition[]
  statsMap: StatsMap
}

interface CompareRow {
  label: string
  value: (slug: string) => string
  /** Числовое значение для поиска победителя в строке; undefined — без акцента. */
  score?: (slug: string) => number | null
}

const percent = (part: number, total: number): string =>
  total > 0 ? `${((part / total) * 100).toFixed(1)}%` : '—'

// Строки сравнения формируются в компоненте (нужен statsMap), здесь только порядок метрик.
const METRIC_ORDER = [
  'speed',
  'dogs',
  'starts',
  'gold',
  'goldPerStart',
  'startsPerDog',
  'seasons',
  'champion',
  'group',
  'disciplines',
] as const

type MetricId = (typeof METRIC_ORDER)[number]

const SELECT_DEFAULTS: [string, string, string] = ['whippet', 'saluki', '']

export default function BreedPickerCompare({ breeds, statsMap }: BreedPickerCompareProps) {
  const [picked, setPicked] = useState<[string, string, string]>(SELECT_DEFAULTS)

  const selected = useMemo(() => {
    return picked
      .map((slug) => breeds.find((b) => b.slug === slug))
      .filter((b): b is BreedHubDefinition => !!b)
  }, [picked, breeds])

  const metricRows = useMemo(() => {
    return METRIC_ORDER.map((id) => buildRow(id, statsMap)).filter((r): r is CompareRow => !!r)
  }, [statsMap])

  if (selected.length === 0) return null

  const updatePick = (index: number, slug: string) => {
    setPicked((prev) => {
      const next: [string, string, string] = [...prev]
      next[index] = slug
      // Не допускаем дублей одной породы в сравнении
      for (let i = 0; i < next.length; i++) {
        if (i !== index && next[i] === slug) next[i] = ''
      }
      return next
    })
  }

  return (
    <section
      aria-labelledby="compare-heading"
      className="bg-white rounded-xl border border-cream-300 p-4 sm:p-5"
    >
      <h2 id="compare-heading" className="font-bold text-charcoal-900 mb-3 text-base sm:text-lg">
        Сравнение пород
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3">
        {picked.map((slug, index) => {
          const selectedBreed = breeds.find((b) => b.slug === slug)
          return (
            <div key={index} className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-500">
                Порода {index + 1}
              </span>
              <ModernDropdown
                portal
                closeOnScroll
                className="w-full"
                trigger={
                  <button
                    type="button"
                    aria-label={`Порода ${index + 1}: ${selectedBreed ? selectedBreed.nameRu : 'не выбрана'}`}
                    className="flex h-11 w-full items-center justify-between gap-2 rounded-lg border border-old-money-300 bg-white px-2.5 text-left text-xs sm:text-sm text-charcoal-800 hover:border-camel-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-camel-500/60 transition-colors cursor-pointer"
                  >
                    <span className="truncate">{selectedBreed ? selectedBreed.nameRu : '— не выбрана —'}</span>
                    <ChevronDown className="h-4 w-4 shrink-0 text-charcoal-500" aria-hidden="true" />
                  </button>
                }
              >
                {(close) => (
                  <div className="max-h-64 min-w-[220px] overflow-y-auto overscroll-contain py-1" role="listbox" aria-label={`Порода ${index + 1}`}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={slug === ''}
                      onClick={() => {
                        updatePick(index, '')
                        close()
                      }}
                      className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                        slug === ''
                          ? 'bg-camel-50 font-semibold text-camel-900'
                          : 'text-charcoal-600 hover:bg-cream-100'
                      }`}
                    >
                      <span>— не выбрана —</span>
                      {slug === '' && <Check className="h-3.5 w-3.5 shrink-0 text-camel-700" aria-hidden="true" />}
                    </button>
                    {breeds.map((b) => {
                      const active = b.slug === slug
                      return (
                        <button
                          key={b.slug}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            updatePick(index, b.slug)
                            close()
                          }}
                          className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                            active
                              ? 'bg-camel-50 font-semibold text-camel-900'
                              : 'text-charcoal-700 hover:bg-cream-100'
                          }`}
                        >
                          <span className="truncate">{b.nameRu}</span>
                          {active && <Check className="h-3.5 w-3.5 shrink-0 text-camel-700" aria-hidden="true" />}
                        </button>
                      )
                    })}
                  </div>
                )}
              </ModernDropdown>
            </div>
          )
        })}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs sm:text-sm">
          <thead>
            <tr className="text-left text-charcoal-500 border-b border-old-money-100">
              <th scope="col" className="px-2 sm:px-4 py-2 sm:py-2.5 font-semibold">
                Метрика
              </th>
              {selected.map((b) => (
                <th key={b.slug} scope="col" className="px-2 sm:px-4 py-2 sm:py-2.5 font-semibold">
                  <Link
                    to={`/breeds/${b.slug}`}
                    title={b.nameRu}
                    className="inline-flex items-center min-h-[44px] max-w-[72px] sm:max-w-none truncate text-charcoal-800 hover:text-camel-800 hover:underline underline-offset-2"
                  >
                    {b.nameRu}
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-old-money-100">
            {metricRows.map((row) => {
              const scores = selected.map((b) => row.score?.(b.slug) ?? null)
              const best =
                scores.filter((v): v is number => v !== null).length > 1
                  ? Math.max(...scores.filter((v): v is number => v !== null))
                  : null
              return (
                <tr key={row.label} className="hover:bg-cream-50/60 transition-colors">
                  <td className="px-2 sm:px-4 py-2 sm:py-2.5 text-charcoal-600">
                    <span className="font-semibold text-charcoal-800">{row.label}</span>
                  </td>
                  {selected.map((b, i) => {
                    const isBest = best !== null && scores[i] === best
                    return (
                      <td
                        key={b.slug}
                        className={`px-2 sm:px-4 py-2 sm:py-2.5 tabular-nums whitespace-nowrap ${
                          isBest
                            ? 'font-bold text-camel-800'
                            : 'text-charcoal-700'
                        }`}
                      >
                        {row.value(b.slug)}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function buildRow(id: MetricId, statsMap: StatsMap): CompareRow | null {
  const stat = (slug: string) => statsMap[slug]

  switch (id) {
    case 'speed':
      return {
        label: 'Рекорд скорости',
        value: (s) => formatSpeedText(stat(s)?.maxSpeed || undefined),
        score: (s) => stat(s)?.maxSpeed || null,
      }
    case 'dogs':
      return {
        label: 'Собак в забегам',
        value: (s) => (stat(s)?.dogs ?? 0).toLocaleString('ru-RU'),
        score: (s) => stat(s)?.dogs ?? null,
      }
    case 'starts':
      return {
        label: 'Забегов всего',
        value: (s) => (stat(s)?.starts ?? 0).toLocaleString('ru-RU'),
        score: (s) => stat(s)?.starts ?? null,
      }
    case 'gold':
      return {
        label: 'Золотых медалей',
        value: (s) => (stat(s)?.gold ?? 0).toLocaleString('ru-RU'),
        score: (s) => stat(s)?.gold ?? null,
      }
    case 'goldPerStart':
      return {
        label: 'Золота на забег',
        value: (s) => percent(stat(s)?.gold ?? 0, stat(s)?.starts ?? 0),
        score: (s) => {
          const st = stat(s)
          return st && st.starts > 0 ? st.gold / st.starts : null
        },
      }
    case 'startsPerDog':
      return {
        label: 'Забегов на собаку',
        value: (s) => {
          const st = stat(s)
          return st && st.dogs > 0 ? (st.starts / st.dogs).toFixed(1) : '—'
        },
        score: (s) => {
          const st = stat(s)
          return st && st.dogs > 0 ? st.starts / st.dogs : null
        },
      }
    case 'seasons':
      return {
        label: 'Сезонов в списке',
        value: (s) => String(stat(s)?.seasonsCount ?? 0),
        score: (s) => stat(s)?.seasonsCount ?? null,
      }
    case 'champion':
      return {
        label: 'Чемпион последнего сезона',
        value: (s) => {
          const l = stat(s)?.latestLeader
          return l?.dog_name ? `${l.dog_name} (${l.year})` : '—'
        },
      }
    case 'group':
      return {
        label: 'Группа FCI',
        value: (s) => {
          const g = getBreedFciGroup(s)
          const info = FCI_GROUPS[g]
          return info ? `${g} · ${info.shortName}` : String(g)
        },
      }
    case 'disciplines':
      return {
        label: 'Дисциплины',
        value: (s) => getBreedDisciplinesText(s, getBreedFciGroup(s)),
      }
    default:
      return null
  }
}