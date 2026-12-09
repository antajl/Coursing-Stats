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

  return (
    <div className={`flex items-center gap-1 ${className}`.trim()}>
      {visible.map(({ variant, count }) => (
        <MedalBadge key={variant} variant={variant} count={count} size={size} />
      ))}
    </div>
  )
}
