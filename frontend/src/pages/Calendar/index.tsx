import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { SEO } from '../../components/SEO'
import { JsonLd, breadcrumbListSchema } from '../../components/JsonLd'
import EmptyState from '../../components/EmptyState'
import ErrorState from '../../components/ErrorState'
import LoadingCard from '../../components/LoadingCard'
import { MobileSubNavTabs } from '../../components/ui/MobileSubNavTabs'
import { usePublicCalendarVisible } from '../../hooks/useStaticData'
import { useEvents, useYears } from '../../hooks/useApi'
import type { CalendarEvent } from '../Events/eventListUtils'
import {
  buildYearMonths,
  calendarLocations,
  eventHasResults,
  eventLocation,
  eventMatchesQuery,
  eventsInMonth,
  locationMatchesFilter,
  eventsOnDay,
  filterCalendarEvents,
  getApprovalBadge,
  todayIso,
  type ApprovalBadgeTone,
} from './calendarUtils'
import { useCalendarFavorites } from './useCalendarFavorites'
import { notifyMorphCommitted, startMorphTransition } from '../../lib/viewTransition'
import CalendarToolbar from './CalendarToolbar'
import CalendarYearGrid from './CalendarYearGrid'
import CalendarMonthPanel from './CalendarMonthPanel'
import CalendarDayModal from './CalendarDayModal'

export default function CalendarPage() {
  const navigate = useNavigate()
  const calendarVisible = usePublicCalendarVisible('competitions')
  const currentYear = new Date().getFullYear()
  const { year: yearParam } = useParams()
  const requestedYear = yearParam && /^\d{4}$/.test(yearParam) ? Number(yearParam) : null
  const [disciplines, setDisciplines] = useState<Set<string>>(new Set())
  const [onlyFavorites, setOnlyFavorites] = useState(false)
  const [onlyWithResults, setOnlyWithResults] = useState(false)
  const [approvalFilter, setApprovalFilter] = useState<ApprovalBadgeTone | ''>('')
  const [locationFilter, setLocationFilter] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [dayPopup, setDayPopup] = useState<{ iso: string; x: number; y: number; pinned: boolean } | null>(null)
  const [monthView, setMonthView] = useState<number | null>(null)
  const [transitionMonth, setTransitionMonth] = useState<number | null>(null)
  const popupTimers = useRef<{ open?: number; close?: number }>({})
  const popoverHovered = useRef(false)

  const clearPopupTimer = (kind: 'open' | 'close') => {
    const id = popupTimers.current[kind]
    if (id != null) {
      window.clearTimeout(id)
      popupTimers.current[kind] = undefined
    }
  }

  const openDayNow = useCallback((iso: string, x: number, y: number, pinned: boolean) => {
    clearPopupTimer('open')
    clearPopupTimer('close')
    setDayPopup({ iso, x, y, pinned })
  }, [])

  const schedulePopupClose = () => {
    clearPopupTimer('close')
    popupTimers.current.close = window.setTimeout(() => {
      setDayPopup((p) => (p && !p.pinned && !popoverHovered.current ? null : p))
    }, 220)
  }

  const handleDayHover = useCallback((iso: string, x: number, y: number) => {
    clearPopupTimer('close')
    clearPopupTimer('open')
    popupTimers.current.open = window.setTimeout(() => openDayNow(iso, x, y, false), 120)
  }, [openDayNow])

  const handleDayLeave = useCallback(() => {
    clearPopupTimer('open')
    schedulePopupClose()
  }, [])

  const handlePopoverHoverEnter = () => {
    popoverHovered.current = true
    clearPopupTimer('open')
    clearPopupTimer('close')
  }

  const handlePopoverHoverLeave = () => {
    popoverHovered.current = false
    schedulePopupClose()
  }

  // Клик вне поповера и вне ячеек календаря закрывает его
  useEffect(() => {
    if (!dayPopup) return
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as Element | null
      if (t?.closest?.('[role="dialog"], [data-day-cell]')) return
      setDayPopup(null)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [dayPopup])

  useEffect(
    () => () => {
      clearPopupTimer('open')
      clearPopupTimer('close')
    },
    [],
  )

  const { data: yearsData } = useYears()
  const years = useMemo(
    () =>
      yearsData?.success && Array.isArray(yearsData.data)
        ? (yearsData.data as { year: number }[]).map((y: { year: number }) => y.year)
        : [],
    [yearsData],
  )

  const effectiveYear = useMemo(() => {
    if (requestedYear != null && (years.length === 0 || years.includes(requestedYear))) {
      return requestedYear
    }
    if (years.length > 0) {
      return Math.max(...years.filter((y: number) => y <= currentYear), Math.min(...years))
    }
    return requestedYear ?? currentYear
  }, [requestedYear, years, currentYear])

  // Резолвит concurrent-морф после каждого коммита (см. viewTransition.ts)
  useEffect(() => {
    notifyMorphCommitted()
  })

  useEffect(() => {
    if (requestedYear != null && years.length > 0 && effectiveYear !== requestedYear) {
      navigate(`/calendar/${effectiveYear}/`, { replace: true })
    }
  }, [requestedYear, years.length, effectiveYear, navigate])

  const { data: eventsData, isLoading, isError: eventsError, refetch: refetchEvents } = useEvents(String(effectiveYear))
  const allEvents: CalendarEvent[] =
    eventsData?.success && Array.isArray(eventsData.data)
      ? (eventsData.data as unknown as CalendarEvent[])
      : []

  const { favorites, toggle } = useCalendarFavorites()
  const today = todayIso()

  // Поиск дебаунсится: каждая буква иначе перезапускает дорогой rerender сетки.
  const [debouncedSearch, setDebouncedSearch] = useState('')
  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(searchQuery), 200)
    return () => window.clearTimeout(t)
  }, [searchQuery])

  // Фильтры применяются к сетке (~500 ячеек) с низким приоритетом: каждый
  // keystroke/переключение иначе давал серию longtask'ов и фризы.
  const deferred = useDeferredValue({
    disciplines,
    onlyFavorites,
    onlyWithResults,
    approvalFilter,
    locationFilter,
    searchQuery: debouncedSearch,
    favorites,
  })

  const filteredEvents = useMemo(() => {
    let events = filterCalendarEvents(allEvents, deferred.disciplines, false, today)
    if (deferred.onlyFavorites) events = events.filter((e) => deferred.favorites.has(e.id))
    if (deferred.onlyWithResults) events = events.filter(eventHasResults)
    if (deferred.approvalFilter) {
      events = events.filter((e) => getApprovalBadge(e)?.tone === deferred.approvalFilter)
    }
    if (deferred.locationFilter) {
      events = events.filter((e) => locationMatchesFilter(eventLocation(e), deferred.locationFilter))
    }
    if (deferred.searchQuery.trim()) {
      events = events.filter((e) => eventMatchesQuery(e, deferred.searchQuery))
    }
    return events
  }, [allEvents, deferred, today])

  const locations = useMemo(() => calendarLocations(allEvents), [allEvents])

  // buildYearMonths не зависит от событий — мемоизируем только по году/дате,
  // иначе каждая фильтрация пересоздавала ~370 CalendarDay и весь grid.
  const months = useMemo(() => buildYearMonths(effectiveYear), [effectiveYear, today])

  const dayEvents = useMemo(
    () => (dayPopup ? eventsOnDay(filteredEvents, dayPopup.iso) : []),
    [dayPopup, filteredEvents],
  )

  const openMonth = useCallback((monthIndex: number) => {
    setTransitionMonth(monthIndex)
    startMorphTransition(() => setMonthView(monthIndex))
  }, [])

  const handleDayClick = useCallback(
    (iso: string, x: number, y: number) => openDayNow(iso, x, y, true),
    [openDayNow],
  )

  const closeMonth = () => {
    const backTo = transitionMonth
    // CLOSE монтирует всю годовую сетку (~600 ячеек) — concurrent-режим:
    // React рендерит в фоне без longtask'ов, морф стартует после коммита.
    // scrollIntoView — только после конца анимации: синхронный layout
    // посреди захвата снапшотов добавлял лишние longtask'и.
    void startMorphTransition(() => setMonthView(null), undefined, true).then(() => {
      if (backTo != null) {
        document.getElementById(`month-card-${backTo}`)?.scrollIntoView({ block: 'nearest' })
      }
    })
  }

  const handleToggleDiscipline = (d: string) => {
    setDisciplines((prev) => (prev.has(d) ? new Set() : new Set([d])))
  }

  const sectionTabs = [
    { id: 'ranking', label: 'Рейтинг' },
    ...(calendarVisible ? [{ id: 'archive', label: 'Архив' }] : []),
    { id: 'judges', label: 'Судьи' },
    { id: 'builder', label: 'Конструктор' },
    { id: 'calendar', label: 'Календарь' },
  ]

  const handleSectionTab = (tab: string) => {
    if (tab === 'calendar') return
    if (tab === 'builder') {
      navigate('/protocol-builder/')
      return
    }
    navigate(`/competitions/${tab}/2026/`)
  }

  const prefetchSectionTab = (tab: string) => {
    if (tab === 'ranking') void import('../TopDogs')
    else if (tab === 'archive') void import('../Events')
    else if (tab === 'judges') void import('../Judges')
  }

  return (
    <>
      <MobileSubNavTabs
        tabs={sectionTabs}
        activeTab="calendar"
        onChange={handleSectionTab}
        onHoverTab={prefetchSectionTab}
        ariaLabel="Разделы соревнований"
      />
      <h1 className="sr-only">Календарь спортивных состязаний — курсинг, рейсинг, БЗМП</h1>
      <SEO
        title="Календарь соревнований по курсингу — все годы и даты стартов | Курсинг Статс"
        description="Календарь спортивных состязаний борзых: курсинг, бега за механической приманкой (БЗМП) и рейсинг по годам 2015–2027. Даты, города, клубы и судьи на платформе Курсинг Статс."
        canonicalUrl={`https://coursing-stats.ru/calendar/${effectiveYear}/`}
        keywords="календарь соревнований по курсингу, расписание стартов борзых, БЗМП календарь, рейсинг расписание, состязания РКФ даты"
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            breadcrumbListSchema([
              { name: 'Главная', url: '/' },
              { name: 'Календарь', url: '/calendar/' },
            ]),
          ],
        }}
      />

      <div className="space-y-4">
        <CalendarToolbar
          year={effectiveYear}
          years={years.length > 0 ? years : [effectiveYear]}
          onYearChange={(y) => navigate(`/calendar/${y}/`)}
          disciplines={disciplines}
          onToggleDiscipline={handleToggleDiscipline}
          onlyFavorites={onlyFavorites}
          onToggleFavorites={() => setOnlyFavorites((v) => !v)}
          favoritesCount={favorites.size}
          onlyWithResults={onlyWithResults}
          onToggleResults={() => setOnlyWithResults((v) => !v)}
          approvalFilter={approvalFilter}
          onApprovalFilterChange={setApprovalFilter}
          locations={locations}
          locationFilter={locationFilter}
          onLocationFilterChange={setLocationFilter}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        {isLoading ? (
          <LoadingCard count={4} />
        ) : eventsError ? (
          <ErrorState
            title="Не удалось загрузить календарь"
            message="Проверьте подключение к сети и попробуйте повторить запрос."
            onRetry={() => {
              void refetchEvents()
            }}
          />
        ) : monthView != null && months[monthView] ? (
          <CalendarMonthPanel
            month={months[monthView]}
            events={eventsInMonth(filteredEvents, months[monthView].year, monthView)}
            favorites={favorites}
            onToggleFavorite={toggle}
            onBack={closeMonth}
          />
        ) : filteredEvents.length === 0 ? (
          <EmptyState
            title="Событий не найдено"
            description="По выбранным фильтрам в этом году нет спортивных состязаний."
          />
        ) : (
          <CalendarYearGrid
            months={months}
            events={filteredEvents}
            transitionMonth={transitionMonth}
            onOpenMonth={openMonth}
            onDayClick={handleDayClick}
            onDayHover={handleDayHover}
            onDayLeave={handleDayLeave}
          />
        )}
      </div>

      {dayPopup && dayEvents.length > 0 && (
        <CalendarDayModal
          iso={dayPopup.iso}
          x={dayPopup.x}
          y={dayPopup.y}
          events={dayEvents}
          favorites={favorites}
          onToggleFavorite={toggle}
          onClose={() => setDayPopup(null)}
          onHoverEnter={handlePopoverHoverEnter}
          onHoverLeave={handlePopoverHoverLeave}
        />
      )}
    </>
  )
}
