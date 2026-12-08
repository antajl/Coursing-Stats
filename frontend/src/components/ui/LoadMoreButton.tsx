import { ChevronDown } from 'lucide-react'

interface LoadMoreButtonProps {
  remaining: number
  batchSize?: number
  onClick: () => void
  className?: string
}

/**
 * Единая кнопка ручной догрузки списков в стиле Old Money.
 */
export default function LoadMoreButton({
  remaining,
  batchSize = 30,
  onClick,
  className = '',
}: LoadMoreButtonProps) {
  if (remaining <= 0) return null
  const nextBatch = Math.min(batchSize, remaining)
  const label =
    nextBatch < batchSize ? `Показать оставшиеся ${nextBatch}` : `Показать ещё ${batchSize}`

  return (
    <div className={`pt-2 flex justify-center ${className}`.trim()}>
      <button
        type="button"
        onClick={onClick}
        className="cs-glass-pill inline-flex items-center gap-2 rounded-full px-6 h-10 min-h-[44px] sm:min-h-[40px] text-xs font-semibold text-charcoal-800 cursor-pointer"
      >
        <span>{label}</span>
        <ChevronDown className="h-3.5 w-3.5 text-camel-700 shrink-0" strokeWidth={1.75} aria-hidden />
      </button>
    </div>
  )
}
