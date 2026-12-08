import { useMemo, memo } from 'react'
import { Link } from 'react-router-dom'
import { Camera, Circle, Minus } from 'lucide-react'
import CoursingHistorySparkline, {
  buildCoursingTimeline,
  type CoursingTimelinePoint,
} from '../../components/CoursingHistorySparkline'
import DogSexIcon from '../../components/DogSexIcon'
import OwnerCrownName from '../../components/OwnerCrownName'
import SpeedHistorySparkline, {
  buildSpeedTimeline,
  type SpeedTimelinePoint,
} from '../../components/SpeedHistorySparkline'
import RankBadge, { DeltaBadge } from '../../components/RankBadge'
import {
  formatRecordDate,
  formatDoninoSpeedKmh,
  parseRecordHistory,
  time350ToSpeedKmh,
} from '../../lib/recordDates'
import { toDogTitleCase } from '../../lib/dogName'
import { canonicalBreed, displayBreed } from '../../lib/breedMapping'
import { CANDIDATE_BREEDS } from '../TopDogs/QuickBreedBar/constants'

const SHORT_BREED_MAP = new Map(CANDIDATE_BREEDS.map((item) => [item.key, item.label]))

function formatShortDoninoBreed(breed: string): string {
  const canon = canonicalBreed(breed)
  const shortLabel = SHORT_BREED_MAP.get(canon)
  if (shortLabel) return shortLabel
  return displayBreed(breed).primary || breed
}

function formatCompactRecordDate(date: string): string {
  return formatRecordDate(date).replace(/\.20(\d{2})$/, '.$1')
}

interface DoninoListRecordRowProps {
  mode: 'speed' | 'coursing'
  name: string
  breed: string
  sex?: string
  date?: string
  status?: string
  history?: unknown
  speedKmh?: number
  timeSeconds?: number
  screenshotUrl?: string
  trackType?: string | null
  /** Flat row inside DoninoColumnShell (default true — only used there). */
  embedded?: boolean
  rank?: number
  delta?: number | 'NEW' | null
  /** If true, omit redundant breed name and collapse date + track into one line (e.g. in BreedHub). */
  hideBreed?: boolean
  /** Compact vertical padding (py-1 sm:py-1.5). */
  compact?: boolean
}

function formatTime(value: number): string {
  return Number(value).toFixed(2)
}

function getTrackTypeIcon(trackType: string | null | undefined) {
  if (!trackType) return null
  const lower = trackType.toLowerCase()
  if (lower.includes('круг') || lower.includes('circle')) {
    return <Circle size={10} className="text-camel-600 inline shrink-0" />
  }
  if (lower.includes('прямая') || lower.includes('straight') || lower.includes('line')) {
    return <Minus size={10} className="text-camel-600 inline shrink-0" />
  }
  return null
}

function DoninoListRecordRow({
  mode,
  name,
  breed,
  sex,
  date,
  status: _status,
  history,
  speedKmh,
  timeSeconds,
  screenshotUrl,
  trackType,
  embedded = true,
  rank,
  delta,
  hideBreed = false,
  compact = false,
}: DoninoListRecordRowProps) {
  const historyItems = useMemo(
    () => (Array.isArray(history) ? history : parseRecordHistory(history)),
    [history],
  )

  const coursingSpeedKmh = useMemo(() => {
    if (mode !== 'coursing' || timeSeconds == null || timeSeconds <= 0) return null
    return time350ToSpeedKmh(timeSeconds).toFixed(1)
  }, [mode, timeSeconds])

  const rowClass = embedded
    ? 'donino-list-row donino-list-row--embedded'
    : 'donino-list-row'

  const typedHistory = historyItems as unknown[]
  const timeline = useMemo(
    () =>
      mode === 'speed'
        ? buildSpeedTimeline({ speed_km_h: speedKmh ?? 0, date: date ?? '' }, typedHistory)
        : buildCoursingTimeline({ time_seconds: timeSeconds ?? 0, date: date ?? '' }, typedHistory),
    [mode, speedKmh, timeSeconds, date, typedHistory],
  )
  const hasSparkline = timeline.length >= 2

  const shortBreed = useMemo(() => (breed ? formatShortDoninoBreed(breed) : ''), [breed])

  const displayDate = date ? formatCompactRecordDate(date) : ''

  const sparkline =
    mode === 'speed' ? (
      <SpeedHistorySparkline
        current={{ speed_km_h: speedKmh ?? 0, date: date ?? '' }}
        history={typedHistory}
        points={timeline as SpeedTimelinePoint[]}
        viewBoxWidth={compact ? 200 : 260}
        className={compact ? 'h-5 w-14 sm:w-16' : 'h-6 w-[85px] min-[380px]:w-[105px] sm:h-9 sm:w-full sm:max-w-[234px]'}
      />
    ) : (
      <CoursingHistorySparkline
        current={{ time_seconds: timeSeconds ?? 0, date: date ?? '' }}
        history={typedHistory}
        points={timeline as CoursingTimelinePoint[]}
        viewBoxWidth={compact ? 200 : 260}
        className={compact ? 'h-5 w-14 sm:w-16' : 'h-6 w-[85px] min-[380px]:w-[105px] sm:h-9 sm:w-full sm:max-w-[234px]'}
      />
    )

  const resultMetric = (
    <>
      {mode === 'speed' ? (
        <>
          <div className="flex items-center gap-1 leading-none whitespace-nowrap">
            <span className="text-base sm:text-lg font-bold tabular-nums text-camel-700 leading-none">
              {formatDoninoSpeedKmh(speedKmh)}
            </span>
            <span className="flex flex-col text-[7.5px] sm:text-[8px] font-semibold uppercase tracking-wide text-charcoal-500 leading-[1.1] text-left">
              <span>макс.</span>
              <span>км/ч</span>
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-[10px] sm:text-[10.5px] font-medium text-old-money-500 tabular-nums leading-tight whitespace-nowrap">
            <span>{historyItems.length > 0 ? `${historyItems.length + 1} зам.` : '1 зам.'}</span>
            {trackType && (
              <>
                <span className="text-old-money-300">·</span>
                <span className="inline-flex items-center gap-0.5 text-old-money-600">
                  {getTrackTypeIcon(trackType)}
                  <span>{trackType}</span>
                </span>
              </>
            )}
          </span>
        </>
      ) : (
        <>
          <div className="flex items-center gap-1 leading-none whitespace-nowrap">
            <span className="text-base sm:text-lg font-bold tabular-nums text-camel-700 leading-none">
              {formatTime(timeSeconds ?? 0)}
            </span>
            <span className="text-[8px] sm:text-[8.5px] font-semibold uppercase tracking-wide text-charcoal-500 leading-none">
              сек
            </span>
          </div>
          {coursingSpeedKmh && (
            <span className="text-[10px] sm:text-[10.5px] font-medium text-old-money-500 tabular-nums leading-tight">
              {coursingSpeedKmh} км/ч
            </span>
          )}
        </>
      )}
    </>
  )

  const profileLink = (
    <Link
      to={`/donino-dog/${encodeURIComponent(name)}/${encodeURIComponent(breed)}/`}
      state={{ from: mode === 'speed' ? 'speed-records' : 'coursing-records' }}
      className={`donino-list-row-link group min-w-0 flex-1 border-b border-old-money-200 bg-white ${
        compact ? 'py-0.5 sm:py-1 px-2.5 sm:px-3' : 'min-h-[44px] py-1 px-2.5 sm:px-4'
      } transition-colors duration-150 hover:bg-camel-100/60`}
    >
        <div className={`flex items-center gap-2 min-w-0 ${hasSparkline && !compact ? 'flex-1 sm:flex-none sm:w-[172px] md:w-[182px]' : 'flex-1'}`}>
          {rank != null && (
            <div className="shrink-0 flex items-center justify-center w-7 sm:w-8 mr-0.5 sm:mr-1">
              <RankBadge rank={rank} hideDelta />
            </div>
          )}
          <div className="donino-home-row-main min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <OwnerCrownName name={name} breed={breed} kind="donino">
                <span className="truncate font-sans text-xs sm:text-[13.5px] font-bold leading-tight text-charcoal-900">
                  {toDogTitleCase(name)}
                </span>
              </OwnerCrownName>
              {sex && <DogSexIcon sex={sex} />}
              {delta != null && delta !== 0 && <DeltaBadge delta={delta} className="shrink-0" />}
            </div>

            {hideBreed ? (
              (displayDate || trackType) && (
                <div className="flex min-w-0 items-center gap-1 text-[11px] sm:text-xs text-old-money-500 whitespace-nowrap leading-tight">
                  {displayDate && <span className="shrink-0">{displayDate}</span>}
                  {displayDate && trackType && <span className="text-old-money-300">·</span>}
                  {trackType && (
                    <span className="inline-flex items-center gap-0.5 font-medium text-old-money-600 truncate">
                      {getTrackTypeIcon(trackType)}
                      <span>{trackType}</span>
                    </span>
                  )}
                </div>
              )
            ) : (
              (displayDate || shortBreed) && (
                <div className="flex min-w-0 items-center gap-1 text-[11px] sm:text-xs text-old-money-500 whitespace-nowrap leading-tight">
                  {displayDate && <span className="shrink-0">{displayDate}</span>}
                  {displayDate && shortBreed && <span className="text-old-money-300">·</span>}
                  {shortBreed && (
                    <span className="truncate donino-home-row-breed" title={breed !== shortBreed ? breed : undefined}>
                      {shortBreed}
                    </span>
                  )}
                </div>
              )
            )}
          </div>
        </div>

        {/* Компактный график по центру в одну строку */}
        {hasSparkline && (
          <div className={`donino-list-row-chart shrink-0 flex items-center justify-center ${compact ? 'px-1' : 'sm:flex-1 sm:min-w-0 sm:px-1'}`}>
            {sparkline}
          </div>
        )}

        {/* Результат справа */}
        <div className="relative shrink-0 flex flex-col items-end justify-center text-right min-w-[62px] sm:min-w-[85px]">
          {resultMetric}
        </div>
      </Link>
  )

  if (!screenshotUrl) {
    return <div className={rowClass}>{profileLink}</div>
  }

  return (
    <div className={`${rowClass} donino-list-row--with-screen`}>
      {profileLink}
      <a
        href={screenshotUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Смотреть подтверждение (скриншот/протокол)"
        title="Смотреть подтверждение (скриншот/протокол)"
        className="donino-list-row-screen"
        onClick={(e) => e.stopPropagation()}
      >
        <Camera size={15} strokeWidth={2} aria-hidden />
      </a>
    </div>
  )
}

export default memo(DoninoListRecordRow)
