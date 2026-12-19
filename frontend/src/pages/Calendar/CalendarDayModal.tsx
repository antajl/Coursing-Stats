import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import type { CalendarEvent } from '../Events/eventListUtils'
import {
  DISCIPLINE_BADGE,
  formatDateRange,
  getEventDiscipline,
  getEventHeadline,
} from '../Events/eventListUtils'
import { compareEventsAsc } from '../Events/eventListUtils'
import CalendarEventModal from './CalendarEventModal'

interface CalendarDayModalProps {
  iso: string
  events: CalendarEvent[]
  favorites: Set<number>
  onToggleFavorite: (id: number) => void
  onClose: () => void
}

function formatDayTitle(iso: string): string {
  const d = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'long' })
}

export default function CalendarDayModal({
  iso,
  events,
  favorites,
  onToggleFavorite,
  onClose,
}: CalendarDayModalProps) {
  const [selected, setSelected] = useState<CalendarEvent | null>(null)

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

  const sorted = useMemo(() => [...events].sort(compareEventsAsc), [events])

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-charcoal-950/75 px-0 sm:px-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={formatDayTitle(iso)}
        className="w-full sm:max-w-md max-h-[80vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-old-money-200 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold capitalize text-charcoal-900">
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
            className="shrink-0 rounded-full p-2 text-charcoal-500 hover:bg-camel-100 hover:text-charcoal-800"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <ul className="divide-y divide-old-money-100">
          {sorted.map((event) => {
            const badge = DISCIPLINE_BADGE[getEventDiscipline(event)] ?? DISCIPLINE_BADGE.other
            return (
              <li key={event.id}>
                <button
                  type="button"
                  onClick={() => setSelected(event)}
                  className="flex w-full items-start gap-3 px-5 py-3.5 text-left transition-colors hover:bg-camel-50"
                >
                  <span className={`mt-1 inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${badge.bg} ${badge.text}`}>
                    {badge.label}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold leading-snug text-charcoal-900">
                      {getEventHeadline(event)}
                    </span>
                    <span className="mt-0.5 block text-xs text-charcoal-500">
                      {formatDateRange(event.date_start, event.date_end)}
                    </span>
                  </span>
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
