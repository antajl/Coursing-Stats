import { Link } from 'react-router-dom'
import type { RankedBreed } from './aggregates'

export interface RankedBreedsChartProps {
  /** Стабильный HTML id секции (без пробелов): chart-speed, chart-starts и т.п. */
  chartId?: string
  title?: string
  rows: RankedBreed[]
  formatValue: (value: number) => string
  emptyText?: string
  /** Строка-вывод под заголовком (приём GOV.UK: заголовок несёт смысл). */
  caption?: string
  /** Без обёртки-карточки и заголовка — для встраивания в чужую секцию. */
  bare?: boolean
}

export default function RankedBreedsChart({
  chartId,
  title,
  rows,
  formatValue,
  caption,
  emptyText = 'Недостаточно данных для построения рейтинга',
  bare = false,
}: RankedBreedsChartProps) {
  const maxValue = Math.max(...rows.map((r) => r.value), 1)

  const body = rows.length === 0 ? (
    <p className="text-sm text-charcoal-500">{emptyText}</p>
  ) : (
    <div className="space-y-0.5">
      {rows.map((row, index) => (
        <Link
          key={row.slug}
          to={`/breeds/${row.slug}`}
          aria-label={`${index + 1}-е место: ${row.nameRu}, ${formatValue(row.value)}`}
          className="group flex items-center gap-2 sm:gap-3 min-h-[44px] lg:min-h-0 lg:py-1 rounded-lg px-1 -mx-1 hover:bg-cream-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-camel-500/60 transition-colors"
        >
          <span
            className="shrink-0 w-5 text-right text-xs tabular-nums text-charcoal-500"
            aria-hidden
          >
            {index + 1}.
          </span>
          <span
            title={row.nameRu}
            className="shrink-0 w-24 sm:w-32 text-right text-xs sm:text-sm text-charcoal-700 group-hover:text-camel-800 group-hover:underline underline-offset-2 transition-colors truncate"
          >
            {row.nameRu}
          </span>
          <span
            className="flex-1 bg-cream-200 rounded-full h-2 sm:h-2.5 overflow-hidden"
            aria-hidden
          >
            <span
              className="block bg-gradient-to-r from-camel-400 to-camel-600 h-full rounded-full"
              style={{ width: `${(row.value / maxValue) * 100}%` }}
            />
          </span>
          <span className="shrink-0 w-16 sm:w-24 text-right text-xs sm:text-sm font-semibold text-charcoal-800 tabular-nums">
            {formatValue(row.value)}
          </span>
        </Link>
      ))}
    </div>
  )

  if (bare) return <div>{body}</div>

  return (
    <section
      aria-labelledby={chartId}
      className="bg-white rounded-xl border border-cream-300 p-4 sm:p-6"
    >
      {title && (
        <h2 id={chartId} className="font-bold text-charcoal-900 mb-1 text-base sm:text-lg">
          {title}
        </h2>
      )}
      {caption && <p className="mb-3 text-xs sm:text-sm text-charcoal-500">{caption}</p>}
      {body}
    </section>
  )
}
