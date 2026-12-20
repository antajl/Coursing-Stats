import { getEventDiscipline, type CalendarEvent } from '../Events/eventListUtils'
import { getApprovalBadge, type CalendarDay } from './calendarUtils'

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
export function DayDonut({ events, ringColor, large }: { events: CalendarEvent[]; ringColor?: string; large?: boolean }) {
  const colors = dayDonutColors(events)
  const n = colors.length
  const step = 360 / n
  const ov = DONUT_OV_DEG
  const arcDeg = step + 2 * ov
  const arc = Math.min((arcDeg / 360) * DONUT_C, DONUT_C)
  const box = large ? 'h-8 w-8' : 'h-6 w-6'
  return (
    <svg viewBox="-3 -3 26 26" className={box} aria-hidden="true">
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

export function DayCell({
  day,
  dayEvents,
  large,
  selected,
  onDayClick,
  onDayHover,
  onDayLeave,
}: {
  day: CalendarDay
  dayEvents: CalendarEvent[]
  large?: boolean
  selected?: boolean
  onDayClick: (iso: string, x: number, y: number) => void
  onDayHover?: (iso: string, x: number, y: number) => void
  onDayLeave?: () => void
}) {
  const hasEvents = dayEvents.length > 0
  const tones = dayEvents.map((e) => getApprovalBadge(e)?.tone)
  const ringColor = tones.includes('delayed')
    ? APPROVAL_RING.delayed
    : tones.includes('approved')
      ? APPROVAL_RING.approved
      : undefined
  if (!day.inMonth) {
    return <div className={`w-full ${large ? 'min-h-[44px]' : 'min-h-[44px] lg:min-h-[24px]'}`} aria-hidden="true" />
  }
  const box = large ? 'h-8 w-8' : 'h-6 w-6'
  const numSize = large ? 'text-[15px]' : 'text-[13px]'
  const cellCls = `flex w-full flex-col items-center gap-0 rounded-sm px-0 py-0 text-center leading-tight transition-colors ${
    large ? 'min-h-[44px] text-[15px]' : 'min-h-[44px] text-[13px] lg:min-h-[26px]'
  } ${selected ? 'ring-2 ring-inset ring-camel-500' : day.isToday ? 'ring-1 ring-inset ring-camel-400' : ''}`
  const inner = (
    <span className={`flex ${box} items-center justify-center ${day.isPast && hasEvents ? 'opacity-50' : ''}`}>
      {hasEvents ? (
        <span className={`relative flex ${box} items-center justify-center`}>
          <DayDonut events={dayEvents} ringColor={ringColor} large={large} />
          <span className={`absolute ${numSize} font-bold leading-none text-charcoal-900`}>
            {day.date.getDate()}
          </span>
        </span>
      ) : (
        <span className={`${numSize} font-medium leading-none ${day.isPast ? 'text-charcoal-300' : day.isToday ? 'text-camel-800' : 'text-charcoal-700'}`}>
          {day.date.getDate()}
        </span>
      )}
    </span>
  )
  if (!hasEvents) {
    return <div className={`${cellCls} cursor-default`}>{inner}</div>
  }
  return (
    <button
      type="button"
      onClick={(e) => onDayClick(day.iso, e.clientX, e.clientY)}
      onMouseEnter={onDayHover ? (e) => onDayHover(day.iso, e.clientX, e.clientY) : undefined}
      onMouseLeave={onDayLeave}
      data-day-cell=""
      aria-label={`${day.iso}: ${dayEvents.length} соб.`}
      className={`${cellCls} cursor-pointer transition-[background-color,transform] duration-150 ease-[var(--ease-silk)] hover:bg-camel-100/80 active:scale-95`}
    >
      {inner}
    </button>
  )
}
