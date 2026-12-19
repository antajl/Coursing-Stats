import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { SEO } from '../../components/SEO'
import { JsonLd, breadcrumbListSchema } from '../../components/JsonLd'
import EmptyState from '../../components/EmptyState'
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
  eventsOnDay,
  filterCalendarEvents,
  getApprovalBadge,
  todayIso,
  type ApprovalBadgeTone,
} from './calendarUtils'
import { useCalendarFavorites } from './useCalendarFavorites'
import CalendarToolbar from './CalendarToolbar'
import CalendarYearGrid from './CalendarYearGrid'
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
  const [selectedDay, setSelectedDay] = useState<{ iso: string; x: number; y: number } | null>(null)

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

  useEffect(() => {
    if (requestedYear != null && years.length > 0 && effectiveYear !== requestedYear) {
      navigate(`/calendar/${effectiveYear}/`, { replace: true })
    }
  }, [requestedYear, years.length, effectiveYear, navigate])

  const { data: eventsData, isLoading } = useEvents(String(effectiveYear))
  const allEvents: CalendarEvent[] =
    eventsData?.success && Array.isArray(eventsData.data)
      ? (eventsData.data as unknown as CalendarEvent[])
      : []

  const { favorites, toggle } = useCalendarFavorites()
  const today = todayIso()

  const filteredEvents = useMemo(() => {
    let events = filterCalendarEvents(allEvents, disciplines, false, today)
    if (onlyFavorites) events = events.filter((e) => favorites.has(e.id))
    if (onlyWithResults) events = events.filter(eventHasResults)
    if (approvalFilter) {
      events = events.filter((e) => getApprovalBadge(e)?.tone === approvalFilter)
    }
    if (locationFilter) {
      events = events.filter((e) => eventLocation(e) === locationFilter)
    }
    if (searchQuery.trim()) {
      events = events.filter((e) => eventMatchesQuery(e, searchQuery))
    }
    return events
  }, [allEvents, disciplines, onlyFavorites, onlyWithResults, approvalFilter, locationFilter, searchQuery, favorites, today])

  const locations = useMemo(() => calendarLocations(allEvents), [allEvents])

  const months = useMemo(() => buildYearMonths(effectiveYear, filteredEvents), [effectiveYear, filteredEvents])

  const dayEvents = useMemo(
    () => (selectedDay ? eventsOnDay(filteredEvents, selectedDay.iso) : []),
    [selectedDay, filteredEvents],
  )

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
        ) : filteredEvents.length === 0 ? (
          <EmptyState
            title="Событий не найдено"
            description="По выбранным фильтрам в этом году нет спортивных состязаний."
          />
        ) : (
          <CalendarYearGrid
            months={months}
            events={filteredEvents}
            onDayClick={(iso, x, y) => setSelectedDay({ iso, x, y })}
          />
        )}
      </div>

      {selectedDay && dayEvents.length > 0 && (
        <CalendarDayModal
          iso={selectedDay.iso}
          x={selectedDay.x}
          y={selectedDay.y}
          events={dayEvents}
          favorites={favorites}
          onToggleFavorite={toggle}
          onClose={() => setSelectedDay(null)}
        />
      )}
    </>
  )
}
