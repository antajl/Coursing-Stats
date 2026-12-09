import { Link } from 'react-router-dom'
import { Medal } from 'lucide-react'
import { MedalBadgeRow } from '../../components/MedalBadge'
import ProcoursingEventLink from '../../components/ProcoursingEventLink'
import { procoursingUrlForEventId } from '../../lib/procoursingLinks'
import { EventQualificationChips } from './EventQualificationChips'
import { formatScore } from './dogProfileStats'
import {
  DisciplineColumnShell,
  DisciplineHistoryCard,
  DisciplineRankSummary,
  DisciplineStatsCard,
  HistoryExpandToggle,
} from './DisciplineColumnShell'
import { DisciplineHistoryRow } from './DisciplineHistoryRow'
import { HistoryPlacement } from './HistoryPlacement'
import {
  formatRuDate,
  formatShortLocation,
} from './historyFormatters'
import type { ProfileHeaderRank } from './DogProfileHeader'
import { breedToSlug } from '../../lib/breedMapping'

type CoursingStats = {
  total_starts?: number
  best_score?: number | string | null
  best_judge_score?: number | string | null
  avg_judge_score?: number | string | null
  gold?: number
  silver?: number
  bronze?: number
}

type DogEvent = {
  event_id?: string | number | null
  event_type?: string
  competition_kind?: string | null
  title?: string | null
  date_start?: string | null
  location?: string | null
  placement?: number | string | null
  total_score?: number | string | null
  qualification?: string | null
  status?: string | null
  status_reason?: string | null
}

type CoursingColumnProps = {
  hasCoursingData: boolean
  hasCourseMedals: boolean
  coursing: CoursingStats
  coursingEvents: DogEvent[]
  visibleCoursingEvents: DogEvent[]
  eventResultsUrls: Map<number, string>
  bestScoreEventId: string | number | null
  bestJudgeScoreEventId: string | number | null
  avgJudgeScoreEventId: string | number | null
  showAllCoursingEvents: boolean
  onToggleShowAll: () => void
  rank?: ProfileHeaderRank
  breed?: string
}

const THEME = 'forest' as const

export function CoursingColumn({
  hasCoursingData,
  hasCourseMedals,
  coursing,
  coursingEvents,
  visibleCoursingEvents,
  eventResultsUrls,
  bestScoreEventId,
  bestJudgeScoreEventId: _bestJudgeScoreEventId,
  avgJudgeScoreEventId: _avgJudgeScoreEventId,
  showAllCoursingEvents,
  onToggleShowAll,
  rank,
  breed,
}: CoursingColumnProps) {
  if (!hasCoursingData && coursingEvents.length === 0) return null

  const dogBreed = breed || ''
  const rankingUrl = `/competitions/ranking/2026/${dogBreed ? `?breed=${encodeURIComponent(breedToSlug(dogBreed))}` : ''}`
  const bestScoreUrl = bestScoreEventId
    ? procoursingUrlForEventId(eventResultsUrls, bestScoreEventId)
    : null

  const startsCount = coursingEvents.length
  const competitionsCount = startsCount || (typeof coursing.total_starts === 'number' ? coursing.total_starts : 0)

  const isBzmp = coursingEvents.length > 0 && coursingEvents.every((e) => e.competition_kind === 'bzmp' || e.event_type === 'bzmp')
  const columnTitle = isBzmp ? 'БЗМП' : 'Курсинг'

  return (
    <DisciplineColumnShell>
      {hasCoursingData && (
        <DisciplineStatsCard
          theme={THEME}
          title={columnTitle}
          rankingUrl={rankingUrl}
        >
          <div className="flex flex-1 flex-col divide-y divide-old-money-200/80">
            {/* Верх: Подиум (Рейтинг + Медали) */}
            <Link
              to={rankingUrl}
              className="group flex items-center justify-between gap-2 bg-cream-50/70 px-3.5 py-1.5 transition-colors hover:bg-cream-100/70"
              title="Открыть рейтинг породы по курсингу"
            >
              <DisciplineRankSummary
                yearRank={rank?.yearBreedRank}
                allTimeRank={rank?.breedRank}
                fallbackTitle="Состязания"
                fallbackSubtitle="состязания РКФ"
                primaryClassName="text-forest-950"
                secondaryClassName="text-forest-700"
              />

              <div className="shrink-0 flex items-center leading-tight">
                {hasCourseMedals ? (
                  <MedalBadgeRow
                    gold={coursing.gold || 0}
                    silver={coursing.silver || 0}
                    bronze={coursing.bronze || 0}
                    size="sm"
                    hideZero
                  />
                ) : startsCount > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-forest-200 bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-charcoal-700">
                    <Medal className="h-3 w-3 text-forest-600 shrink-0" />
                    <span>Участник</span>
                  </span>
                ) : null}
              </div>
            </Link>

            {/* Центр: Главный рекорд (нативная ссылка в протокол без лишней подписи) */}
            {bestScoreEventId ? (
              <ProcoursingEventLink
                eventId={bestScoreEventId}
                procoursingUrl={bestScoreUrl}
                className="group flex flex-1 flex-col items-center justify-center bg-white px-3.5 py-3 text-center transition-colors hover:bg-forest-50/50"
                title="Открыть протокол лучшего состязания"
              >
                <span className="text-[11px] font-medium text-charcoal-600">
                  Лучший результат
                </span>
                <div className="mt-0.5 flex items-baseline gap-1 text-3xl font-bold tabular-nums tracking-tight text-forest-900">
                  <span>{formatScore(coursing.best_score)}</span>
                  <span className="text-sm font-medium text-charcoal-600">б.</span>
                </div>
              </ProcoursingEventLink>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center bg-white px-3.5 py-3 text-center">
                <span className="text-[11px] font-medium text-charcoal-600">
                  Лучший результат
                </span>
                <div className="mt-0.5 flex items-baseline gap-1 text-3xl font-bold tabular-nums tracking-tight text-forest-900">
                  <span>{formatScore(coursing.best_score)}</span>
                  <span className="text-sm font-medium text-charcoal-600">б.</span>
                </div>
              </div>
            )}

            {/* Низ: Единая двойная строка агрегатных показателей */}
            <div className="grid grid-cols-2 divide-x divide-old-money-200/80 bg-cream-50/70 text-center text-xs shrink-0">
              <div className="px-2 py-2">
                <div className="text-[11px] font-medium text-charcoal-600">Средняя оценка</div>
                <div className="mt-0.5 font-bold tabular-nums text-charcoal-800 text-sm">
                  {formatScore(coursing.avg_judge_score ?? coursing.best_judge_score)}
                </div>
              </div>

              <div className="px-2 py-2">
                <div className="text-[11px] font-medium text-charcoal-600">Всего</div>
                <div className="mt-0.5 font-bold tabular-nums text-charcoal-800 text-sm">
                  {competitionsCount}
                </div>
              </div>
            </div>
          </div>
        </DisciplineStatsCard>
      )}

      {coursingEvents.length > 0 && (
        <DisciplineHistoryCard theme={THEME} participations={coursingEvents.length}>
          <div className="flex-1">
            {visibleCoursingEvents.map((event, idx) => {
              const cardClass =
                'block border-b border-forest-200/70 py-1.5 transition-colors last:border-b-0 hover:bg-forest-50/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-camel-500'
              const headline = (event.competition_kind || event.title || '').trim()
              const shortLoc = formatShortLocation(event.location)
              const hasScore =
                event.total_score != null &&
                Number.isFinite(Number(event.total_score)) &&
                Number(event.total_score) > 0
              const rowTooltip = [event.title || headline, event.location]
                .filter(Boolean)
                .join(' · ')
              const cardBody = (
                <DisciplineHistoryRow
                  title={headline || 'Состязание'}
                  subtitle={shortLoc}
                  titleClassName="text-xs font-semibold text-forest-800"
                  metric={
                    hasScore ? (
                      <span className="font-mono text-xs font-semibold tabular-nums text-forest-800">
                        {formatScore(event.total_score)}
                        <span className="text-[10px] font-normal text-charcoal-600"> б.</span>
                      </span>
                    ) : null
                  }
                  badgeSlot={<HistoryPlacement placement={event.placement} status={event.status} statusReason={event.status_reason} size="xs" />}
                  date={formatRuDate(event.date_start)}
                  chips={<EventQualificationChips qualification={event.qualification as string | null | undefined} inline />}
                />
              )
              return event.event_id ? (
                <ProcoursingEventLink
                  key={idx}
                  eventId={event.event_id}
                  procoursingUrl={procoursingUrlForEventId(eventResultsUrls, event.event_id)}
                  className={`${cardClass} text-inherit no-underline`}
                  title={rowTooltip || undefined}
                >
                  {cardBody}
                </ProcoursingEventLink>
              ) : (
                <div key={idx} className={cardClass} title={rowTooltip || undefined}>
                  {cardBody}
                </div>
              )
            })}
          </div>

          {coursingEvents.length > 3 && (
            <HistoryExpandToggle
              expanded={showAllCoursingEvents}
              onToggle={onToggleShowAll}
              expandLabel={`Показать все ${coursingEvents.length} состязаний`}
            />
          )}
        </DisciplineHistoryCard>
      )}
    </DisciplineColumnShell>
  )
}
