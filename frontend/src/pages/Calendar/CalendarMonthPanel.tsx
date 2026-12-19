import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Star, Check, Clock, Hourglass, Ban, ChevronDown, ExternalLink } from 'lucide-react'
import type { CalendarEvent } from '../Events/eventListUtils'
import {
  DISCIPLINE_BADGE,
  compareEventsAsc,
  formatCompetitionJudgesWithRoles,
  formatDateRange,
  getEventDiscipline,
  getEventHeadline,
  getEventMeta,
  isEventCancelled,
} from '../Events/eventListUtils'
import {
  WEEKDAY_HEADERS,
  eventHasResults,
  eventLocation,
  eventsOnDay,
  getApprovalBadge,
  type ApprovalBadgeTone,
  type CalendarMonth,
} from './calendarUtils'
import { DayCell } from './CalendarDayCell'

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
  onBack: () => void
}

function formatDayTitle(iso: string): string {
  const d = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'long' })
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 text-sm">
      <span className="w-32 shrink-0 text-charcoal-500">{label}</span>
      <span className="min-w-0 text-charcoal-800">{children}</span>
    </div>
  )
}

/** Инлайн-детали события (спойлер) — тот же набор полей, что в CalendarEventModal. */
function EventDetails({ event }: { event: CalendarEvent }) {
  const judgesText = formatCompetitionJudgesWithRoles(event.judges)
  const meta = getEventMeta(event)
  const extLinks = [
    event.results_url && { href: event.results_url, label: 'Результаты (внешние)' },
    event.catalog_url && { href: event.catalog_url, label: 'Каталог РКФ' },
    event.rules_url && { href: event.rules_url, label: 'Положение' },
  ].filter(Boolean) as { href: string; label: string }[]

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <InfoRow label="Даты">{formatDateRange(event.date_start, event.date_end)}</InfoRow>
        {meta && <InfoRow label="Место">{meta}</InfoRow>}
        {event.region && event.region !== meta && <InfoRow label="Регион">{event.region}</InfoRow>}
        {judgesText && <InfoRow label="Судьи">{judgesText}</InfoRow>}
        {typeof event.participants_count === 'number' && event.participants_count > 0 && (
          <InfoRow label="Участники">{event.participants_count}</InfoRow>
        )}
        {typeof event.result_count === 'number' && event.result_count > 0 && (
          <InfoRow label="Результатов">{event.result_count}</InfoRow>
        )}
        {event.commission_status && <InfoRow label="Статус комиссии">{event.commission_status}</InfoRow>}
        {event.commission_decision && <InfoRow label="Решение комиссии">{event.commission_decision}</InfoRow>}
        {event.regulation_status && <InfoRow label="Регламент">{event.regulation_status}</InfoRow>}
        {event.notes && <InfoRow label="Заметки">{event.notes}</InfoRow>}
      </div>

      {(extLinks.length > 0 || eventHasResults(event)) && (
        <div className="flex flex-wrap items-center gap-2">
          {eventHasResults(event) && (
            <Link
              to={`/event/${event.id}/`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-forest-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-forest-800"
            >
              Результаты
            </Link>
          )}
          {extLinks.map((l) => (
            <a
              key={l.href}
              href={l.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-camel-300 px-3 py-1.5 text-xs font-semibold text-camel-800 hover:bg-camel-50"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              {l.label}
            </a>
          ))}
        </div>
      )}
      {isEventCancelled(event) && (
        <span className="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
          Отменено
        </span>
      )}
    </div>
  )
}

export default function CalendarMonthPanel({
  month,
  events,
  favorites,
  onToggleFavorite,
  onBack,
}: CalendarMonthPanelProps) {
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const sorted = useMemo(() => [...events].sort(compareEventsAsc), [events])
  const listEvents = useMemo(
    () => (selectedDay ? [...eventsOnDay(events, selectedDay)].sort(compareEventsAsc) : sorted),
    [selectedDay, events, sorted],
  )

  return (
    <section
      aria-label={`${month.label} ${month.year}`}
      style={{ viewTransitionName: 'active-calendar-surface' } as CSSProperties}
      className="w-full rounded-2xl border border-old-money-200 bg-white p-4 shadow-sm sm:p-6"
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
                selected={day.iso === selectedDay}
                onDayClick={(iso) => {
                  if (day.inMonth) setSelectedDay((cur) => (cur === iso ? null : iso))
                }}
              />
            ))}
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          {selectedDay && (
            <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-camel-200 bg-camel-50 px-3 py-1.5">
              <span className="truncate text-xs font-semibold capitalize text-camel-950">
                {formatDayTitle(selectedDay)}
              </span>
              <button
                type="button"
                onClick={() => setSelectedDay(null)}
                className="shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold text-camel-800 hover:bg-camel-100"
              >
                Все события
              </button>
            </div>
          )}
          <ul className="min-w-0 flex-1 divide-y divide-old-money-100 overflow-y-auto rounded-lg border border-old-money-100 lg:max-h-[480px]">
          {listEvents.length === 0 && (
            <li className="px-4 py-6 text-center text-sm text-charcoal-400">
              {selectedDay ? 'В этот день событий нет' : 'В этом месяце событий нет'}
            </li>
          )}
          {listEvents.map((event) => {
            const badge = DISCIPLINE_BADGE[getEventDiscipline(event)] ?? DISCIPLINE_BADGE.other
            const approval = getApprovalBadge(event)
            const isFav = favorites.has(event.id)
            const place = [eventLocation(event), event.host_club].filter(Boolean).join(' · ')
            return (
              <li key={event.id} className="group relative">
                <button
                  type="button"
                  onClick={() => setExpandedId((cur) => (cur === event.id ? null : event.id))}
                  aria-expanded={expandedId === event.id}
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
                  <ChevronDown
                    className={`absolute right-9 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-400 transition-transform ${expandedId === event.id ? 'rotate-180' : ''}`}
                    aria-hidden
                  />
                </button>
                {expandedId === event.id && (
                  <div className="border-t border-old-money-100 bg-camel-50/60 px-4 py-3">
                    <EventDetails event={event} />
                  </div>
                )}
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
      </div>

    </section>
  )
}
