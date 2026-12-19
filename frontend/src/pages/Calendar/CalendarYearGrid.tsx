import { useMemo } from 'react'
import { getEventDiscipline, type CalendarEvent } from '../Events/eventListUtils'
import { WEEKDAY_HEADERS, type CalendarDay, type CalendarMonth } from './calendarUtils'

const DAY_RING_COLOR: Record<string, string> = {
  coursing: 'border-forest-400',
  bzmp: 'border-blue-500',
  racing: 'border-rose-400',
  other: 'border-amber-400',
  mixed: 'border-charcoal-300',
}

function dayRingColor(events: CalendarEvent[]): string {
  const disciplines = new Set(events.map(getEventDiscipline))
  if (disciplines.size === 1) {
    const d = [...disciplines][0]
    return DAY_RING_COLOR[d] ?? DAY_RING_COLOR.mixed
  }
  return DAY_RING_COLOR.mixed
}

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
    return <div className="min-h-[44px] w-full lg:min-h-[24px]" aria-hidden="true" />
  }
  return (
    <button
      type="button"
      disabled={!hasEvents}
      onClick={() => hasEvents && onDayClick(day.iso)}
      aria-label={hasEvents ? `${day.iso}: ${dayEvents.length} соб.` : undefined}
      className={`flex min-h-[44px] w-full flex-col items-center gap-0 rounded-sm px-0.5 py-0 text-center text-[10px] leading-tight transition-colors lg:min-h-[24px] ${
        day.isToday ? 'ring-1 ring-inset ring-camel-400' : ''
      } ${
        hasEvents ? 'cursor-pointer hover:bg-camel-100/70' : 'cursor-default'
      }`}
    >
      {hasEvents ? (
        <span
          className={`flex h-5 w-5 items-center justify-center rounded-full border-2 font-bold text-charcoal-900 ${dayRingColor(dayEvents)}`}
        >
          {day.date.getDate()}
        </span>
      ) : (
        <span className={`font-medium ${day.isToday ? 'text-camel-800' : 'text-charcoal-700'}`}>
          {day.date.getDate()}
        </span>
      )}
      {hasEvents && dayEvents.length > 1 && (
        <span className="text-[8px] font-semibold leading-none text-charcoal-400">
          {dayEvents.length}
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
          <div className="mb-0.5 grid grid-cols-7 text-center text-[9px] font-semibold uppercase tracking-wide text-charcoal-400">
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
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
