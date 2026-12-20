import { Snowflake } from 'lucide-react'
import { useSeasonalTheme } from '../../lib/seasonalTheme'

interface WinterSnowToggleProps {
  variant: 'desktop' | 'drawer'
}

export function WinterSnowToggle({ variant }: WinterSnowToggleProps) {
  const { isSeasonalAvailable, isWinter, toggleWinter } = useSeasonalTheme()
  if (!isSeasonalAvailable) return null

  const label = isWinter ? 'Переключить на классическую тему' : 'Включить зимнюю тему'

  if (variant === 'drawer') {
    return (
      <button
        type="button"
        onClick={toggleWinter}
        aria-pressed={isWinter}
        aria-label={label}
        className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center justify-between text-xs font-semibold text-charcoal-700 hover:bg-cream-100 hover:text-charcoal-900 transition-colors cursor-pointer touch-manipulation"
      >
        <span className="flex items-center gap-2.5">
          <Snowflake
            className={`w-4 h-4 shrink-0 ${isWinter ? 'text-wb-700' : 'text-charcoal-400'}`}
            aria-hidden="true"
          />
          <span>Зимняя тема</span>
        </span>
        <span
          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
            isWinter
              ? 'bg-warm-blue-50 text-wb-700 border-warm-blue-200'
              : 'bg-cream-100 text-charcoal-500 border-old-money-200'
          }`}
        >
          {isWinter ? 'Вкл' : 'Выкл'}
        </span>
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={toggleWinter}
      aria-pressed={isWinter}
      aria-label={label}
      title={label}
      className="cs-glass-pill flex items-center justify-center h-9 w-9 rounded-full cursor-pointer shrink-0 transition-[transform] active:scale-95"
    >
      <Snowflake
        className={`w-4 h-4 transition-colors ${isWinter ? 'text-wb-700' : 'text-charcoal-400'}`}
        aria-hidden="true"
      />
    </button>
  )
}
