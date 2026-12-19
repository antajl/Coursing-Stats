import { useMemo, useState, type CSSProperties } from 'react'
import { ArrowLeft, Star, Check, Clock, Hourglass, Ban } from 'lucide-react'
import type { CalendarEvent } from '../Events/eventListUtils'
import {
  DISCIPLINE_BADGE,
  compareEventsAsc,
  formatDateRange,
  getEventDiscipline,
  getEventHeadline,
} from '../Events/eventListUtils'
import {
  WEEKDAY_HEADERS,
  eventLocation,
  eventsOnDay,
  getApprovalBadge,
  type ApprovalBadgeTone,
  type CalendarMonth,
} from './calendarUtils'
import { DayCell } from './CalendarDayCell'
import CalendarEventModal from './CalendarEventModal'

const APPROVAL_STYLE: Record<ApprovalBadgeTone, { text: string; icon: typeof Check }> = {
  approved: { text: 'text-forest-700', icon: Check },
  pending: { text: 'text-amber-700', icon: Hourglass },
  delayed: { text: 'text-rose-700', icon: Clock },
  rejected: { text: 'text-rose-700', icon: Ban },
}

interface CalendarMonthPanelProps {
  month: CalendarMonth
  events: CalendarEvent[]
  favorites: Set<number>
  onToggleFavorite: (id: number) => void
  onDayClick: (iso: string, x: number, y: number) => void
  onDayHover: (iso: string, x: number, y: number) => void
  onDayLeave: () => void
  onBack: () => void
}

export default function CalendarMonthPanel({
  month,
  events,
  favorites,
  onToggleFavorite,
  onDayClick,
  onDayHover,
  onDayLeave,
  onBack,
}: CalendarMonthPanelProps) {
  const [selected, setSelected] = useState<CalendarEvent | null>(null)
  const sorted = useMemo(() => [...events].sort(compareEventsAsc), [events])

  return (
    <section
      aria-label={`${month.label} ${month.year}`}
      style={{ viewTransitionName: 'active-calendar-surface' } as CSSProperties}
      className="mx-auto w-full max-w-5xl rounded-2xl border border-old-money-200 bg-white p-4 shadow-sm sm:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold capitalize text-charcoal-900">
            {month.label} {month.year}
          </h2>
          <p className="text-xs text-charcoal-500">
            {events.length === 0
              ? 'Нет событий'
              : events.length === 1
                ? '1 событие'
                : `${events.length} событий`}
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-lg border border-old-money-200 px-3 py-1.5 text-xs font-semibold text-charcoal-600 hover:bg-camel-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          К году
        </button>
      </div>

      <div className="flex flex-col gap-5 lg:flex-row">
        <div className="w-full shrink-0 lg:w-[400px]">
          <div className="grid grid-cols-7 text-center text-[11px] font-semibold uppercase leading-tight tracking-wide text-charcoal-400">
            {WEEKDAY_HEADERS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {month.weeks.flat().map((day) => (
              <DayCell
                key={day.iso}
                day={day}
                dayEvents={eventsOnDay(events, day.iso)}
                large
                onDayClick={onDayClick}
                onDayHover={onDayHover}
                onDayLeave={onDayLeave}
              />
            ))}
          </div>
        </div>

        <ul className="min-w-0 flex-1 divide-y divide-old-money-100 overflow-y-auto rounded-lg border border-old-money-100 lg:max-h-[480px]">
          {sorted.length === 0 && (
            <li className="px-4 py-6 text-center text-sm text-charcoal-400">
              В этом месяце событий нет
            </li>
          )}
          {sorted.map((event) => {
            const badge = DISCIPLINE_BADGE[getEventDiscipline(event)] ?? DISCIPLINE_BADGE.other
            const approval = getApprovalBadge(event)
            const isFav = favorites.has(event.id)
            const place = [eventLocation(event), event.host_club].filter(Boolean).join(' · ')
            return (
              <li key={event.id} className="group relative">
                <button
                  type="button"
                  onClick={() => setSelected(event)}
                  className="block w-full px-4 py-2.5 pr-9 text-left transition-colors hover:bg-camel-50"
                >
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold text-charcoal-500">
                      {formatDateRange(event.date_start, event.date_end)}
                    </span>
                    <span className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${badge.bg} ${badge.text}`}>
                      {badge.label}
                    </span>
                    {approval && (() => {
                      const style = APPROVAL_STYLE[approval.tone]
                      const Icon = style.icon
                      return (
                        <span className={`inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold ${style.text}`}>
                          <Icon className="h-3 w-3" aria-hidden />
                          {approval.label}
                        </span>
                      )
                    })()}
                  </span>
                  <span className="mt-1 block text-sm font-semibold leading-snug text-charcoal-900">
                    {getEventHeadline(event)}
                  </span>
                  {place && (
                    <span className="mt-0.5 block truncate text-xs text-charcoal-500">{place}</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(event.id)}
                  aria-label={isFav ? 'Убрать из избранного' : 'В избранное'}
                  aria-pressed={isFav}
                  className={`absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 transition-opacity ${
                    isFav
                      ? 'text-camel-600 opacity-100'
                      : 'text-charcoal-300 opacity-100 hover:bg-camel-100 hover:text-camel-600 focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100'
                  }`}
                >
                  <Star className={`h-4 w-4 ${isFav ? 'fill-camel-500 text-camel-600' : ''}`} aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      </div>

      {selected && (
        <CalendarEventModal
          event={selected}
          isFavorite={favorites.has(selected.id)}
          onToggleFavorite={onToggleFavorite}
          onClose={() => setSelected(null)}
        />
      )}
    </section>
  )
}
