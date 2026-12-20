import { Info, Award, Zap } from 'lucide-react'
import ModernDropdown from '../../components/ui/ModernDropdown'
import HoverTooltip from '../../components/ui/HoverTooltip'

function RatingFormulaIcon({ size = 13 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 13 13"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
      className="shrink-0 text-current"
    >
      <circle cx="6.5" cy="6.5" r="5.25" stroke="currentColor" strokeWidth="1.1" opacity="0.85" />
      <circle cx="6.5" cy="4.1" r="0.65" fill="currentColor" />
      <path d="M6.5 5.6v3.1" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" />
    </svg>
  )
}

/** Содержимое модального окна «О рейтинге» */
export const RATING_MODAL_CONTENT = (
  <div className="p-3.5 space-y-3 text-charcoal-800">
    <div className="flex items-center gap-1.5 text-xs font-bold text-charcoal-900 border-b border-old-money-200/80 pb-2">
      <Info className="h-4 w-4 text-camel-700 shrink-0" aria-hidden />
      <span>Как устроен рейтинг курсинга</span>
    </div>

    <div className="space-y-2.5 text-xs">
      <div className="flex items-start gap-2.5">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-amber-100 text-amber-900 text-[11px] font-bold border border-amber-300/80 shadow-2xs">
          1
        </span>
        <div className="leading-tight">
          <div className="flex items-center gap-1 font-semibold text-charcoal-900">
            <Award className="h-3.5 w-3.5 text-amber-600 shrink-0" aria-hidden />
            <span>Медали и победы (главный критерий)</span>
          </div>
          <p className="text-[11px] text-charcoal-600 mt-0.5 leading-snug">
            Золотые медали ставят собаку выше в таблице. При равных победах решает серебро/бронза и эффективность (меньше забегов на медаль).
          </p>
        </div>
      </div>

      <div className="flex items-start gap-2.5">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-camel-100 text-camel-900 text-[11px] font-bold border border-camel-300/80 shadow-2xs">
          2
        </span>
        <div className="leading-tight">
          <div className="flex items-center gap-1 font-semibold text-charcoal-900">
            <Zap className="h-3.5 w-3.5 text-camel-600 shrink-0" aria-hidden />
            <span>Индекс CS v2 (тай-брейкер)</span>
          </div>
          <p className="text-[11px] text-charcoal-600 mt-0.5 leading-snug">
            Оценка качества бега с внутрипородной калибровкой и фактором стабильности. Разрешает ничьи при одинаковых медалях.
          </p>
        </div>
      </div>
    </div>
  </div>
)

const TOOLTIP_CONTENT = (
  <div className="max-w-[20rem] space-y-2.5">
    <p className="text-[12px] font-semibold leading-tight text-charcoal-900">
      Как рассчитывается зачёт сезона
    </p>

    <ol className="list-decimal space-y-1.5 pl-4 text-[11px] leading-snug text-charcoal-700">
      <li>
        <strong>Медали и победы</strong> — первичный критерий (золото важнее серебра). При равных победах решает серебро/бронза и эффективность (меньше забегов на медаль).
      </li>
      <li>
        Индекс <strong>CS v2</strong> используется как решающий тай-брейк качества бега при равных медалях. Учитывает стабильность и
        максимальные оценки судей за технику бега (курсинг / БЗМП).
      </li>
    </ol>

    <div className="space-y-1.5 border-t border-old-money-200/80 pt-2 text-[11px] leading-snug text-charcoal-700">
      <p>
        <strong>CS v2</strong> — оценка судей с внутрипородной калибровкой, учётом пиков, опыта и стабильности. Используется для
        разрешения ничьих при равных медалях.
      </p>
    </div>
  </div>
)

interface CoursingRatingHintProps {
  embedded?: boolean
  as?: 'button' | 'span'
  variant?: 'default' | 'plaque'
}

/** Иконка или бейдж ⓘ у заголовка зачёта сезона. */
export default function CoursingRatingHint({
  embedded = false,
  as = 'button',
  variant = 'default',
}: CoursingRatingHintProps) {
  const Tag = as

  if (variant === 'plaque') {
    return (
      <ModernDropdown
        closeOnScroll
        trigger={
          <button
            type="button"
            className="relative inline-flex min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-6 -my-2.5 -mx-2 sm:my-0 sm:mx-0 items-center justify-center gap-1 rounded-full sm:border sm:border-camel-300/75 sm:bg-white/80 sm:px-2 text-[11px] font-medium text-camel-800 hover:text-camel-950 sm:hover:bg-white sm:hover:border-camel-400 transition-colors cursor-pointer whitespace-nowrap"
            aria-label="Как рассчитывается рейтинг курсинга"
            title="Как рассчитывается рейтинг курсинга"
          >
            <span className="inline-flex h-6 w-6 sm:h-auto sm:w-auto items-center justify-center rounded-full border border-camel-300/75 bg-white/80 sm:border-0 sm:bg-transparent">
              <Info className="h-3 w-3 text-camel-700 shrink-0" aria-hidden />
            </span>
            <span className="hidden sm:inline">О рейтинге</span>
          </button>
        }
        width="340px"
        portal
      >
        {() => RATING_MODAL_CONTENT}
      </ModernDropdown>
    )
  }

  return (
    <HoverTooltip label={TOOLTIP_CONTENT} placement="bottom" variant="site" interactive portal>
      <Tag
        {...(as === 'button' ? { type: 'button' as const } : {})}
        className={
          embedded
            ? 'cursor-help text-charcoal-500 hover:text-charcoal-800 transition-colors p-0.5 -m-0.5 rounded inline-flex items-center align-middle'
            : 'text-xs text-charcoal-500 hover:text-charcoal-800 transition-colors p-1 rounded inline-flex items-center'
        }
        aria-label="Как рассчитывается зачёт сезона"
      >
        <RatingFormulaIcon size={embedded ? 13 : 15} />
      </Tag>
    </HoverTooltip>
  )
}
