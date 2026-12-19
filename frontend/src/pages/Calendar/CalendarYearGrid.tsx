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

const DONUT_R = 8.73
const DONUT_C = 2 * Math.PI * DONUT_R
const DONUT_OV_DEG = 3 // каждый сектор расширен на ~3° в обе стороны — швы перекрыты
const APPROVAL_RING = { approved: '#3a3a3a', delayed: '#e11d48' } as const

function dayDonutColors(events: CalendarEvent[]): string[] {
  const present = new Set(events.map(getEventDiscipline))
  const colors = DISCIPLINE_ORDER.filter((d) => present.has(d)).map((d) => DISCIPLINE_HEX[d])
  return colors.length > 0 ? colors : [DISCIPLINE_HEX.other]
}

/** SVG-донат: сегменты с overlap в обе стороны (без hairline) + прозрачный центр. */
function DayDonut({ events, ringColor }: { events: CalendarEvent[]; ringColor?: string }) {
  const colors = dayDonutColors(events)
  const n = colors.length
  const step = 360 / n
  const ov = DONUT_OV_DEG
  const arcDeg = step + 2 * ov
  const arc = Math.min((arcDeg / 360) * DONUT_C, DONUT_C)
  return (
    <svg viewBox="-3 -3 26 26" className="h-6 w-6" aria-hidden="true">
      {ringColor ? (
        <circle cx="10" cy="10" r="10.7" fill="none" stroke={ringColor} strokeWidth="2.2" />
      ) : null}
      {colors.map((c, i) => {
        const startDeg = i * step - ov
        const start = ((startDeg % 360) + 360) % 360
        const offset = DONUT_C * (1 - start / 360)
        return (
          <circle
            key={i}
            cx="10"
            cy="10"
            r={DONUT_R}
            fill="none"
            stroke={c}
            strokeWidth="2.3"
            strokeDasharray={n === 1 ? undefined : `${arc} ${DONUT_C - arc}`}
            strokeDashoffset={n === 1 ? undefined : offset}
          />
        )
      })}
    </svg>
  )
}

interface CalendarYearGridProps {
  months: CalendarMonth[]
  events: CalendarEvent[]
  onDayClick: (iso: string, x: number, y: number) => void
  onDayHover: (iso: string, x: number, y: number) => void
  onDayLeave: () => void
}

function DayCell({
  day,
  dayEvents,
  onDayClick,
  onDayHover,
  onDayLeave,
}: {
  day: CalendarDay
  dayEvents: CalendarEvent[]
  onDayClick: (iso: string, x: number, y: number) => void
  onDayHover: (iso: string, x: number, y: number) => void
  onDayLeave: () => void
}) {
  const hasEvents = dayEvents.length > 0
  const tones = dayEvents.map((e) => getApprovalBadge(e)?.tone)
  const ringColor = tones.includes('delayed')
    ? APPROVAL_RING.delayed
    : tones.includes('approved')
      ? APPROVAL_RING.approved
      : undefined
  if (!day.inMonth) {
    return <div className="min-h-[44px] w-full lg:min-h-[24px]" aria-hidden="true" />
  }
  return (
    <button
      type="button"
      disabled={!hasEvents}
      onClick={hasEvents ? (e) => onDayClick(day.iso, e.clientX, e.clientY) : undefined}
      onMouseEnter={hasEvents ? (e) => onDayHover(day.iso, e.clientX, e.clientY) : undefined}
      onMouseLeave={hasEvents ? onDayLeave : undefined}
      data-day-cell={hasEvents ? '' : undefined}
      aria-label={hasEvents ? `${day.iso}: ${dayEvents.length} соб.` : undefined}
      className={`flex min-h-[44px] w-full flex-col items-center gap-0 rounded-sm px-0 py-0 text-center text-[13px] leading-tight transition-colors lg:min-h-[26px] ${
        day.isToday ? 'ring-1 ring-inset ring-camel-400' : ''
      } ${
        hasEvents ? 'cursor-pointer hover:bg-camel-100/70' : 'cursor-default'
      }`}
    >
      <span className={`flex h-6 w-6 items-center justify-center ${day.isPast && hasEvents ? 'opacity-50' : ''}`}>
        {hasEvents ? (
          <span className="relative flex h-6 w-6 items-center justify-center">
            <DayDonut events={dayEvents} ringColor={ringColor} />
            <span className="absolute text-[13px] font-bold leading-none text-charcoal-900">
              {day.date.getDate()}
            </span>
          </span>
        ) : (
          <span className={`text-[13px] font-medium leading-none ${day.isPast ? 'text-charcoal-300' : day.isToday ? 'text-camel-800' : 'text-charcoal-700'}`}>
            {day.date.getDate()}
          </span>
        )}
      </span>
    </button>
  )
}

export default function CalendarYearGrid({ months, events, onDayClick, onDayHover, onDayLeave }: CalendarYearGridProps) {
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
    <div className="grid grid-cols-1 gap-x-1 gap-y-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {months.map((month) => (
        <section
          key={month.monthIndex}
          className="relative rounded-xl border border-old-money-200 bg-white px-1 pb-2 pt-1 shadow-sm"
          aria-label={month.label}
        >
          <span className="absolute bottom-0 left-3 translate-y-1/2 inline-flex items-center rounded-full border border-old-money-200 bg-white px-2.5 py-0.5 text-[12px] font-bold capitalize leading-tight text-charcoal-900">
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
        </section>
      ))}
    </div>
  )
}
