import { useMemo, useState } from 'react'
import { ChevronDown, Star, Trophy } from 'lucide-react'
import { DISCIPLINE_OPTIONS } from '../Events/EventsToolbar'
import PageToolbar from '../../components/toolbar/PageToolbar'
import ToolbarSearch from '../../components/toolbar/ToolbarSearch'
import ToolbarTip from '../../components/toolbar/ToolbarTip'
import YearDropdown from '../../components/ui/YearDropdown'
import ModernDropdown from '../../components/ui/ModernDropdown'
import { toolbarPillTriggerClass } from '../../lib/toolbar'
import { locationClusterKey, type ApprovalBadgeTone } from './calendarUtils'

const APPROVAL_OPTIONS: { value: ApprovalBadgeTone; label: string }[] = [
  { value: 'approved', label: 'Утверждено' },
  { value: 'pending', label: 'На согласовании' },
  { value: 'delayed', label: 'Задержано' },
  { value: 'rejected', label: 'Отклонено' },
]

const DISCIPLINE_DOT: Record<string, string> = {
  coursing: 'bg-[#7a9f7d]',
  bzmp: 'bg-[#3498db]',
  racing: 'bg-[#fb7185]',
  other: 'bg-[#fbbf24]',
}

const PILL_BASE =
  'inline-flex items-center gap-1.5 h-11 md:h-8 px-3.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap select-none'
const PILL_IDLE = 'cs-glass-pill'
const PILL_ACTIVE = 'cs-glass-pill-active !text-camel-950'

interface CalendarToolbarProps {
  year: number
  years: number[]
  onYearChange: (year: number) => void
  disciplines: ReadonlySet<string>
  onToggleDiscipline: (d: string) => void
  onlyFavorites: boolean
  onToggleFavorites: () => void
  favoritesCount: number
  onlyWithResults: boolean
  onToggleResults: () => void
  approvalFilter: ApprovalBadgeTone | ''
  onApprovalFilterChange: (v: ApprovalBadgeTone | '') => void
  locations: string[]
  locationFilter: string
  onLocationFilterChange: (v: string) => void
  searchQuery: string
  onSearchChange: (v: string) => void
}

export default function CalendarToolbar({
  year,
  years,
  onYearChange,
  disciplines,
  onToggleDiscipline,
  onlyFavorites,
  onToggleFavorites,
  favoritesCount,
  onlyWithResults,
  onToggleResults,
  approvalFilter,
  onApprovalFilterChange,
  locations,
  locationFilter,
  onLocationFilterChange,
  searchQuery,
  onSearchChange,
}: CalendarToolbarProps) {
  const sortedYears = [...years].sort((a, b) => a - b)
  const [statusOpen, setStatusOpen] = useState(false)
  const [locationOpen, setLocationOpen] = useState(false)
  const activeStatusLabel = APPROVAL_OPTIONS.find((o) => o.value === approvalFilter)?.label
  const locationFilterCluster = locationFilter ? locationClusterKey(locationFilter) : ''
  const locationGroups = useMemo(() => {
    const groups = new Map<string, string[]>()
    for (const loc of locations) {
      const region = loc.split(',')[0].trim() || loc
      const list = groups.get(region)
      if (list) list.push(loc)
      else groups.set(region, [loc])
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b, 'ru'))
  }, [locations])

  const filters = (
    <div className="w-full min-w-0">
      <div className="flex flex-wrap items-center gap-1.5 md:gap-2 w-full min-w-0">
        <ToolbarSearch
          value={searchQuery}
          onChange={onSearchChange}
          placeholder="Событие, клуб, город…"
          width="220px"
        />

        <div className="shrink-0">
          <YearDropdown
            years={sortedYears}
            selectedYear={String(year)}
            onSelectYear={(y) => y && onYearChange(Number(y))}
            showAllYears={false}
            subtitle="Выберите год:"
            width="240px"
            maxYear={2100}
          />
        </div>

        <div className="hidden md:block h-5 w-px bg-old-money-300 shrink-0" aria-hidden="true" />

        <div className="flex flex-wrap items-center gap-1.5 overflow-visible py-1 -my-1">
          {DISCIPLINE_OPTIONS.map((d) => {
            const active = disciplines.has(d.value)
            return (
              <ToolbarTip key={d.value} label={d.tip}>
                <button
                  type="button"
                  onClick={() => onToggleDiscipline(d.value)}
                  aria-pressed={disciplines.has(d.value)}
                  className={`${PILL_BASE} ${active ? PILL_ACTIVE : PILL_IDLE}`}
                >
                  <span className={`h-2 w-2 rounded-full shrink-0 ${DISCIPLINE_DOT[d.value]}`} />
                  <span>{d.label}</span>
                </button>
              </ToolbarTip>
            )
          })}
        </div>

        <div className="hidden md:block h-5 w-px bg-old-money-300 shrink-0" aria-hidden="true" />

        <ModernDropdown
          trigger={
            <button
              type="button"
              aria-label="Фильтр по локации"
              className={`shrink-0 ${toolbarPillTriggerClass(Boolean(locationFilter))}`}
            >
              <span className="max-w-[160px] truncate">{locationFilter || 'Локация'}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
            </button>
          }
          isOpen={locationOpen}
          onOpenChange={setLocationOpen}
          width="240px"
        >
          {locationOpen ? (
            <div className="p-1 max-h-60 overflow-y-auto" role="menu">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onLocationFilterChange('')
                  setLocationOpen(false)
                }}
                className={`w-full text-left px-3 py-2 text-sm rounded-md transition-colors ${
                  !locationFilter
                    ? 'bg-camel-100 text-camel-950 font-semibold'
                    : 'text-charcoal-700 hover:bg-camel-100'
                }`}
              >
                Все локации
              </button>
              {locationGroups.map(([region, locs]) => (
                <div key={region}>
                  <div className="px-3 pb-0.5 pt-2 text-[10px] font-semibold uppercase tracking-wide text-charcoal-400">
                    {region}
                  </div>
                  {locs.map((loc) => {
                    const place = loc.startsWith(`${region},`) ? loc.slice(region.length + 1).trim() : loc
                    return (
                      <button
                        key={loc}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          onLocationFilterChange(loc)
                          setLocationOpen(false)
                        }}
                        className={`w-full text-left px-3 py-2 text-sm rounded-md transition-colors ${
                          locationFilter === loc ||
                          (locationFilterCluster !== '' && locationClusterKey(loc) === locationFilterCluster)
                            ? 'bg-camel-100 text-camel-950 font-semibold'
                            : 'text-charcoal-700 hover:bg-camel-100'
                        }`}
                      >
                        {place}
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
          ) : null}
        </ModernDropdown>

        <ModernDropdown
          trigger={
            <button
              type="button"
              aria-label="Фильтр по статусу согласования"
              className={`shrink-0 ${toolbarPillTriggerClass(Boolean(approvalFilter))}`}
            >
              <span>{approvalFilter ? activeStatusLabel : 'Статус'}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
            </button>
          }
          isOpen={statusOpen}
          onOpenChange={setStatusOpen}
          width="190px"
        >
          {statusOpen ? (
            <div className="p-1 max-h-60 overflow-y-auto" role="menu">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onApprovalFilterChange('')
                  setStatusOpen(false)
                }}
                className={`w-full text-left px-3 py-2 text-sm rounded-md transition-colors ${
                  !approvalFilter
                    ? 'bg-camel-100 text-camel-950 font-semibold'
                    : 'text-charcoal-700 hover:bg-camel-100'
                }`}
              >
                Все статусы
              </button>
              {APPROVAL_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onApprovalFilterChange(o.value)
                    setStatusOpen(false)
                  }}
                  className={`w-full text-left px-3 py-2 text-sm rounded-md transition-colors ${
                    approvalFilter === o.value
                      ? 'bg-camel-100 text-camel-950 font-semibold'
                      : 'text-charcoal-700 hover:bg-camel-100'
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          ) : null}
        </ModernDropdown>

        <div className="flex flex-wrap items-center gap-1.5 md:ml-auto">
          <ToolbarTip label="Только события с опубликованными результатами">
            <button
              type="button"
              onClick={onToggleResults}
              aria-pressed={onlyWithResults}
              className={`${PILL_BASE} ${onlyWithResults ? PILL_ACTIVE : PILL_IDLE}`}
            >
              <Trophy className="h-3.5 w-3.5" aria-hidden />
              <span>С результатами</span>
            </button>
          </ToolbarTip>

          <button
            type="button"
            onClick={onToggleFavorites}
            aria-pressed={onlyFavorites}
            className={`${PILL_BASE} ${onlyFavorites ? PILL_ACTIVE : PILL_IDLE}`}
          >
            <Star className={`h-3.5 w-3.5 ${onlyFavorites ? 'fill-camel-500 text-camel-600' : ''}`} aria-hidden />
            <span>Избранное{favoritesCount > 0 ? ` (${favoritesCount})` : ''}</span>
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <PageToolbar
      bare
      topRowClassName="flex-nowrap"
      filters={filters}
    />
  )
}
