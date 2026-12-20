import { Info, Award, Trophy, Crown } from 'lucide-react'
import ModernDropdown from '../../components/ui/ModernDropdown'

export const SHOW_RATING_MODAL_CONTENT = (
  <div className="p-3.5 space-y-3 text-charcoal-800">
    <div className="flex items-center gap-1.5 text-xs font-bold text-charcoal-900 border-b border-old-money-200/80 pb-2">
      <Info className="h-4 w-4 text-camel-700 shrink-0" aria-hidden />
      <span>Как устроен рейтинг выставок РКФ</span>
    </div>

    <div className="space-y-2.5 text-xs">
      <div className="flex items-start gap-2.5">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-amber-100 text-amber-900 text-[11px] font-bold border border-amber-300/80 shadow-2xs">
          1
        </span>
        <div className="leading-tight">
          <div className="flex items-center gap-1 font-semibold text-charcoal-900">
            <Trophy className="h-3.5 w-3.5 text-amber-600 shrink-0" aria-hidden />
            <span>Главные победы арены</span>
          </div>
          <p className="text-[11px] text-charcoal-600 mt-0.5 leading-snug">
            <strong>BIS</strong> (Best in Show) и <strong>BIG</strong> (Best in Group) дают максимальный вклад в рейтинг. Победители бэстов возглавляют общий зачёт.
          </p>
        </div>
      </div>

      <div className="flex items-start gap-2.5">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-camel-100 text-camel-900 text-[11px] font-bold border border-camel-300/80 shadow-2xs">
          2
        </span>
        <div className="leading-tight">
          <div className="flex items-center gap-1 font-semibold text-charcoal-900">
            <Crown className="h-3.5 w-3.5 text-camel-600 shrink-0" aria-hidden />
            <span>Победы в породе (BOB / BOS)</span>
          </div>
          <p className="text-[11px] text-charcoal-600 mt-0.5 leading-snug">
            <strong>BOB</strong> (ЛПП) и <strong>BOS</strong> определяют сильнейших собак в породных рингах на сертификатных выставках.
          </p>
        </div>
      </div>

      <div className="flex items-start gap-2.5">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-cream-200 text-charcoal-800 text-[11px] font-bold border border-old-money-300 shadow-2xs">
          3
        </span>
        <div className="leading-tight">
          <div className="flex items-center gap-1 font-semibold text-charcoal-900">
            <Award className="h-3.5 w-3.5 text-charcoal-600 shrink-0" aria-hidden />
            <span>Сертификаты (CACIB, CAC, ЧРКФ)</span>
          </div>
          <p className="text-[11px] text-charcoal-600 mt-0.5 leading-snug">
            Кандидаты в чемпионы (CACIB/CAC/JCAC/VCAC) и победители классов формируют базовые баллы стабильности. При равенстве баллов выше собака с меньшим числом выставок.
          </p>
        </div>
      </div>
    </div>
  </div>
)

interface ShowRatingHintProps {
  embedded?: boolean
  compact?: boolean
  variant?: 'default' | 'plaque'
}

export default function ShowRatingHint({
  embedded: _embedded,
  compact,
  variant = 'default',
}: ShowRatingHintProps) {
  if (variant === 'plaque') {
    return (
      <ModernDropdown
        trigger={
          <button
            type="button"
            className="relative inline-flex h-6 items-center justify-center gap-1 rounded-full border border-camel-300/75 bg-white/80 px-2 text-[11px] font-medium text-camel-800 hover:bg-white hover:border-camel-400 hover:text-camel-950 transition-colors cursor-pointer whitespace-nowrap before:absolute before:-inset-y-2.5 before:-inset-x-2 before:content-[''] sm:before:hidden"
            aria-label="О рейтинге выставок"
            title="О рейтинге выставок"
          >
            <Info className="h-3 w-3 text-camel-700 shrink-0" aria-hidden />
            <span className="hidden sm:inline">О рейтинге</span>
          </button>
        }
        width="340px"
        portal
        closeOnScroll
      >
        {SHOW_RATING_MODAL_CONTENT}
      </ModernDropdown>
    )
  }

  const isCompact = compact === true
  const isAuto = compact === undefined

  const trigger = (
    <button
      type="button"
      className={
        isCompact
          ? 'cs-glass-pill inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold !text-charcoal-700 transition-colors cursor-pointer select-none'
          : isAuto
            ? 'cs-glass-pill inline-flex h-8 w-8 sm:w-auto shrink-0 items-center justify-center gap-1.5 rounded-full sm:px-3 text-xs font-semibold !text-charcoal-700 transition-colors cursor-pointer whitespace-nowrap select-none'
            : 'cs-glass-pill inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold !text-charcoal-700 transition-colors cursor-pointer whitespace-nowrap select-none'
      }
      aria-label="О рейтинге выставок"
      title="О рейтинге выставок"
    >
      <Info className="h-3.5 w-3.5 text-camel-700 shrink-0" aria-hidden />
      {isAuto ? (
        <span className="hidden sm:inline">О рейтинге</span>
      ) : !isCompact ? (
        <span>О рейтинге</span>
      ) : null}
    </button>
  )

  return (
    <ModernDropdown trigger={trigger} width="340px" portal closeOnScroll>
      {SHOW_RATING_MODAL_CONTENT}
    </ModernDropdown>
  )
}
