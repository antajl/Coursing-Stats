import { useMemo, useState, type MouseEvent as ReactMouseEvent } from 'react'
import type { CalendarEvent } from '../Events/eventListUtils'
import { WEEKDAY_HEADERS, eventsInMonth, type CalendarMonth } from './calendarUtils'
import { DayCell } from './CalendarDayCell'
import CalendarMonthPanel from './CalendarMonthPanel'

interface CalendarYearGridProps {
  months: CalendarMonth[]
  events: CalendarEvent[]
  favorites: Set<number>
  onToggleFavorite: (id: number) => void
  onDayClick: (iso: string, x: number, y: number) => void
  onDayHover: (iso: string, x: number, y: number) => void
  onDayLeave: () => void
}

export default function CalendarYearGrid({
  months,
  events,
  favorites,
  onToggleFavorite,
  onDayClick,
  onDayHover,
  onDayLeave,
}: CalendarYearGridProps) {
  const [expandedMonth, setExpandedMonth] = useState<number | null>(null)

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>()
    for (const month of months) {
      for (const day of month.weeks.flat()) {
        const dayEvents = events.filter((e) => {
          if (!e.date_start || e.date_start > day.iso) return false
          const end = e.date_end || e.date_start
          return day.iso <= end
        })
        if (dayEvents.length > 0) map.set(day.iso, dayEvents)
      }
    }
    return map
  }, [months, events])

  const handleSectionClick = (monthIndex: number) => (e: ReactMouseEvent<HTMLElement>) => {
    const target = e.target as Element | null
    // Клики по дням с событиями и по внутренностям панели не сворачивают/не разворачивают
    if (target?.closest?.('[data-day-cell], [data-month-panel]')) return
    setExpandedMonth((cur) => (cur === monthIndex ? null : monthIndex))
  }

  return (
    <div className="grid grid-cols-1 gap-x-1 gap-y-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {months.map((month) => {
        const expanded = expandedMonth === month.monthIndex
        return (
          <section
            key={month.monthIndex}
            onClick={handleSectionClick(month.monthIndex)}
            className={`relative rounded-xl border border-old-money-200 bg-white px-1 pb-2 pt-1 ${
              expanded ? 'col-span-full cursor-pointer' : 'cursor-pointer'
            }`}
            aria-label={month.label}
            aria-expanded={expanded}
          >
            <span className="absolute bottom-0 left-3 translate-y-1/2 whitespace-nowrap bg-white px-3 text-[11px] font-bold uppercase leading-none tracking-[0.08em] text-charcoal-400">
              {month.label}
            </span>
            <div className="grid grid-cols-7 text-center text-xs font-semibold uppercase leading-tight tracking-wide text-charcoal-400">
              {WEEKDAY_HEADERS.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {month.weeks.flat().map((day) => (
                <DayCell
                  key={day.iso}
                  day={day}
                  dayEvents={eventsByDay.get(day.iso) ?? []}
                  onDayClick={onDayClick}
                  onDayHover={onDayHover}
                  onDayLeave={onDayLeave}
                />
              ))}
            </div>
            {expanded && (
              <CalendarMonthPanel
                month={month}
                events={eventsInMonth(events, month.year, month.monthIndex)}
                favorites={favorites}
                onToggleFavorite={onToggleFavorite}
                onDayClick={onDayClick}
                onDayHover={onDayHover}
                onDayLeave={onDayLeave}
                onClose={() => setExpandedMonth(null)}
              />
            )}
          </section>
        )
      })}
    </div>
  )
}
