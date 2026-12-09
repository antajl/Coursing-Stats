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
        <p className="inline-flex items-center gap-1.5">
          <span>Источники:</span>
          <a
            href="https://procoursing.ru/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-camel-700 underline-offset-2 hover:text-camel-800 hover:underline"
          >
            ProCoursing.ru и протоколы организаторов
          </a>
        </p>
      )}
      {source === 'multi' && (
        <p className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>Источники:</span>
          <a
            href="https://procoursing.ru/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-camel-700 underline-offset-2 hover:text-camel-800 hover:underline"
          >
            ProCoursing.ru
          </a>
          <span className="text-old-money-300" aria-hidden>
            ·
          </span>
          <a
            href="https://rkf.online/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-camel-700 underline-offset-2 hover:text-camel-800 hover:underline"
          >
            Портал РКФ
          </a>
          <span className="text-old-money-300" aria-hidden>
            ·
          </span>
          <a
            href="https://runningdog.ru/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-camel-700 underline-offset-2 hover:text-camel-800 hover:underline"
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
          <span className="inline-flex items-center gap-1.5">
            <span>Нашли неточность?</span>
            <Link
              to="/about/"
              className="font-medium text-camel-700 underline-offset-2 hover:text-camel-800 hover:underline"
            >
              Связаться с проектом
            </Link>
          </span>
        )
        : null

  const hasMeta = Boolean(source || resolvedNote)

  return (
    <footer
      className={`mt-8 border-t border-old-money-200/80 pt-4 pb-2 text-left ${className}`.trim()}
    >
      {disclaimer && hasMeta ? (
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
          <p className="max-w-3xl text-[11px] sm:text-[11.5px] leading-relaxed text-charcoal-600">
            {disclaimer}
          </p>
          <div className="flex flex-col gap-1.5 text-[11px] text-charcoal-500 lg:items-end lg:text-right shrink-0">
            {sourceBlock}
            {resolvedNote && <span>{resolvedNote}</span>}
          </div>
        </div>
      ) : (
        <>
          {disclaimer && (
            <p className="max-w-3xl text-[11px] sm:text-[11.5px] leading-relaxed text-charcoal-600">
              {disclaimer}
            </p>
          )}
          {hasMeta && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-charcoal-500">
              {sourceBlock}
              {resolvedNote && <span>{resolvedNote}</span>}
            </div>
          )}
        </>
      )}
    </footer>
  )
}
