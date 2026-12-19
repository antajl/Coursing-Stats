import type { CalendarEvent } from '../Events/eventListUtils'
import { eventMatchesDiscipline, isEventDelayed, parseDate } from '../Events/eventListUtils'

export interface CalendarDay {
  date: Date
  /** Локальная дата YYYY-MM-DD (не toISOString — TZ-safe) */
  iso: string
  inMonth: boolean
  isToday: boolean
  isPast: boolean
}

export interface CalendarMonth {
  year: number
  monthIndex: number
  label: string
  weeks: CalendarDay[][]
}

const WEEKDAY_HEADERS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] as const
export { WEEKDAY_HEADERS }

export function toLocalIso(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function todayIso(): string {
  return toLocalIso(new Date())
}

/** Недели пн–вс, покрывающие месяц; дни соседних месяцев — inMonth=false. */
export function buildYearMonths(year: number, _events: CalendarEvent[] = []): CalendarMonth[] {
  const today = todayIso()
  const months: CalendarMonth[] = []

  for (let monthIndex = 0; monthIndex < 12; monthIndex++) {
    const first = new Date(year, monthIndex, 1)
    // getDay(): 0=вс..6=сб → сдвиг к пн=0
    const startOffset = (first.getDay() + 6) % 7
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7

    const days: CalendarDay[] = []
    for (let i = 0; i < totalCells; i++) {
      const date = new Date(year, monthIndex, 1 - startOffset + i)
      const iso = toLocalIso(date)
      days.push({
        date,
        iso,
        inMonth: date.getMonth() === monthIndex,
        isToday: iso === today,
        isPast: iso < today,
      })
    }

    const weeks: CalendarDay[][] = []
    for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7))

    const label = new Date(year, monthIndex, 1)
      .toLocaleDateString('ru-RU', { month: 'long' })
      .replace(/^./, (c) => c.toUpperCase())

    months.push({ year, monthIndex, label, weeks })
  }

  return months
}

function eventCoversDay(event: CalendarEvent, iso: string): boolean {
  const start = event.date_start
  if (!start || start > iso) return false
  const end = event.date_end || start
  return iso <= end
}

/** События, покрывающие день iso (многодневные — на каждом дне диапазона). */
export function eventsOnDay(events: CalendarEvent[], iso: string): CalendarEvent[] {
  return events.filter((e) => eventCoversDay(e, iso))
}

/** Событие считается будущим, если date_start >= сегодня (локальная дата). */
export function isFutureEvent(event: CalendarEvent, today: string): boolean {
  return Boolean(event.date_start && event.date_start >= today)
}

export type ApprovalBadgeTone = 'approved' | 'pending' | 'delayed' | 'rejected'

/**
 * Статус согласования как в rkf-tracker (approval_status из национального XLSX РКФ).
 * Fallback для старых данных: confirmed=1 у будущих событий → «Утверждено»,
 * «задержан» в notes/commission_status → «Задержано».
 */
export function getApprovalBadge(event: CalendarEvent): { label: string; tone: ApprovalBadgeTone } | null {
  const s = event.approval_status
  if (s === 'APPROVED') return { label: 'Утверждено', tone: 'approved' }
  if (s === 'PENDING') return { label: 'На согласовании', tone: 'pending' }
  if (s === 'DELAYED') return { label: 'Задержано', tone: 'delayed' }
  if (s === 'REJECTED' || s === 'CANCELLED') return { label: 'Отклонено', tone: 'rejected' }
  if (!s) {
    if (event.confirmed === 1 && isFutureEvent(event, todayIso())) {
      return { label: 'Утверждено', tone: 'approved' }
    }
    if (isEventDelayed(event)) return { label: 'Задержано', tone: 'delayed' }
  }
  return null
}

/** У события есть результаты (архивный импорт или внешняя ссылка). */
export function eventLocation(event: CalendarEvent): string {
  return (event.location ?? '').trim()
}

/** Текстовый поиск по событию: название, клуб, локация, ранг, судьи. */
export function eventMatchesQuery(event: CalendarEvent, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const judges = Array.isArray(event.judges) ? event.judges.join(' ') : (event.judges ?? '')
  const hay = [
    event.title,
    event.full_title,
    event.host_club,
    event.location,
    event.region,
    event.rank_label,
    event.competition_type,
    judges,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  return hay.includes(q)
}

/** Уникальные локации событий (полная строка «регион, город»), по алфавиту. */
export function calendarLocations(events: CalendarEvent[]): string[] {
  const set = new Set<string>()
  for (const e of events) {
    const loc = eventLocation(e)
    if (loc) set.add(loc)
  }
  return [...set].sort((a, b) => a.localeCompare(b, 'ru'))
}

/**
 * Локации в данных — вольные строки («Московская область, Раменское»,
 * «Москва, Раменское», «…Раменский р-н, д. Донино»). Кластеры склеивают
 * разные написания одного места: фильтр по любой строке кластера матчит
 * все его локации, а в дропдауне подсвечиваются все её пункты.
 * Названия в списке не объединяются — кластеры только для матчинга.
 */
const LOCATION_KEY_ALIASES: Record<string, string> = {
  // Раменское (в т.ч. «Москва, Раменское») и д. Донино — Раменский район МО
  'донино': 'раменское',
  'раменский ипподром': 'раменское',
  // Высокая Гора (пгт) и Высокогорский район — одна площадка в Татарстане
  'высокогорский': 'высокая гора',
}

const PLACE_PREFIX_RE =
  /^(?:г\.|д\.|с\.|п\.|пгт\.|к\.|пос\.|им\.|ст\.|х\.|с\.п\.|г\.о\.|р-н\.|б\/о|бо|база отдыха|муниципальный округ|городской округ|сельское поселение|сельсовет|волость)\s+/i
const PLACE_SUFFIX_RE =
  /\s+(?:г\.о\.?|р-н\.?|район|округ|с\.п\.?|городской округ|муниципальный округ|сельское поселение|сельсовет|волость)$/i

/** «Место» локации без региона и типов населённых пунктов — ключ сравнения. */
export function locationPlaceKey(loc: string): string {
  const parts = loc.split(',').map((s) => s.trim()).filter(Boolean)
  let place = (parts[parts.length - 1] || loc).replace(/[«»"']/g, '').trim()
  let prev = ''
  while (prev !== place) {
    prev = place
    place = place.replace(PLACE_PREFIX_RE, '').trim()
  }
  place = place.replace(PLACE_SUFFIX_RE, '').trim()
  return place.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ')
}

/** Кластерный ключ локации: нормализованное место + алиасы эквивалентных мест. */
export function locationClusterKey(loc: string): string {
  const key = locationPlaceKey(loc)
  return LOCATION_KEY_ALIASES[key] ?? key
}

/** Локация события подходит под фильтр: точная строка или тот же кластер. */
export function locationMatchesFilter(eventLoc: string, filter: string): boolean {
  if (!filter) return true
  if (eventLoc === filter) return true
  const a = locationClusterKey(eventLoc)
  return a !== '' && a === locationClusterKey(filter)
}

/** События, пересекающиеся с месяцем (многодневные попадают в каждый месяц диапазона). */
export function eventsInMonth(events: CalendarEvent[], year: number, monthIndex: number): CalendarEvent[] {
  const mm = String(monthIndex + 1).padStart(2, '0')
  const first = `${year}-${mm}-01`
  const lastDay = new Date(year, monthIndex + 1, 0).getDate()
  const last = `${year}-${mm}-${String(lastDay).padStart(2, '0')}`
  return events.filter((e) => {
    if (!e.date_start || e.date_start > last) return false
    return (e.date_end || e.date_start) >= first
  })
}

export function eventHasResults(event: CalendarEvent): boolean {
  return Boolean(event.has_results || event.results_file || (event.result_count ?? 0) > 0)
}

export const FAVORITES_KEY = 'cs-calendar-favorites'

export function loadFavorites(): Set<number> {
  try {
    const raw = globalThis.localStorage?.getItem(FAVORITES_KEY)
    if (!raw) return new Set()
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((n): n is number => typeof n === 'number'))
  } catch {
    return new Set()
  }
}

export function saveFavorites(ids: Set<number>): void {
  try {
    globalThis.localStorage?.setItem(FAVORITES_KEY, JSON.stringify([...ids]))
  } catch {
    // private mode / disabled storage — молча пропускаем
  }
}

export function toggleFavorite(ids: Set<number>, id: number): Set<number> {
  const next = new Set(ids)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  return next
}

/**
 * Фильтрация событий календаря.
 * disciplines — пустой Set = все дисциплины; иначе eventMatchesDiscipline.
 */
export function filterCalendarEvents(
  events: CalendarEvent[],
  disciplines: ReadonlySet<string>,
  onlyFuture: boolean,
  today: string,
): CalendarEvent[] {
  return events.filter((e) => {
    if (disciplines.size > 0 && ![...disciplines].some((d) => eventMatchesDiscipline(e, d))) {
      return false
    }
    if (onlyFuture && !isFutureEvent(e, today)) return false
    return true
  })
}

export { parseDate }
