import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { X, Star, ExternalLink, FileText, Check, Clock, Hourglass, Ban } from 'lucide-react'
import type { CalendarEvent } from '../Events/eventListUtils'
import {
  DISCIPLINE_BADGE,
  formatCompetitionJudgesWithRoles,
  formatDateRange,
  getEventDiscipline,
  getEventHeadline,
  getEventMeta,
  isEventCancelled,
  parseJudgeNames,
} from '../Events/eventListUtils'
import { getApprovalBadge, isFutureEvent, todayIso, type ApprovalBadgeTone } from './calendarUtils'

const APPROVAL_PILL: Record<ApprovalBadgeTone, { bg: string; text: string; icon: typeof Check }> = {
  approved: { bg: 'bg-forest-100', text: 'text-forest-700', icon: Check },
  pending: { bg: 'bg-amber-100', text: 'text-amber-700', icon: Hourglass },
  delayed: { bg: 'bg-rose-100', text: 'text-rose-700', icon: Clock },
  rejected: { bg: 'bg-rose-100', text: 'text-rose-700', icon: Ban },
}

interface CalendarEventModalProps {
  event: CalendarEvent
  isFavorite: boolean
  onToggleFavorite: (id: number) => void
  onClose: () => void
}

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 text-sm">
      <span className="w-28 shrink-0 text-charcoal-500">{label}</span>
      <span className="text-charcoal-800">{children}</span>
    </div>
  )
}

export default function CalendarEventModal({
  event,
  isFavorite,
  onToggleFavorite,
  onClose,
}: CalendarEventModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const discipline = getEventDiscipline(event)
  const badge = DISCIPLINE_BADGE[discipline] ?? DISCIPLINE_BADGE.other
  const judgesText = formatCompetitionJudgesWithRoles(event.judges)
  const judgeNames = parseJudgeNames(event.judges)
  const hasResults = Boolean(event.has_results || event.results_file)
  const future = isFutureEvent(event, todayIso())
  const meta = getEventMeta(event)

  const extLinks = [
    event.results_url && { href: event.results_url, label: 'Результаты (внешние)' },
    event.catalog_url && { href: event.catalog_url, label: 'Каталог РКФ' },
    event.rules_url && { href: event.rules_url, label: 'Положение' },
    event.results_pdf_url && { href: event.results_pdf_url, label: 'Протокол PDF' },
  ].filter(Boolean) as { href: string; label: string }[]

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-charcoal-950/75 px-0 sm:px-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={getEventHeadline(event)}
        className="w-full sm:max-w-lg max-h-[85vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-old-money-200 px-5 py-4">
          <div className="min-w-0">
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.bg} ${badge.text}`}>
                {badge.label}
              </span>
              {isEventCancelled(event) && (
                <span className="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                  Отменено
                </span>
              )}
              {(() => {
                const approval = getApprovalBadge(event)
                if (!approval) return null
                const pill = APPROVAL_PILL[approval.tone]
                const Icon = pill.icon
                return (
                  <span className={`inline-flex items-center gap-1 rounded-full ${pill.bg} px-2.5 py-0.5 text-xs font-semibold ${pill.text}`}>
                    <Icon className="h-3 w-3" aria-hidden />
                    {approval.label}
                  </span>
                )
              })()}
              {!future && hasResults && (
                <span className="inline-flex items-center rounded-full bg-forest-100 px-2.5 py-0.5 text-xs font-semibold text-forest-700">
                  Есть результаты
                </span>
              )}
            </div>
            <h2 className="text-lg font-bold leading-snug text-charcoal-900">
              {getEventHeadline(event)}
            </h2>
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

        <div className="space-y-2.5 px-5 py-4">
          <InfoRow label="Даты">{formatDateRange(event.date_start, event.date_end)}</InfoRow>
          {meta && <InfoRow label="Место">{meta}</InfoRow>}
          {event.region && event.region !== meta && (
            <InfoRow label="Регион">{event.region}</InfoRow>
          )}
          {judgesText && (
            <InfoRow label={judgeNames.length > 1 ? 'Судьи' : 'Судья'}>{judgesText}</InfoRow>
          )}
          {typeof event.participants_count === 'number' && event.participants_count > 0 && (
            <InfoRow label="Участники">{event.participants_count}</InfoRow>
          )}
          {typeof event.result_count === 'number' && event.result_count > 0 && (
            <InfoRow label="Результатов">{event.result_count}</InfoRow>
          )}
          {event.commission_status && (
            <InfoRow label="Статус комиссии">{event.commission_status}</InfoRow>
          )}
          {event.commission_decision && (
            <InfoRow label="Решение комиссии">{event.commission_decision}</InfoRow>
          )}
          {event.regulation_status && (
            <InfoRow label="Регламент">{event.regulation_status}</InfoRow>
          )}
          {event.notes && <InfoRow label="Заметки">{event.notes}</InfoRow>}
        </div>

        {extLinks.length > 0 && (
          <div className="flex flex-wrap gap-2 px-5 pb-3">
            {extLinks.map((l) => (
              <a
                key={l.href}
                href={l.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-camel-300 px-3 py-1.5 text-xs font-semibold text-camel-800 hover:bg-camel-50"
              >
                {l.href.endsWith('.pdf') ? (
                  <FileText className="h-3.5 w-3.5" aria-hidden />
                ) : (
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                )}
                {l.label}
              </a>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-t border-old-money-200 px-5 py-4">
          {hasResults && (
            <Link
              to={`/event/${event.id}/`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-forest-700 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-800"
            >
              Результаты
            </Link>
          )}
          {future && (
            <button
              type="button"
              onClick={() => onToggleFavorite(event.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ${
                isFavorite
                  ? 'border-camel-400 bg-camel-100 text-camel-900'
                  : 'border-camel-300 text-camel-800 hover:bg-camel-50'
              }`}
            >
              <Star
                className={`h-4 w-4 ${isFavorite ? 'fill-camel-500 text-camel-600' : ''}`}
                aria-hidden
              />
              {isFavorite ? 'В избранном' : 'В избранное'}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="ml-auto rounded-lg px-3 py-2 text-sm font-semibold text-charcoal-600 hover:bg-camel-100"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
