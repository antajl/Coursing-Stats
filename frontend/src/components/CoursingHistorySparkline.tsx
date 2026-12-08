import { useId, useMemo } from 'react'
import { parseRecordDate, time350ToSpeedKmh } from '../lib/recordDates'

export interface CoursingTimelinePoint {
  time_seconds: number
  date: string
  isCurrent: boolean
}

function isHistoryEntry(value: unknown): value is { time_seconds: number; date: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'time_seconds' in value &&
    'date' in value &&
    typeof (value as { time_seconds: unknown }).time_seconds === 'number' &&
    typeof (value as { date: unknown }).date === 'string'
  )
}

export function buildCoursingTimeline(
  current: { time_seconds: number; date: string },
  history: unknown[] | undefined
): CoursingTimelinePoint[] {
  const points: Array<CoursingTimelinePoint & { ts: number }> = []

  for (const entry of history ?? []) {
    if (!isHistoryEntry(entry)) continue
    const ts = parseRecordDate(entry.date)?.getTime()
    if (ts == null) continue
    points.push({
      time_seconds: entry.time_seconds,
      date: entry.date,
      isCurrent: false,
      ts,
    })
  }

  const currentTs = parseRecordDate(current.date)?.getTime()
  if (currentTs != null) {
    points.push({
      time_seconds: current.time_seconds,
      date: current.date,
      isCurrent: true,
      ts: currentTs,
    })
  }

  return points
    .sort((a, b) => a.ts - b.ts)
    .map(({ time_seconds, date, isCurrent }) => ({ time_seconds, date, isCurrent }))
}

interface CoursingHistorySparklineProps {
  current: { time_seconds: number; date: string }
  history?: unknown[]
  points?: CoursingTimelinePoint[]
  className?: string
  /** SVG viewBox width (default 200). Increase for wider slots without distorting text/dots. */
  viewBoxWidth?: number
}

export default function CoursingHistorySparkline({
  current,
  history,
  points: propPoints,
  className = '',
  viewBoxWidth = 200,
}: CoursingHistorySparklineProps) {
  const gradientId = useId()
  const points = useMemo(
    () => propPoints ?? buildCoursingTimeline(current, history),
    [propPoints, current, history],
  )

  if (points.length < 2) return null

  const width = viewBoxWidth
  const height = 40
  const padding = { top: 12, right: 16, bottom: 4, left: 14 }
  const times = points.map((point) => point.time_seconds)
  const minTime = Math.min(...times)
  const maxTime = Math.max(...times)
  const range = Math.max(maxTime - minTime, 0.5)
  const minY = minTime - range * 0.2
  const maxY = maxTime + range * 0.2
  const spanY = maxY - minY

  const innerW = width - padding.left - padding.right
  const innerH = height - padding.top - padding.bottom
  const floorY = padding.top + innerH

  const coords = points.map((point, index) => {
    const x = padding.left + (index / (points.length - 1)) * innerW
    // Меньше секунд — выше на графике (лучше результат)
    const y = padding.top + ((point.time_seconds - minY) / spanY) * innerH
    return { ...point, x, y }
  })

  const linePath = coords.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ')
  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${floorY} L ${coords[0].x} ${floorY} Z`

  const formatTime = (value: number) => value.toFixed(2).replace('.', ',')
  const pointTooltip = (p: CoursingTimelinePoint) =>
    `${formatTime(p.time_seconds)} с (${time350ToSpeedKmh(p.time_seconds).toFixed(1)} км/ч, ${p.date})`

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={`h-10 w-full ${viewBoxWidth > 200 ? 'max-w-none' : 'max-w-[200px]'} ${className}`}
      role="img"
      aria-label={`История времени 350 м: от ${formatTime(minTime)} с (${time350ToSpeedKmh(minTime).toFixed(1)} км/ч) до ${formatTime(maxTime)} с (${time350ToSpeedKmh(maxTime).toFixed(1)} км/ч)`}
    >
      <title>{points.map(pointTooltip).join(' → ')}</title>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--camel-400)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="var(--camel-400)" stopOpacity="0" />
        </linearGradient>
      </defs>

      <line
        x1={padding.left}
        y1={floorY}
        x2={width - padding.right}
        y2={floorY}
        className="stroke-old-money-200"
        strokeWidth="1"
      />

      <path d={areaPath} fill={`url(#${gradientId})`} />

      <path
        d={linePath}
        fill="none"
        className="stroke-camel-600"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {coords.map((point, index) => {
        const isFirst = index === 0
        const isLast = index === coords.length - 1
        const showLabel = coords.length <= 3 || isFirst || isLast || point.isCurrent
        const anchor = isLast ? 'end' : isFirst ? 'start' : 'middle'
        const textX = isLast ? point.x + 2 : isFirst ? point.x - 2 : point.x

        return (
          <g key={`${point.date}-${point.time_seconds}-${index}`}>
            {showLabel && (
              <text
                x={textX}
                y={Math.max(point.y - 6, 9)}
                textAnchor={anchor}
                className={
                  point.isCurrent
                    ? 'fill-camel-800 text-[9.5px] font-bold'
                    : 'fill-old-money-600 text-[8.5px] font-semibold'
                }
              >
                {formatTime(point.time_seconds)}
              </text>
            )}
            <circle
              cx={point.x}
              cy={point.y}
              r={point.isCurrent ? 3.5 : 2.5}
              className={
                point.isCurrent
                  ? 'fill-camel-600 stroke-white'
                  : 'fill-old-money-400 stroke-white'
              }
              strokeWidth="1.5"
            />
          </g>
        )
      })}
    </svg>
  )
}
