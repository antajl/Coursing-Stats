import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X, Star, Check, Clock, Hourglass, Ban } from 'lucide-react'
import type { CalendarEvent } from '../Events/eventListUtils'
import {
  DISCIPLINE_BADGE,
  formatDateRange,
  getEventDiscipline,
  getEventHeadline,
} from '../Events/eventListUtils'
import { compareEventsAsc } from '../Events/eventListUtils'
import { getApprovalBadge, type ApprovalBadgeTone } from './calendarUtils'
import CalendarEventModal from './CalendarEventModal'

const APPROVAL_STYLE: Record<ApprovalBadgeTone, { text: string; icon: typeof Check }> = {
  approved: { text: 'text-forest-700', icon: Check },
  pending: { text: 'text-amber-700', icon: Hourglass },
  delayed: { text: 'text-rose-700', icon: Clock },
  rejected: { text: 'text-rose-700', icon: Ban },
}

interface CalendarDayModalProps {
  iso: string
  /** Координаты клика (clientX/Y) — поповер открывается возле курсора */
  x: number
  y: number
  events: CalendarEvent[]
  favorites: Set<number>
  onToggleFavorite: (id: number) => void
  onClose: () => void
  /** Указатель вошёл/вышел из поповера — родитель держит его открытым при hover-режиме */
  onHoverEnter?: () => void
  onHoverLeave?: () => void
}

function formatDayTitle(iso: string): string {
  const d = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'long' })
}

export default function CalendarDayModal({
  iso,
  x,
  y,
  events,
  favorites,
  onToggleFavorite,
  onClose,
  onHoverEnter,
  onHoverLeave,
}: CalendarDayModalProps) {
  const [selected, setSelected] = useState<CalendarEvent | null>(null)
  const popRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selected) setSelected(null)
        else onClose()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose, selected])

  // Позиционируем поповер возле точки клика с клампом в viewport
  useLayoutEffect(() => {
    const el = popRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    // Сначала пробуем открыть вправо-вниз от точки; если не влезает — влево-вверх;
    // если поповер выше/шире свободного места с обеих сторон — центрируем по оси.
    let left = x + 14
    if (left + rect.width > vw - 8) left = x - rect.width - 14
    if (left < 8 || left + rect.width > vw - 8) left = (vw - rect.width) / 2
    left = Math.max(8, Math.min(left, vw - rect.width - 8))

    let top = y + 14
    if (top + rect.height > vh - 8) top = y - rect.height - 14
    if (top < 8 || top + rect.height > vh - 8) top = (vh - rect.height) / 2
    top = Math.max(8, Math.min(top, vh - rect.height - 8))
    setPos({ left, top })
  }, [x, y, events.length])

  const sorted = useMemo(() => [...events].sort(compareEventsAsc), [events])

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[100]" role="presentation">
      <div
        ref={popRef}
        role="dialog"
        aria-modal="true"
        aria-label={formatDayTitle(iso)}
        onMouseEnter={onHoverEnter}
        onMouseLeave={onHoverLeave}
        style={pos ? { left: pos.left, top: pos.top } : { left: -9999, top: -9999 }}
        className="pointer-events-auto fixed w-80 max-w-[calc(100vw-1rem)] max-h-[70dvh] overflow-y-auto overscroll-contain rounded-xl border border-old-money-200 bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-old-money-200 px-4 py-3">
          <div>
            <h2 className="text-base font-bold capitalize text-charcoal-900">
              {formatDayTitle(iso)}
            </h2>
            <p className="mt-0.5 text-xs text-charcoal-500">
              {events.length === 1 ? '1 событие' : `${events.length} событий`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="shrink-0 rounded-full p-1.5 text-charcoal-500 hover:bg-camel-100 hover:text-charcoal-800"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <ul className="divide-y divide-old-money-100">
          {sorted.map((event) => {
            const badge = DISCIPLINE_BADGE[getEventDiscipline(event)] ?? DISCIPLINE_BADGE.other
            const isFav = favorites.has(event.id)
            return (
              <li key={event.id} className="group relative">
                <button
                  type="button"
                  onClick={() => setSelected(event)}
                  className="block w-full px-4 py-3 pl-4 pr-9 text-left transition-colors hover:bg-camel-50"
                >
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${badge.bg} ${badge.text}`}>
                      {badge.label}
                    </span>
                    {(() => {
                      const badge = getApprovalBadge(event)
                      if (!badge) return null
                      const style = APPROVAL_STYLE[badge.tone]
                      const Icon = style.icon
                      return (
                        <span className={`inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold ${style.text}`}>
                          <Icon className="h-3 w-3" aria-hidden />
                          {badge.label}
                        </span>
                      )
                    })()}
                  </span>
                  <span className="mt-1 block text-sm font-semibold leading-snug text-charcoal-900">
                    {getEventHeadline(event)}
                  </span>
                  <span className="mt-0.5 block text-xs text-charcoal-500">
                    {formatDateRange(event.date_start, event.date_end)}
                  </span>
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
    </div>,
    document.body,
  )
}
