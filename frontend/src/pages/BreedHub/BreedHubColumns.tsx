import { useState, useEffect, useMemo } from 'react'
import { ChevronLeft, ChevronRight, ChevronDown, ChevronUp } from 'lucide-react'
import { breedToSlug } from '../../lib/breedMapping'
import type { AnnualDogLeader } from '../../hooks/useStaticData'
import type { AnnualDoninoLeader } from '../../lib/doninoAnnualLeaders'
import type { BreedHubColumnsProps, ColumnTabId } from './types'
import { formatSeasonsCount } from './utils'
import { useBreedHubSwipe } from './components/useBreedHubSwipe'
import { BreedDisciplinePlaque } from './components/BreedDisciplinePlaque'
import {
  DesktopCoursingCell,
  DesktopRacingCell,
  DesktopDoninoCell,
} from './components/DesktopRowCells'
import {
  MobileDogLeaderCards,
  MobileDoninoCards,
} from './components/MobileDisciplineCards'

export type { SpeedRecordItem } from './types'

export default function BreedHubColumns({
  annualLeaders,
  coursingLeaders,
  racingLeaders,
  doninoLeaders,
  annualLeadersLoading,
  doninoLoading: _doninoLoading,
  canonicalKey,
  breedNameRu,
  breedSlug,
}: BreedHubColumnsProps) {
  const coursingList = useMemo(
    () => coursingLeaders || annualLeaders || [],
    [coursingLeaders, annualLeaders],
  )
  const racingList = useMemo(() => racingLeaders || [], [racingLeaders])
  const doninoList = useMemo(() => doninoLeaders || [], [doninoLeaders])

  const slug = breedSlug || breedToSlug(canonicalKey)

  const hasCoursing = coursingList.length > 0 || annualLeadersLoading
  const hasRacing = racingList.length > 0
  const hasDonino = doninoList.length > 0

  // Список активных колонок для спортивной навигации
  const activeTabs = useMemo(() => {
    const tabs: Array<{
      id: ColumnTabId
      label: string
      count: number
      rankingUrl: string
      actionTitle: string
    }> = []

    if (hasCoursing) {
      tabs.push({
        id: 'coursing',
        label: 'Курсинг',
        count: coursingList.length,
        rankingUrl: `/competitions/ranking/2026/?breed=${encodeURIComponent(slug)}&tab=coursing`,
        actionTitle: `Рейтинг курсинга породы ${breedNameRu}`,
      })
    }
    if (hasRacing) {
      tabs.push({
        id: 'racing',
        label: 'Рейсинг',
        count: racingList.length,
        rankingUrl: `/competitions/ranking/2026/?breed=${encodeURIComponent(slug)}&tab=racing`,
        actionTitle: `Рейтинг рейсинга породы ${breedNameRu}`,
      })
    }
    if (hasDonino) {
      tabs.push({
        id: 'donino',
        label: 'Донино',
        count: doninoList.length,
        rankingUrl: `/speed-records/?breed=${encodeURIComponent(slug)}`,
        actionTitle: `Рекорды Донино породы ${breedNameRu}`,
      })
    }
    return tabs
  }, [hasCoursing, hasRacing, hasDonino, coursingList.length, racingList.length, doninoList.length, slug, breedNameRu])

  const [activeMobileTab, setActiveMobileTab] = useState<ColumnTabId>('coursing')

  // Гарантируем, что активный мобильный таб существует среди доступных
  useEffect(() => {
    if (activeTabs.length > 0 && !activeTabs.some((t) => t.id === activeMobileTab)) {
      setActiveMobileTab(activeTabs[0].id)
    }
  }, [activeTabs, activeMobileTab])

  const activeTabObj = useMemo(
    () => activeTabs.find((t) => t.id === activeMobileTab) || activeTabs[0],
    [activeTabs, activeMobileTab],
  )

  const activeTabIndex = useMemo(() => {
    const idx = activeTabs.findIndex((t) => t.id === activeMobileTab)
    return idx >= 0 ? idx : 0
  }, [activeTabs, activeMobileTab])

  // Язычки-бейджики слева и справа от заголовка
  const prevTab = useMemo(() => {
    if (activeTabIndex <= 0) return null
    return activeTabs[activeTabIndex - 1]
  }, [activeTabs, activeTabIndex])

  const nextTab = useMemo(() => {
    if (activeTabIndex >= activeTabs.length - 1) return null
    return activeTabs[activeTabIndex + 1]
  }, [activeTabs, activeTabIndex])

  // Мобильный свайп-жест между слайдами
  const {
    trackRef,
    getSlideOffset,
    startDrag,
    moveDrag,
    endDrag,
    cancelDrag,
    handleClickCapture,
  } = useBreedHubSwipe({
    activeTabsCount: activeTabs.length,
    activeTabIndex,
    onTabChange: (targetIndex) => {
      setActiveMobileTab(activeTabs[targetIndex].id)
    },
    gapPx: 16,
  })

  // Сводные данные по годам для выравнивания строк десктопа
  const coursingByYear = useMemo(() => {
    const map = new Map<number, AnnualDogLeader>()
    coursingList.forEach((item) => map.set(item.year, item))
    return map
  }, [coursingList])

  const racingByYear = useMemo(() => {
    const map = new Map<number, AnnualDogLeader>()
    racingList.forEach((item) => map.set(item.year, item))
    return map
  }, [racingList])

  const doninoByYear = useMemo(() => {
    const map = new Map<number, AnnualDoninoLeader>()
    doninoList.forEach((item) => map.set(item.year, item))
    return map
  }, [doninoList])

  const allYears = useMemo(() => {
    const set = new Set<number>()
    coursingList.forEach((item) => set.add(item.year))
    racingList.forEach((item) => set.add(item.year))
    doninoList.forEach((item) => set.add(item.year))
    return Array.from(set).sort((a, b) => b - a)
  }, [coursingList, racingList, doninoList])

  const DEFAULT_VISIBLE_SEASONS = 3
  const [isArchiveExpanded, setIsArchiveExpanded] = useState(false)

  const visibleYears = useMemo(() => {
    if (isArchiveExpanded || allYears.length <= DEFAULT_VISIBLE_SEASONS) {
      return allYears
    }
    return allYears.slice(0, DEFAULT_VISIBLE_SEASONS)
  }, [allYears, isArchiveExpanded])

  const hasMoreSeasons = allYears.length > DEFAULT_VISIBLE_SEASONS
  const remainingSeasonsCount = allYears.length - DEFAULT_VISIBLE_SEASONS

  const totalColumnsCount =
    (hasCoursing ? 1 : 0) +
    (hasRacing ? 1 : 0) +
    (hasDonino ? 1 : 0)

  const desktopGridClass =
    totalColumnsCount === 3
      ? 'lg:grid-cols-3'
      : totalColumnsCount === 2
      ? 'lg:grid-cols-2'
      : 'lg:grid-cols-1'

  if (totalColumnsCount === 0) {
    return null
  }

  return (
    <div
      id="sport"
      className="rounded-2xl border border-camel-300/70 bg-white shadow-2xs overflow-hidden scroll-mt-24 md:scroll-mt-28"
    >
      {/* ================= ДЕСКТОПНЫЙ ВИД (>= 1024px): 3 параллельные колонки с четкими разделителями ================= */}
      <div className="hidden lg:block w-full">
        {/* Шапка таблицы: плашки дисциплин */}
        <div className={`grid ${desktopGridClass} divide-x divide-camel-300/80 bg-cream-100`}>
          {hasCoursing && (
            <div>
              <BreedDisciplinePlaque
                discipline="coursing"
                count={coursingList.length}
                canonicalKey={canonicalKey}
                breedNameRu={breedNameRu}
              />
            </div>
          )}
          {hasRacing && (
            <div>
              <BreedDisciplinePlaque
                discipline="racing"
                count={racingList.length}
                canonicalKey={canonicalKey}
                breedNameRu={breedNameRu}
              />
            </div>
          )}
          {hasDonino && (
            <div>
              <BreedDisciplinePlaque
                discipline="donino"
                count={doninoList.length}
                canonicalKey={canonicalKey}
                breedNameRu={breedNameRu}
              />
            </div>
          )}
        </div>

        {/* Строки таблицы со сквозными полосками */}
        {annualLeadersLoading ? (
          <p className="text-xs text-old-money-600 py-8 text-center">Загрузка архива по годам…</p>
        ) : allYears.length === 0 ? (
          <p className="text-xs text-old-money-600 py-8 text-center">Спортивных данных пока нет.</p>
        ) : (
          <div className="divide-y divide-old-money-100">
            {visibleYears.map((year) => {
              const coursingItem = coursingByYear.get(year)
              const racingItem = racingByYear.get(year)
              const doninoItem = doninoByYear.get(year)

              return (
                <div
                  key={year}
                  className={`grid ${desktopGridClass} divide-x divide-camel-300/80 hover:bg-cream-50/50 transition-colors items-center min-h-[52px]`}
                >
                  {hasCoursing && (
                    <div className="px-3 py-2 min-w-0 h-full flex items-center">
                      <DesktopCoursingCell
                        item={coursingItem}
                        year={year}
                        canonicalKey={canonicalKey}
                      />
                    </div>
                  )}
                  {hasRacing && (
                    <div className="px-3 py-2 min-w-0 h-full flex items-center">
                      <DesktopRacingCell
                        item={racingItem}
                        year={year}
                        canonicalKey={canonicalKey}
                      />
                    </div>
                  )}
                  {hasDonino && (
                    <div className="px-3 py-2 min-w-0 h-full flex items-center">
                      <DesktopDoninoCell
                        item={doninoItem}
                        year={year}
                        canonicalKey={canonicalKey}
                        breedNameRu={breedNameRu}
                      />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* ================= МОБИЛЬНЫЙ ВИД (< 1024px): язычки-бейджики по бокам, название в середине ================= */}
      <div className="block lg:hidden w-full">
        <div className="donino-column-plaque relative flex h-11 min-h-[44px] items-center justify-between border-b border-camel-300/60 bg-cream-100 px-3 select-none overflow-hidden">
          {prevTab && (
            <button
              type="button"
              onClick={() => setActiveMobileTab(prevTab.id)}
              className="absolute left-0 top-1/2 -translate-y-1/2 z-20 inline-flex items-center gap-1 bg-cream-50/85 text-camel-950 font-bold text-[11px] py-1 pl-2.5 pr-3 rounded-r-full border-y border-r border-camel-400/60 shadow-xs backdrop-blur-md transition-[transform,color,background-color,border-color,box-shadow] hover:bg-camel-100/90 active:scale-95 cursor-pointer select-none"
              title={`Перейти: ${prevTab.label}`}
            >
              <ChevronLeft className="w-3.5 h-3.5 text-camel-800 shrink-0" aria-hidden />
              <span className="tracking-tight">{prevTab.label}</span>
            </button>
          )}

          {/* Заголовок текущего экрана */}
          <div className="flex-1 text-center truncate px-12">
            <span className="font-serif font-bold text-xs sm:text-sm tracking-wide text-charcoal-900 inline-flex items-center gap-1.5">
              <span>{activeTabObj?.label || 'Дисциплина'}</span>
              <span className="text-[11px] font-sans font-semibold text-camel-800 tabular-nums">
                ({activeTabObj?.count || 0})
              </span>
            </span>
          </div>

          {/* Правый язычок */}
          {nextTab && (
            <button
              type="button"
              onClick={() => setActiveMobileTab(nextTab.id)}
              className="absolute right-0 top-1/2 -translate-y-1/2 z-20 inline-flex items-center gap-1 bg-cream-50/85 text-camel-950 font-bold text-[11px] py-1 pl-3 pr-2.5 rounded-l-full border-y border-l border-camel-400/60 shadow-xs backdrop-blur-md transition-[transform,color,background-color,border-color,box-shadow] hover:bg-camel-100/90 active:scale-95 cursor-pointer select-none"
              title={`Перейти: ${nextTab.label}`}
            >
              <span className="tracking-tight">{nextTab.label}</span>
              <ChevronRight className="w-3.5 h-3.5 text-camel-800 shrink-0" aria-hidden />
            </button>
          )}
        </div>

        {/* Свайп-контейнер со слайдами (единая физика useHorizontalSwipe с зазором 16px) */}
        <div
          className="relative w-full overflow-hidden touch-pan-y select-none"
          onMouseDown={(e) => startDrag(e.clientX, e.clientY)}
          onMouseMove={(e) => moveDrag(e.clientX, e.clientY)}
          onMouseUp={(e) => endDrag(e.clientX)}
          onMouseLeave={cancelDrag}
          onTouchStart={(e) => {
            if (e.touches[0]) startDrag(e.touches[0].clientX, e.touches[0].clientY)
          }}
          onTouchMove={(e) => {
            if (e.touches[0]) moveDrag(e.touches[0].clientX, e.touches[0].clientY)
          }}
          onTouchEnd={(e) => {
            if (e.changedTouches[0]) endDrag(e.changedTouches[0].clientX)
          }}
          onTouchCancel={cancelDrag}
          onClickCapture={handleClickCapture}
        >
          <div
            ref={trackRef}
            className="flex flex-nowrap w-full min-w-0 gap-4 [transform:translateZ(0)] [backface-visibility:hidden]"
            style={{
              transform:
                activeTabs.length <= 1
                  ? 'none'
                  : `translate3d(${getSlideOffset(activeTabIndex)}, 0, 0)`,
              willChange: activeTabs.length > 1 ? 'transform' : 'auto',
            }}
          >
            {activeTabs.map((tab) => (
              <div key={tab.id} className="w-full max-w-full min-w-0 shrink-0 basis-full">
                {tab.id === 'coursing' && (
                  <MobileDogLeaderCards
                    years={visibleYears}
                    byYear={coursingByYear}
                    canonicalKey={canonicalKey}
                    mode="coursing"
                  />
                )}
                {tab.id === 'racing' && (
                  <MobileDogLeaderCards
                    years={visibleYears}
                    byYear={racingByYear}
                    canonicalKey={canonicalKey}
                    mode="racing"
                  />
                )}
                {tab.id === 'donino' && (
                  <MobileDoninoCards
                    years={visibleYears}
                    byYear={doninoByYear}
                    canonicalKey={canonicalKey}
                    breedNameRu={breedNameRu}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Кнопка раскрытия/сворачивания полного архива (по умолчанию видны 3 сезона) */}
      {hasMoreSeasons && (
        <button
          type="button"
          onClick={() => setIsArchiveExpanded(!isArchiveExpanded)}
          className="w-full py-2.5 px-4 bg-cream-50/70 hover:bg-cream-100/90 active:bg-cream-200/60 text-xs font-semibold text-charcoal-700 hover:text-camel-800 border-t border-camel-300/60 transition-colors flex items-center justify-center gap-1.5 cursor-pointer select-none"
          aria-expanded={isArchiveExpanded}
        >
          {isArchiveExpanded ? (
            <>
              <span>Свернуть до последних сезонов</span>
              <ChevronUp className="w-3.5 h-3.5 text-camel-700" aria-hidden />
            </>
          ) : (
            <>
              <span>
                Показать весь архив с {allYears[allYears.length - 1]} года (ещё {formatSeasonsCount(remainingSeasonsCount)})
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-camel-700" aria-hidden />
            </>
          )}
        </button>
      )}
    </div>
  )
}
