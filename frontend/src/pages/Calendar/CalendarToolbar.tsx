import { ChevronLeft, ChevronRight, Star } from 'lucide-react'
import { DISCIPLINE_OPTIONS } from '../Events/EventsToolbar'
import PageToolbar from '../../components/toolbar/PageToolbar'
import ToolbarTip from '../../components/toolbar/ToolbarTip'

const DISCIPLINE_DOT: Record<string, string> = {
  coursing: 'bg-forest-500',
  bzmp: 'bg-blue-500',
  racing: 'bg-rose-400',
  other: 'bg-amber-400',
}

const PILL_BASE =
  'inline-flex items-center gap-1.5 h-11 md:h-8 px-3.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap select-none'
const PILL_IDLE = 'cs-glass-pill'
const PILL_ACTIVE = 'cs-glass-pill-active !text-camel-950'

interface CalendarToolbarProps {
  year: number
  years: number[]
  onYearChange: (year: number) => void
  disciplines: ReadonlySet<string>
  onToggleDiscipline: (d: string) => void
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
  onlyFavorites,
  onToggleFavorites,
  favoritesCount,
}: CalendarToolbarProps) {
  const sortedYears = [...years].sort((a, b) => b - a)
  const yearIndex = sortedYears.indexOf(year)
  const pastYear = yearIndex >= 0 && yearIndex < sortedYears.length - 1 ? sortedYears[yearIndex + 1] : null
  const futureYear = yearIndex > 0 ? sortedYears[yearIndex - 1] : null

  const filters = (
    <div className="w-full min-w-0">
      <div className="flex flex-wrap items-center gap-1.5 md:gap-2 w-full min-w-0">
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => pastYear != null && onYearChange(pastYear)}
            disabled={pastYear == null}
            aria-label="Предыдущий год"
            className="inline-flex h-11 w-11 md:h-8 md:w-8 items-center justify-center rounded-full cs-glass-pill text-charcoal-700 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-default"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </button>
          <select
            value={year}
            onChange={(e) => onYearChange(Number(e.target.value))}
            aria-label="Год"
            className="h-11 md:h-8 rounded-full border border-old-money-300 bg-white px-2.5 text-xs font-semibold text-charcoal-800 focus:outline-none focus:ring-2 focus:ring-camel-400 cursor-pointer"
          >
            {sortedYears.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => futureYear != null && onYearChange(futureYear)}
            disabled={futureYear == null}
            aria-label="Следующий год"
            className="inline-flex h-11 w-11 md:h-8 md:w-8 items-center justify-center rounded-full cs-glass-pill text-charcoal-700 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-default"
          >
            <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div className="h-5 w-px bg-old-money-300 shrink-0" aria-hidden="true" />

        <div className="flex items-center gap-1.5 overflow-visible py-1 -my-1">
          {DISCIPLINE_OPTIONS.map((d) => {
            const active = disciplines.size === 0 || disciplines.has(d.value)
            return (
              <ToolbarTip key={d.value} label={d.tip}>
                <button
                  type="button"
                  onClick={() => onToggleDiscipline(d.value)}
                  aria-pressed={disciplines.has(d.value)}
                  className={`${PILL_BASE} ${active ? PILL_ACTIVE : PILL_IDLE}`}
                >
                  <span className={`h-2 w-2 rounded-full shrink-0 ${DISCIPLINE_DOT[d.value]}`} />
                  <span>{d.label}</span>
                </button>
              </ToolbarTip>
            )
          })}
        </div>

        <div className="h-5 w-px bg-old-money-300 shrink-0" aria-hidden="true" />

        <button
          type="button"
          onClick={onToggleFavorites}
          aria-pressed={onlyFavorites}
          className={`${PILL_BASE} ${onlyFavorites ? PILL_ACTIVE : PILL_IDLE}`}
        >
          <Star className={`h-3.5 w-3.5 ${onlyFavorites ? 'fill-camel-500 text-camel-600' : ''}`} aria-hidden />
          <span>Избранное{favoritesCount > 0 ? ` (${favoritesCount})` : ''}</span>
        </button>
      </div>
    </div>
  )

  return (
    <PageToolbar
      bare
      topRowClassName="flex-nowrap"
      filters={filters}
    />
  )
}
