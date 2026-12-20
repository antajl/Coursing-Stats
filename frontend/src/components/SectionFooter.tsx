import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import RKFAttribution from './RKFAttribution'
import DoninoAttribution from './DoninoAttribution'

export type SectionFooterSource = 'procoursing' | 'rkf' | 'donino' | 'multi'

interface SectionFooterProps {
  source?: SectionFooterSource
  disclaimer?: string
  note?: ReactNode
  showFeedbackLink?: boolean
  className?: string
}

/**
 * Единый подвал / атрибуция источника для разделов CoursingStats.
 */
export function SectionFooter({
  source,
  disclaimer,
  note,
  showFeedbackLink,
  className = '',
}: SectionFooterProps) {
  const sourceBlock = (
    <>
      {source === 'rkf' && <RKFAttribution variant="inline" />}
      {source === 'donino' && <DoninoAttribution variant="inline" />}
      {source === 'procoursing' && (
        <p className="inline-flex flex-wrap items-center gap-1.5">
          <span>Источники:</span>
          <a
            href="https://procoursing.ru/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] sm:min-h-0 items-center font-medium text-camel-700 underline-offset-2 hover:text-camel-800 hover:underline -my-2 sm:my-0"
          >
            ProCoursing.ru и протоколы организаторов
          </a>
        </p>
      )}
      {source === 'multi' && (
        <p className="inline-flex flex-wrap items-center gap-x-2 gap-y-0">
          <span>Источники:</span>
          <a
            href="https://procoursing.ru/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] sm:min-h-0 items-center font-medium text-camel-700 underline-offset-2 hover:text-camel-800 hover:underline -my-2 sm:my-0"
          >
            ProCoursing.ru
          </a>
          <span className="text-old-money-400 select-none" aria-hidden="true">
            ·
          </span>
          <a
            href="https://rkf.online/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] sm:min-h-0 items-center font-medium text-camel-700 underline-offset-2 hover:text-camel-800 hover:underline -my-2 sm:my-0"
          >
            Портал РКФ
          </a>
          <span className="text-old-money-400 select-none" aria-hidden="true">
            ·
          </span>
          <a
            href="https://runningdog.ru/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] sm:min-h-0 items-center font-medium text-camel-700 underline-offset-2 hover:text-camel-800 hover:underline -my-2 sm:my-0"
          >
            Курсинг Донино
          </a>
        </p>
      )}
    </>
  )

  const resolvedNote =
    note !== undefined
      ? note
      : (showFeedbackLink ?? Boolean(disclaimer))
        ? (
          <span className="inline-flex flex-wrap items-center gap-1.5">
            <span>Нашли неточность?</span>
            <Link
              to="/about/"
              className="inline-flex min-h-[44px] sm:min-h-0 items-center font-medium text-camel-700 underline-offset-2 hover:text-camel-800 hover:underline -my-2 sm:my-0"
            >
              Связаться с проектом
            </Link>
            <span className="text-old-money-400 select-none" aria-hidden="true">
              ·
            </span>
            <Link
              to="/privacy/"
              className="inline-flex min-h-[44px] sm:min-h-0 items-center font-medium text-camel-700 underline-offset-2 hover:text-camel-800 hover:underline -my-2 sm:my-0"
            >
              Политика ПДн
            </Link>
          </span>
        )
        : null

  const hasMeta = Boolean(source || resolvedNote)

  if (!disclaimer && !hasMeta) {
    return null
  }

  return (
    <footer
      className={`mt-8 rounded-2xl border border-old-money-200/80 bg-white/70 backdrop-blur-sm shadow-xs overflow-hidden text-left ${className}`.trim()}
    >
      {hasMeta && (
        <div
          className={`flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 px-4 py-2.5 sm:px-5 text-[11.5px] text-charcoal-600 bg-cream-50/75 ${
            disclaimer ? 'border-b border-old-money-200/70' : ''
          }`}
        >
          <div className="min-w-0">{sourceBlock}</div>
          {resolvedNote && <div className="shrink-0">{resolvedNote}</div>}
        </div>
      )}

      {disclaimer && (
        <div className="px-4 py-3 sm:px-5 sm:py-3.5">
          <p className="text-[11px] sm:text-[11.5px] leading-relaxed text-charcoal-600">
            {disclaimer}
          </p>
        </div>
      )}
    </footer>
  )
}
