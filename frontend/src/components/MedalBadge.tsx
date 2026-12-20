import type { MedalVariant } from './MedalTally'

interface MedalBadgeProps {
  variant: MedalVariant
  count: number
  size?: 'sm' | 'md'
  className?: string
}

const SIZE_STYLES = {
  sm: 'w-5 h-5 text-[10px]',
  md: 'w-6 h-6 text-xs',
}

const VARIANT_STYLES: Record<MedalVariant, { bg: string; border: string; text: string }> = {
  gold: {
    bg: 'var(--medal-gold-bg)',
    border: 'var(--medal-gold-border)',
    text: 'var(--medal-gold-text)',
  },
  silver: {
    bg: 'var(--medal-silver-bg)',
    border: 'var(--medal-silver-border)',
    text: 'var(--medal-silver-text)',
  },
  bronze: {
    bg: 'var(--medal-bronze-bg)',
    border: 'var(--medal-bronze-border)',
    text: 'var(--medal-bronze-text)',
  },
}

export default function MedalBadge({ variant, count, size = 'md', className = '' }: MedalBadgeProps) {
  const styles = VARIANT_STYLES[variant]
  const sizeClass = SIZE_STYLES[size]
  const isZero = count === 0

  return (
    <div
      className={`inline-flex items-center justify-center rounded-full tabular-nums ${isZero ? 'font-medium' : 'font-bold'} ${sizeClass} ${className}`}
      style={{
        backgroundColor: isZero ? 'transparent' : styles.bg,
        color: isZero ? 'var(--om-400, #c7b79e)' : styles.text,
        border: isZero ? 'none' : `1px solid ${styles.border}`,
      }}
      role="img"
      aria-label={`${variant} medal: ${count}`}
    >
      {isZero ? '–' : count}
    </div>
  )
}

const VARIANT_LABELS: Record<MedalVariant, string> = {
  gold: 'Золото',
  silver: 'Серебро',
  bronze: 'Бронза',
}

export function MedalBadgeRow({
  gold = 0,
  silver = 0,
  bronze = 0,
  size = 'sm',
  hideZero = false,
  className = '',
}: {
  gold?: number
  silver?: number
  bronze?: number
  size?: 'sm' | 'md'
  hideZero?: boolean
  className?: string
}) {
  const items: Array<{ variant: MedalVariant; count: number }> = [
    { variant: 'gold', count: gold },
    { variant: 'silver', count: silver },
    { variant: 'bronze', count: bronze },
  ]
  const visible = hideZero ? items.filter((item) => item.count > 0) : items
  if (visible.length === 0) return null

  const pillSize = size === 'md' ? 'px-2 py-0.5 text-xs gap-1.5' : 'px-1.5 py-0.5 text-[10.5px] gap-1'
  const dotSize = size === 'md' ? 'w-3 h-3' : 'w-2.5 h-2.5'

  return (
    <div className={`flex items-center gap-1 ${className}`.trim()}>
      {visible.map(({ variant, count }) => {
        const styles = VARIANT_STYLES[variant]
        const label = `${VARIANT_LABELS[variant]}: ${count}`
        return (
          <span
            key={variant}
            className={`inline-flex items-center rounded-md bg-white/90 font-semibold tabular-nums ${pillSize}`}
            style={{
              border: `1px solid ${styles.border}`,
              color: styles.text,
            }}
            title={label}
            aria-label={label}
          >
            <span
              className={`rounded-full shrink-0 ${dotSize}`}
              style={{
                backgroundColor: styles.bg,
                border: `1px solid ${styles.border}`,
              }}
              aria-hidden
            />
            <span>{count === 0 ? '–' : `×${count}`}</span>
          </span>
        )
      })}
    </div>
  )
}
