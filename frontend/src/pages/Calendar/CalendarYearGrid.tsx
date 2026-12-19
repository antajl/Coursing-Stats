import { useMemo } from 'react'
import { getEventDiscipline, type CalendarEvent } from '../Events/eventListUtils'
import { WEEKDAY_HEADERS, getApprovalBadge, type CalendarDay, type CalendarMonth } from './calendarUtils'

const DISCIPLINE_HEX: Record<string, string> = {
  coursing: '#7a9f7d',
  bzmp: '#3498db',
  racing: '#fb7185',
  other: '#fbbf24',
}
const DISCIPLINE_ORDER = ['coursing', 'bzmp', 'racing', 'other']

function dayPieGradient(events: CalendarEvent[]): string {
  const present = new Set(events.map(getEventDiscipline))
  const colors = DISCIPLINE_ORDER.filter((d) => present.has(d)).map((d) => DISCIPLINE_HEX[d])
  if (colors.length === 0) return DISCIPLINE_HEX.other
  const step = 100 / colors.length
  const stops = colors.map((c, i) => `${c} ${i * step}% ${(i + 1) * step}%`)
  return `conic-gradient(${stops.join(', ')})`
}

interface CalendarYearGridProps {
  months: CalendarMonth[]
  events: CalendarEvent[]
  onDayClick: (iso: string, x: number, y: number) => void
}

function DayCell({
  day,
  dayEvents,
  onDayClick,
}: {
  day: CalendarDay
  dayEvents: CalendarEvent[]
  onDayClick: (iso: string, x: number, y: number) => void
}) {
  const hasEvents = dayEvents.length > 0
  const tones = dayEvents.map((e) => getApprovalBadge(e)?.tone)
  const hasApproved = tones.includes('approved')
  const hasDelayed = tones.includes('delayed')
  const ringClass = hasDelayed ? 'ring-rose-600' : hasApproved ? 'ring-charcoal-800' : ''
  if (!day.inMonth) {
    return <div className="min-h-[44px] w-full lg:min-h-[24px]" aria-hidden="true" />
  }
  return (
    <button
      type="button"
      disabled={!hasEvents}
      onClick={(e) => hasEvents && onDayClick(day.iso, e.clientX, e.clientY)}
      aria-label={hasEvents ? `${day.iso}: ${dayEvents.length} соб.` : undefined}
      className={`flex min-h-[44px] w-full flex-col items-center gap-0 rounded-sm px-0.5 py-0 text-center text-[10px] leading-tight transition-colors lg:min-h-[24px] ${
        day.isToday ? 'ring-1 ring-inset ring-camel-400' : ''
      } ${
        hasEvents ? 'cursor-pointer hover:bg-camel-100/70' : 'cursor-default'
      }`}
    >
      <span className={`flex h-5 w-5 items-center justify-center ${day.isPast && hasEvents ? 'opacity-50' : ''}`}>
        {hasEvents ? (
          <span
            className={`relative flex h-5 w-5 items-center justify-center rounded-full ${ringClass ? `ring-[3px] ${ringClass}` : ''}`}
            style={{
              // Белая «дырка» — радиальный слой поверх conic-градиента на том же
              // элементе: нет отдельного кружка → нет антиалиасной светлой кромки.
              background: `radial-gradient(circle closest-side, #ffffff 0 64%, rgba(255,255,255,0) 68%), ${dayPieGradient(dayEvents)}`,
            }}
          >
            <span className="text-[10px] font-bold leading-none text-charcoal-900">
              {day.date.getDate()}
            </span>
          </span>
        ) : (
          <span className={`text-[10px] font-medium leading-none ${day.isPast ? 'text-charcoal-300' : day.isToday ? 'text-camel-800' : 'text-charcoal-700'}`}>
            {day.date.getDate()}
          </span>
        )}
      </span>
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
