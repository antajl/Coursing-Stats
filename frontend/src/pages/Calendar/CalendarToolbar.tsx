import { ChevronLeft, ChevronRight, Star } from 'lucide-react'
import { DISCIPLINE_OPTIONS } from '../Events/EventsToolbar'

const DISCIPLINE_DOT: Record<string, string> = {
  coursing: 'bg-forest-500',
  bzmp: 'bg-blue-500',
  racing: 'bg-rose-400',
  other: 'bg-amber-400',
}

interface CalendarToolbarProps {
  year: number
  years: number[]
  onYearChange: (year: number) => void
  disciplines: ReadonlySet<string>
  onToggleDiscipline: (d: string) => void
  onlyFuture: boolean
  onToggleFuture: () => void
  onlyFavorites: boolean
  onToggleFavorites: () => void
  favoritesCount: number
}

export default function CalendarToolbar({
  year,
  years,
  onYearChange,
  disciplines,
  onToggleDiscipline,
  onlyFuture,
  onToggleFuture,
  onlyFavorites,
  onToggleFavorites,
  favoritesCount,
}: CalendarToolbarProps) {
  const sortedYears = [...years].sort((a, b) => b - a)
  const yearIndex = sortedYears.indexOf(year)
  const prevYear = yearIndex > 0 ? sortedYears[yearIndex - 1] : null
  const nextYear = yearIndex >= 0 && yearIndex < sortedYears.length - 1 ? sortedYears[yearIndex + 1] : null

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => prevYear != null && onYearChange(prevYear)}
          disabled={prevYear == null}
          aria-label="Предыдущий год"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-camel-300 text-camel-800 hover:bg-camel-50 disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </button>
        <select
          value={year}
          onChange={(e) => onYearChange(Number(e.target.value))}
          aria-label="Год"
          className="h-11 rounded-full border border-camel-300 bg-white px-3 text-sm font-semibold text-charcoal-800 focus:outline-none focus:ring-2 focus:ring-camel-400"
        >
          {sortedYears.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => nextYear != null && onYearChange(nextYear)}
          disabled={nextYear == null}
          aria-label="Следующий год"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-camel-300 text-camel-800 hover:bg-camel-50 disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      </div>

      <div className="h-5 w-px bg-old-money-300" aria-hidden="true" />

      <div className="flex items-center gap-1.5">
        {DISCIPLINE_OPTIONS.map((d) => {
          const active = disciplines.has(d.value)
          const allActive = disciplines.size === 0
          return (
            <button
              key={d.value}
              type="button"
              onClick={() => onToggleDiscipline(d.value)}
              aria-pressed={active || allActive}
              className={`inline-flex h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-all ${
                allActive || active ? 'cs-glass-pill-active !text-camel-950' : 'cs-glass-pill'
              }`}
            >
              <span className={`h-2 w-2 rounded-full shrink-0 ${DISCIPLINE_DOT[d.value]}`} />
              <span>{d.label}</span>
            </button>
          )
        })}
      </div>

      <div className="h-5 w-px bg-old-money-300" aria-hidden="true" />

      <button
        type="button"
        onClick={onToggleFuture}
        aria-pressed={onlyFuture}
        className={`inline-flex h-11 items-center rounded-full px-3.5 text-xs font-semibold transition-all ${
          onlyFuture ? 'cs-glass-pill-active !text-camel-950' : 'cs-glass-pill'
        }`}
      >
        Только будущие
      </button>

      <button
        type="button"
        onClick={onToggleFavorites}
        aria-pressed={onlyFavorites}
        className={`inline-flex h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-all ${
          onlyFavorites ? 'cs-glass-pill-active !text-camel-950' : 'cs-glass-pill'
        }`}
      >
        <Star className={`h-3.5 w-3.5 ${onlyFavorites ? 'fill-camel-500 text-camel-600' : ''}`} aria-hidden />
        <span>Избранное{favoritesCount > 0 ? ` (${favoritesCount})` : ''}</span>
      </button>
    </div>
  )
}
