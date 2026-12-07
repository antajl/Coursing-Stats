import type { CriteriaTuple } from './coursingCriteriaTypes'
import { COURSING_CRITERIA_ITEMS } from './coursingCriteriaTypes'

interface CoursingRadarSvgProps {
  primary: CriteriaTuple
  secondary?: CriteriaTuple | null
  primaryLabel: string
  secondaryLabel?: string
  soloNote?: string
  /** Убирает внешнюю рамку при встраивании в карточку паспорта собаки */
  embedded?: boolean
}

const CX = 148
const CY = 124
const RADIUS = 96
const START_ANGLE = -Math.PI / 2

function pointAt(axisIdx: number, ratio: number): [number, number] {
  const angle = START_ANGLE + (axisIdx * 2 * Math.PI) / 5
  const r = RADIUS * Math.max(0, Math.min(1, ratio))
  return [CX + r * Math.cos(angle), CY + r * Math.sin(angle)]
}

function polygonPoints(values: CriteriaTuple, minFloor: number, maxCeil: number): string {
  const span = maxCeil - minFloor
  return values
    .map((val, idx) => {
      const clamped = Math.max(minFloor, Math.min(maxCeil, val))
      const ratio = span > 0 ? (clamped - minFloor) / span : 0
      const [x, y] = pointAt(idx, ratio)
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
}

function ringPoints(ratio: number): string {
  return Array.from({ length: 5 }, (_, idx) => {
    const [x, y] = pointAt(idx, ratio)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')
}

function formatTick(val: number): string {
  return Number.isInteger(val) ? String(val) : val.toFixed(1)
}

export function CoursingRadarSvg({
  primary,
  secondary = null,
  primaryLabel,
  secondaryLabel,
  soloNote,
  embedded = false,
}: CoursingRadarSvgProps) {
  const allValues = secondary ? [...primary, ...secondary] : primary
  const minVal = Math.min(...allValues)
  const maxVal = Math.max(...allValues)
  // Auto-zoom corridor around observed scores so 0.2–0.5 pt deltas remain clearly legible on the radar
  const maxCeil = Math.min(20, Math.max(12, Math.ceil((maxVal + 0.4) * 2) / 2))
  const minFloor = Math.max(0, Math.min(Math.floor((minVal - 0.6) * 2) / 2, maxCeil - 3))
  const span = Math.max(1, maxCeil - minFloor)
  const rings = [
    minFloor + span / 3,
    minFloor + (2 * span) / 3,
    maxCeil,
  ].map((v) => Math.round(v * 10) / 10)

  const primaryPoly = polygonPoints(primary, minFloor, maxCeil)
  const secondaryPoly = secondary ? polygonPoints(secondary, minFloor, maxCeil) : null

  const containerClass = embedded
    ? 'flex w-full flex-col items-center'
    : 'flex h-full w-full flex-col items-center justify-between rounded-xl border border-old-money-100/90 bg-cream-50/45 px-2 py-2'

  const ariaLabel = secondary && secondaryLabel
    ? `Диаграмма 5 критериев курсинга: ${primaryLabel} и ${secondaryLabel}`
    : `Диаграмма 5 критериев курсинга: ${primaryLabel}`

  return (
    <div className={containerClass}>
      <svg
        viewBox="0 0 296 238"
        className={`w-full ${embedded ? 'max-w-[205px]' : 'max-w-[310px]'} h-auto select-none my-auto`}
        role="img"
        aria-label={ariaLabel}
      >
        {/* Concentric reference pentagons (tick labels sit in the top-right sector so top vertex label stays clear) */}
        {rings.map((tick, ringIdx) => {
          const ratio = (tick - minFloor) / span
          const [x0, y0] = pointAt(0, ratio)
          const [x1, y1] = pointAt(1, ratio)
          const labelX = x0 + (x1 - x0) * 0.42
          const labelY = y0 + (y1 - y0) * 0.42
          const isOuter = ringIdx === rings.length - 1
          return (
            <g key={tick}>
              <polygon
                points={ringPoints(ratio)}
                fill="none"
                stroke="#e5dccb"
                strokeWidth={isOuter ? 1.15 : 0.85}
                strokeDasharray={isOuter ? undefined : '3 3'}
              />
              <text
                x={labelX.toFixed(1)}
                y={(labelY - 2).toFixed(1)}
                textAnchor="middle"
                paintOrder="stroke"
                stroke="#ffffff"
                strokeWidth={2.5}
                fill="#78716c"
                className="fill-charcoal-400 font-mono text-[8.5px]"
              >
                {formatTick(tick)}
              </text>
            </g>
          )
        })}

        {/* Radial axes */}
        {COURSING_CRITERIA_ITEMS.map((item, idx) => {
          const [ax, ay] = pointAt(idx, 1)
          const labelRatio = idx === 0 ? 1.15 : idx === 2 || idx === 3 ? 1.14 : 1.11
          const [lx, ly] = pointAt(idx, labelRatio)
          const anchor =
            idx === 0 ? 'middle' : idx === 1 || idx === 2 ? 'start' : 'end'
          const dy = idx === 0 ? -3 : idx === 2 || idx === 3 ? 7 : 3
          return (
            <g key={item.key}>
              <line
                x1={CX}
                y1={CY}
                x2={ax.toFixed(1)}
                y2={ay.toFixed(1)}
                stroke="#e5dccb"
                strokeWidth={0.9}
              />
              <text
                x={lx.toFixed(1)}
                y={(ly + dy).toFixed(1)}
                textAnchor={anchor}
                fill="#44403c"
                className="fill-charcoal-700 font-sans text-[10px] font-semibold"
              >
                {item.key} · {primary[idx].toFixed(1)}
              </text>
            </g>
          )
        })}

        {/* Comparison baseline polygon (dashed camel) */}
        {secondaryPoly && (
          <polygon
            points={secondaryPoly}
            fill="rgba(178, 130, 71, 0.12)"
            stroke="#9a6b32"
            strokeWidth={1.6}
            strokeDasharray="4 3"
            strokeLinejoin="round"
          />
        )}

        {/* Primary polygon (solid forest) */}
        <polygon
          points={primaryPoly}
          fill="rgba(21, 128, 61, 0.16)"
          stroke="#15803d"
          strokeWidth={2.1}
          strokeLinejoin="round"
        />

        {/* Vertex dots on baseline polygon */}
        {secondary && secondary.map((val, idx) => {
          const clamped = Math.max(minFloor, Math.min(maxCeil, val))
          const ratio = span > 0 ? (clamped - minFloor) / span : 0
          const [vx, vy] = pointAt(idx, ratio)
          return (
            <circle
              key={`sec-${COURSING_CRITERIA_ITEMS[idx].key}`}
              cx={vx.toFixed(1)}
              cy={vy.toFixed(1)}
              r={2.4}
              fill="#9a6b32"
              stroke="#ffffff"
              strokeWidth={1}
            />
          )
        })}

        {/* Vertex dots on primary polygon */}
        {primary.map((val, idx) => {
          const clamped = Math.max(minFloor, Math.min(maxCeil, val))
          const ratio = span > 0 ? (clamped - minFloor) / span : 0
          const [vx, vy] = pointAt(idx, ratio)
          return (
            <circle
              key={COURSING_CRITERIA_ITEMS[idx].key}
              cx={vx.toFixed(1)}
              cy={vy.toFixed(1)}
              r={3.2}
              fill="#15803d"
              stroke="#ffffff"
              strokeWidth={1.25}
            />
          )
        })}
      </svg>

      {/* Legend */}
      <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-[11px] text-charcoal-600 whitespace-nowrap">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2 w-3 rounded-xs border border-forest-700 bg-forest-700/20" />
          <span className="font-medium text-charcoal-800">{primaryLabel}</span>
        </span>
        {secondary && secondaryLabel ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0 w-3 border-t-2 border-dashed border-camel-700" />
            <span>{secondaryLabel}</span>
          </span>
        ) : (
          soloNote && !embedded && (
            <span className="text-charcoal-400">{soloNote}</span>
          )
        )}
        <span className="text-[10px] text-charcoal-400 font-mono">
          {formatTick(minFloor)}–{formatTick(maxCeil)}
        </span>
      </div>
    </div>
  )
}
