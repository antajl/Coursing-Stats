import { memo, useMemo, type CSSProperties, type MouseEvent as ReactMouseEvent } from 'react'
import type { CalendarEvent } from '../Events/eventListUtils'
import { WEEKDAY_HEADERS, type CalendarDay, type CalendarMonth } from './calendarUtils'
import { DayCell } from './CalendarDayCell'

interface CalendarYearGridProps {
  months: CalendarMonth[]
  events: CalendarEvent[]
  /** Месяц-цель View Transition: его карточка морфит в поверхность месяца */
  transitionMonth?: number | null
  onOpenMonth: (monthIndex: number) => void
  onDayClick: (iso: string, x: number, y: number) => void
  onDayHover: (iso: string, x: number, y: number) => void
  onDayLeave: () => void
}

type EventsByDay = Map<string, CalendarEvent[]>

/** Сигнатура событий месяца: id событий по дням. Одинаковая сигнатура =
 *  идентичный визуал → memo пропускает перерисовку карточки при фильтрации. */
function monthSignature(days: CalendarDay[], eventsByDay: EventsByDay): string {
  let sig = ''
  for (const d of days) {
    const ev = eventsByDay.get(d.iso)
    sig += ev ? ev.map((e) => e.id).join('.') + ';' : ','
  }
  return sig
}

const MonthCard = memo(
  function MonthCard({
    month,
    eventsByDay,
    isTransition,
    onOpenMonth,
    onDayClick,
    onDayHover,
    onDayLeave,
  }: {
    month: CalendarMonth
    eventsByDay: EventsByDay
    signature: string
    isTransition: boolean
    onOpenMonth: (monthIndex: number) => void
    onDayClick: (iso: string, x: number, y: number) => void
    onDayHover: (iso: string, x: number, y: number) => void
    onDayLeave: () => void
  }) {
    const handleClick = (e: ReactMouseEvent<HTMLElement>) => {
      const target = e.target as Element | null
      // Клики по дням с событиями не открывают месяц — за ними поповер
      if (target?.closest?.('[data-day-cell]')) return
      onOpenMonth(month.monthIndex)
    }
    return (
      <section
        id={`month-card-${month.monthIndex}`}
        onClick={handleClick}
        style={isTransition ? ({ viewTransitionName: 'active-calendar-surface' } as CSSProperties) : undefined}
        className={`relative cursor-pointer rounded-xl border border-old-money-200 bg-white px-1 pb-2 pt-1 transition-all duration-200 hover:border-camel-300 hover:shadow-md ${
          // content-visibility выключаем у цели морфа: иначе вне экрана у
          // карточки нет box'а и View Transition её не находит.
          isTransition ? '' : '[content-visibility:auto] [contain-intrinsic-size:auto_200px]'
        }`}
        aria-label={month.label}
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
      </section>
    )
  },
  // eventsByDay намеренно не сравнивается: карта пересоздаётся на каждый
  // фильтр, а signature уже гарантирует идентичность видимых событий.
  (prev, next) =>
    prev.month === next.month &&
    prev.signature === next.signature &&
    prev.isTransition === next.isTransition &&
    prev.onOpenMonth === next.onOpenMonth &&
    prev.onDayClick === next.onDayClick &&
    prev.onDayHover === next.onDayHover &&
    prev.onDayLeave === next.onDayLeave,
)

export default function CalendarYearGrid({
  months,
  events,
  transitionMonth,
  onOpenMonth,
  onDayClick,
  onDayHover,
  onDayLeave,
}: CalendarYearGridProps) {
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
        <MonthCard
          key={month.monthIndex}
          month={month}
          eventsByDay={eventsByDay}
          signature={monthSignature(month.weeks.flat(), eventsByDay)}
          isTransition={transitionMonth === month.monthIndex}
          onOpenMonth={onOpenMonth}
          onDayClick={onDayClick}
          onDayHover={onDayHover}
          onDayLeave={onDayLeave}
        />
      ))}
    </div>
  )
}
