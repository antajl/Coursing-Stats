import { useMemo } from 'react'
import type { CalendarEvent } from '../Events/eventListUtils'
import { getEventDiscipline, LEGEND_DOT_COLOR } from '../Events/eventListUtils'
import { WEEKDAY_HEADERS, type CalendarDay, type CalendarMonth } from './calendarUtils'

const MAX_DOTS = 2

interface CalendarYearGridProps {
  months: CalendarMonth[]
  events: CalendarEvent[]
  onDayClick: (iso: string) => void
}

function DayCell({
  day,
  dayEvents,
  onDayClick,
}: {
  day: CalendarDay
  dayEvents: CalendarEvent[]
  onDayClick: (iso: string) => void
}) {
  const hasEvents = dayEvents.length > 0
  if (!day.inMonth) {
    return <div className="min-h-[44px] w-full lg:min-h-[32px]" aria-hidden="true" />
  }
  return (
    <button
      type="button"
      disabled={!hasEvents}
      onClick={() => hasEvents && onDayClick(day.iso)}
      aria-label={hasEvents ? `${day.iso}: ${dayEvents.length} соб.` : undefined}
      className={`flex min-h-[44px] w-full flex-col items-center gap-0 rounded-sm px-0.5 py-0 text-center text-[10px] leading-tight transition-colors lg:min-h-[32px] ${
        day.isToday ? 'ring-1 ring-inset ring-camel-400' : ''
      } ${
        hasEvents ? 'cursor-pointer bg-camel-100/60 hover:bg-camel-100' : 'cursor-default'
      }`}
    >
      <span className={`${hasEvents ? 'font-bold text-charcoal-900' : 'font-medium'} ${day.isToday ? 'text-camel-800' : 'text-charcoal-700'}`}>
        {day.date.getDate()}
      </span>
      {hasEvents && (
        <span className="flex items-center gap-0.5">
          {dayEvents.slice(0, MAX_DOTS).map((e) => (
            <span
              key={e.id}
              className={`h-2 w-2 rounded-full ${LEGEND_DOT_COLOR[getEventDiscipline(e)] ?? LEGEND_DOT_COLOR.other}`}
            />
          ))}
          {dayEvents.length > MAX_DOTS && (
            <span className="text-[9px] font-semibold text-charcoal-500">+{dayEvents.length - MAX_DOTS}</span>
          )}
        </span>
      )}
    </button>
  )
}

export default function CalendarYearGrid({ months, events, onDayClick }: CalendarYearGridProps) {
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

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {months.map((month) => (
        <section
          key={month.monthIndex}
          className="rounded-xl border border-old-money-200 bg-white p-2 shadow-sm"
          aria-label={month.label}
        >
          <h3 className="mb-1 text-xs font-bold capitalize text-charcoal-900">{month.label}</h3>
          <div className="mb-0.5 flex justify-between text-[9px] font-semibold uppercase tracking-wide text-charcoal-400">
            {WEEKDAY_HEADERS.map((d) => (
              <span key={d} className="whitespace-nowrap">{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {month.weeks.flat().map((day) => (
              <DayCell
                key={day.iso}
                day={day}
                dayEvents={eventsByDay.get(day.iso) ?? []}
                onDayClick={onDayClick}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
