import { Info, Calendar, Clock } from 'lucide-react'
import ModernDropdown from '../../../components/ui/ModernDropdown'

export function formatUpdateDate(isoDate?: string | null): string {
  if (!isoDate) return ''
  try {
    const d = new Date(isoDate)
    if (isNaN(d.getTime())) return ''
    return d.toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  } catch {
    return ''
  }
}

export function formatShortUpdateDate(isoDate?: string | null): string {
  if (!isoDate) return ''
  try {
    const d = new Date(isoDate)
    if (isNaN(d.getTime())) return ''
    return d
      .toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'short',
      })
      .replace(' г.', '')
  } catch {
    return ''
  }
}

export function ShowCalendarModalContent({ updatedAt }: { updatedAt?: string | null }) {
  const fullDate = formatUpdateDate(updatedAt)

  return (
    <div className="p-3.5 space-y-3 text-charcoal-800">
      {fullDate && (
        <div className="flex items-start gap-2.5 rounded-lg bg-camel-50/70 border border-camel-200/60 p-2.5 text-xs text-charcoal-800">
          <Clock className="h-4 w-4 text-camel-700 shrink-0 mt-0.5" aria-hidden />
          <div className="leading-snug">
            <span>В базу внесены все данные РКФ,</span>
            <div className="font-semibold text-charcoal-900 mt-0.5">
              опубликованные к {fullDate}
            </div>
          </div>
        </div>
      )}

      <div className="space-y-2 text-xs text-charcoal-700 leading-snug">
        <div className="flex items-start gap-2">
          <Calendar className="h-4 w-4 text-camel-700 shrink-0 mt-0.5" aria-hidden />
          <p>
            Раздел систематизирует архив и протоколы выставок собак всех пород и монопородных выставок РКФ по городам, клубам, рангам и результатам.
          </p>
        </div>
      </div>
    </div>
  )
}

export const SHOW_CALENDAR_MODAL_CONTENT = <ShowCalendarModalContent />

interface ShowCalendarHintProps {
  compact?: boolean
  updatedAt?: string | null
  variant?: 'default' | 'plaque'
}

export default function ShowCalendarHint({
  compact,
  updatedAt,
  variant = 'default',
}: ShowCalendarHintProps = {}) {
  const fullDate = formatUpdateDate(updatedAt)
  const shortDate = formatShortUpdateDate(updatedAt)

  if (variant === 'plaque') {
    return (
      <ModernDropdown
        trigger={
          <button
            type="button"
            className="inline-flex h-6 items-center justify-center gap-1 rounded-full border border-camel-300/75 bg-white/80 px-2 text-[11px] font-medium text-camel-800 hover:bg-white hover:border-camel-400 hover:text-camel-950 transition-colors cursor-pointer whitespace-nowrap"
            aria-label="Об архиве выставок и источниках данных"
            title={fullDate ? `Об архиве (актуально по: ${fullDate})` : 'Об архиве'}
          >
            <Info className="h-3 w-3 text-camel-700 shrink-0" aria-hidden />
            <span className="hidden sm:inline">
              Об архиве{shortDate ? ` · ${shortDate}` : ''}
            </span>
          </button>
        }
        width="340px"
        portal
        closeOnScroll
      >
        <ShowCalendarModalContent updatedAt={updatedAt} />
      </ModernDropdown>
    )
  }

  const trigger = (
    <button
      type="button"
      className={
        compact
          ? 'cs-glass-pill inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold !text-charcoal-700 transition-colors cursor-pointer select-none'
          : 'cs-glass-pill inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold !text-charcoal-700 transition-colors cursor-pointer whitespace-nowrap select-none'
      }
      aria-label="Об архиве выставок и источниках данных"
      title={fullDate ? `Об архиве (актуально по: ${fullDate})` : 'Об архиве'}
    >
      <Info className="h-3.5 w-3.5 text-camel-700 shrink-0" aria-hidden />
      {!compact && <span>Об архиве{shortDate ? ` · ${shortDate}` : ''}</span>}
    </button>
  )

  return (
    <ModernDropdown trigger={trigger} width="340px" portal closeOnScroll>
      <ShowCalendarModalContent updatedAt={updatedAt} />
    </ModernDropdown>
  )
}
