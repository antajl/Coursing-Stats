export interface CalendarEvent {
  id: number
  year?: number
  date_start: string
  date_end?: string | null
  rank_label?: string | null
  event_type?: string
  competition_kind?: string | null
  competition_type?: string | null
  title?: string | null
  full_title?: string | null
  host_club?: string | null
  location?: string | null
  results_url?: string | null
  has_results?: boolean
  judges?: string | string[] | null
  participants_count?: number
  result_count?: number
  results_file?: string | null
  results_pdf_url?: string | null
  catalog_url?: string | null
  rules_url?: string | null
  rules_file?: string | null
  notes?: string | null
  region?: string | null
  confirmed?: number
  approval_status?: 'APPROVED' | 'PENDING' | 'DELAYED' | 'REJECTED' | 'CANCELLED' | null
  commission_status?: string | null
  regulation_status?: string | null
  commission_decision?: string | null
}

export function getEventDiscipline(event: { event_type?: string | null; competition_kind?: string | null }): string {
  if (event.event_type === 'other') return 'other';
  const kind = String(event.competition_kind ?? '').trim().toLowerCase();
  if (kind === 'клубный чемпионат' || kind === 'дружественные забеги') {
    return 'other';
  }
  return event.event_type || 'other';
}

export function isEventRacing(event: {
  event_type?: string | null
  competition_kind?: string | null
  competition_type?: string | null
  rank_label?: string | null
  title?: string | null
  full_title?: string | null
}): boolean {
  if (event.event_type === 'racing') return true
  const text = [
    event.competition_type || '',
    event.rank_label || '',
    event.title || '',
    event.full_title || '',
  ]
    .join(' ')
    .toLowerCase()
  return text.includes('рейсинг') || text.includes('бега') || text.includes('бегам')
}

export function isEventCoursing(event: {
  event_type?: string | null
  competition_kind?: string | null
  competition_type?: string | null
  rank_label?: string | null
  title?: string | null
  full_title?: string | null
}): boolean {
  if (event.event_type === 'coursing') return true
  const text = [
    event.competition_type || '',
    event.rank_label || '',
    event.title || '',
    event.full_title || '',
  ]
    .join(' ')
    .toLowerCase()
  return text.includes('курсинг')
}

export function isEventBzmp(event: {
  event_type?: string | null
  competition_kind?: string | null
  competition_type?: string | null
  rank_label?: string | null
  title?: string | null
  full_title?: string | null
}): boolean {
  if (event.event_type === 'bzmp') return true
  const text = [
    event.competition_type || '',
    event.rank_label || '',
    event.title || '',
    event.full_title || '',
  ]
    .join(' ')
    .toLowerCase()
  return text.includes('бзмп')
}

export function eventMatchesDiscipline(
  event: CalendarEvent,
  filterDiscipline: string,
): boolean {
  if (!filterDiscipline) return true
  const baseDiscipline = getEventDiscipline(event)
  if (filterDiscipline === 'other') {
    return baseDiscipline === 'other'
  }
  if (baseDiscipline === filterDiscipline) {
    return true
  }
  if (baseDiscipline === 'other') {
    if (filterDiscipline === 'racing') return isEventRacing(event)
    if (filterDiscipline === 'coursing') return isEventCoursing(event)
    if (filterDiscipline === 'bzmp') return isEventBzmp(event)
  }
  return false
}


export const DISCIPLINE_BORDER: Record<string, string> = {
  coursing: 'border-l-forest-300',
  bzmp: 'border-l-blue-500',
  racing: 'border-l-rose-300',
  other: 'border-l-amber-300',
  default: 'border-l-old-money-300',
}

export const DISCIPLINE_BADGE: Record<string, { bg: string; text: string; label: string }> = {
  coursing: {
    bg: 'bg-forest-100',
    text: 'text-forest-700',
    label: 'Курсинг',
  },
  bzmp: {
    bg: 'bg-blue-100',
    text: 'text-blue-700',
    label: 'БЗМП',
  },
  racing: {
    bg: 'bg-rose-100',
    text: 'text-rose-700',
    label: 'Рейсинг',
  },
  other: {
    bg: 'bg-amber-100',
    text: 'text-amber-700',
    label: 'Другие',
  },
}

export const LEGEND_DOT_COLOR: Record<string, string> = {
  coursing: 'bg-forest-300',
  bzmp: 'bg-blue-500',
  racing: 'bg-rose-300',
  other: 'bg-amber-300',
  championship: 'bg-camel-500',
}

/** Короткие названия месяцев без точки — единый формат для hero и календаря. */
const MONTH_SHORT_RU = [
  'янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек',
] as const

/** Фильтр месяца в календарях: '' = все месяцы. */
export const MONTH_FILTER_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'Все месяцы' },
  { value: '1', label: 'Январь' },
  { value: '2', label: 'Февраль' },
  { value: '3', label: 'Март' },
  { value: '4', label: 'Апрель' },
  { value: '5', label: 'Май' },
  { value: '6', label: 'Июнь' },
  { value: '7', label: 'Июль' },
  { value: '8', label: 'Август' },
  { value: '9', label: 'Сентябрь' },
  { value: '10', label: 'Октябрь' },
  { value: '11', label: 'Ноябрь' },
  { value: '12', label: 'Декабрь' },
]

export function parseDate(dateStr: string | null | undefined): Date | null {
  if (!dateStr) return null
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim())
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]))
    return Number.isNaN(d.getTime()) ? null : d
  }
  const d = new Date(dateStr)
  return Number.isNaN(d.getTime()) ? null : d
}

export function formatMonthShortRu(monthIndex: number): string {
  return MONTH_SHORT_RU[monthIndex] ?? ''
}

export function formatDateRange(dateStart: string, dateEnd?: string | null): string {
  if (!dateStart) return ''
  const [year, month, day] = dateStart.split('-')
  if (!dateEnd) return `${day}.${month}.${year}`

  const endParts = dateEnd.split('-')
  if (endParts.length !== 3) return `${day}.${month}.${year}`
  const [, , endDay] = endParts
  return `${day}-${endDay}.${month}.${year}`
}

export function formatRowDateParts(
  dateStart: string,
  dateEnd?: string | null
): {
  dayLine: string
  metaLine: string
  /** @deprecated use dayLine */
  day: number
  dayEnd?: number
  month: string
  weekday: string
} | null {
  const d = parseDate(dateStart)
  if (!d) return null

  const month = formatMonthShortRu(d.getMonth())
  const weekday = d.toLocaleDateString('ru-RU', { weekday: 'short' })
  const end = dateEnd ? parseDate(dateEnd) : null
  const dayEnd =
    end && end.getTime() !== d.getTime() && end.getMonth() === d.getMonth()
      ? end.getDate()
      : undefined
  const weekdayEnd =
    dayEnd && end
      ? end.toLocaleDateString('ru-RU', { weekday: 'short' })
      : undefined

  const dayLine = dayEnd ? `${d.getDate()}–${dayEnd}` : String(d.getDate())
  // Месяц уже в заголовке группы — в строке только дни недели
  const metaLine =
    weekdayEnd && weekday !== weekdayEnd ? `${weekday}–${weekdayEnd}` : weekday

  return {
    dayLine,
    metaLine,
    day: d.getDate(),
    dayEnd,
    month,
    weekday,
  }
}

export function normalizeRankLabel(rankLabel?: string | null): string {
  if (!rankLabel || typeof rankLabel !== 'string') return ''
  return rankLabel
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .trim()
}

/** Сокращения дисциплин для заголовка календаря */
export function normalizeDisciplineLabel(label: string): string {
  if (!label || typeof label !== 'string') return ''
  const trimmed = label.trim()
  if (/бега\s+за\s+механической\s+приманкой/i.test(trimmed)) return 'БЗМП'
  if (trimmed.toUpperCase() === 'БЗМП') return 'БЗМП'
  return trimmed
}

export function parseRankLabelStructure(rankLabel: string): {
  kind: string
  disciplines: string[]
} {
  const label = normalizeRankLabel(rankLabel)
  if (!label) return { kind: '', disciplines: [] }

  let lines = label
    .split('\n')
    .map((line) => line.replace(/\[отмен[её]н\]/gi, '').trim())
    .filter(Boolean)

  const disciplineFromLine = (line: string) =>
    line.match(/^\(([^)]+)\)$/)?.[1]?.trim() || null

  const multilineDisciplines = lines
    .map(disciplineFromLine)
    .filter((d): d is string => Boolean(d))

  if (multilineDisciplines.length > 0) {
    const kind = lines.find((line) => !disciplineFromLine(line)) || lines[0] || ''
    return {
      kind: kind.split('(')[0]?.trim() || kind,
      disciplines: multilineDisciplines,
    }
  }

  // Rejoin lines that end with dangling conjunctions like '&' or '+'
  for (let i = 0; i < lines.length - 1; i++) {
    if (/[&+]\s*$/.test(lines[i])) {
      lines[i] = `${lines[i]} ${lines[i + 1]}`.trim();
      lines.splice(i + 1, 1);
      i--;
    }
  }

  // Clean any remaining trailing conjunction if single line remained
  lines = lines.map((l) => l.replace(/\s*[&+]\s*$/, '').trim()).filter(Boolean);

  const lastLine = lines[lines.length - 1];
  const trailingDisciplineMatch = lastLine ? lastLine.match(/^(.*?)\s*\(([^)]+)\)$/) : null;
  if (trailingDisciplineMatch && multilineDisciplines.length === 0) {
    const base = trailingDisciplineMatch[1].trim();
    const disc = trailingDisciplineMatch[2].trim();
    const allKindLines = [...lines.slice(0, -1), base].filter(Boolean).join(' ');
    return {
      kind: allKindLines,
      disciplines: [disc],
    };
  }

  const first = lines[0] || label
  const collapsed = first.match(/^([^(]+)\(([^)]+)\)/)
  if (collapsed) {
    return {
      kind: collapsed[1].trim(),
      disciplines: [collapsed[2].trim()],
    }
  }

  return { kind: first, disciplines: [] }
}

function headlineFromStructure(
  structure: { kind: string; disciplines: string[] },
  event: CalendarEvent
): string | null {
  const { kind, disciplines } = structure
  const normalized = disciplines.map(normalizeDisciplineLabel).filter(Boolean)

  if (kind && normalized.length > 0) {
    return `${kind} · ${normalized.join(' · ')}`
  }
  if (kind) return kind

  const competitionKind = event.competition_kind?.trim()
  const competitionType = event.competition_type?.trim()
  if (competitionKind && competitionType) {
    return `${competitionKind} · ${normalizeDisciplineLabel(competitionType)}`
  }
  if (competitionKind) return competitionKind
  if (competitionType) return normalizeDisciplineLabel(competitionType)

  return null
}

export function getEventHeadline(event: CalendarEvent): string {
  const label = normalizeRankLabel(event.rank_label)
  if (label) {
    const headline = headlineFromStructure(parseRankLabelStructure(label), event)
    if (headline) return headline
  }

  const full = event.full_title?.trim()
  if (full) return full

  return event.title || 'Соревнование'
}

export function getEventSubtitle(_event: CalendarEvent): string | null {
  return null
}

export function isEventCancelled(event: CalendarEvent): boolean {
  return /\[отмен[её]н\]/i.test(normalizeRankLabel(event.rank_label))
}

/** Статус «задержано» из commission_status/notes (колонки «Сводка»/«Примечания» РКФ). */
export function isEventDelayed(event: CalendarEvent): boolean {
  const text = `${event.commission_status ?? ''} ${event.notes ?? ''}`.toLowerCase()
  return text.includes('задержан')
}

export function isImportantCompetition(competitionKind?: string | null): boolean {
  if (!competitionKind) return false
  const upper = competitionKind.toUpperCase()
  return upper.includes('ЧЕМПИОНАТ РОССИИ') || upper.includes('КУБОК РОССИИ')
}

export function parseJudgeNames(judges?: string | string[] | null): string[] {
  if (!judges) return []
  if (Array.isArray(judges)) {
    return judges.flatMap((j) => (typeof j === 'string' ? parseJudgeNames(j) : [])).filter(Boolean)
  }
  if (typeof judges !== 'string') return []

  let cleaned = judges.replace(/<br\s*\/?>/gi, ', ').trim()

  cleaned = cleaned
    .replace(/Главный\s+судья\s*[:\s-]+\s*/gi, '')
    .replace(/судья\s*[:\s-]+\s*/gi, '')
    .trim()

  const names = cleaned
    .split(',')
    .map((part) => {
      const trimmed = part.trim()
      return trimmed.match(/[-–—]\s*(.+)$/i)?.[1]?.trim() || trimmed
    })
    .filter(Boolean)

  if (names.length === 1 && cleaned.includes(' и ')) {
    return cleaned
      .split(' и ')
      .map((n) => n.trim())
      .filter(Boolean)
  }

  return names
}

export function formatJudgesShort(judges?: string | string[] | null): string {
  return parseJudgeNames(judges).join(', ')
}

/**
 * Всегда оформляет судей с указанием ролей:
 * 1-й судья — «Главный судья: X»
 * 2-й и последующие — «судья: Y» (или «судьи: Y, Z»)
 */
export function formatCompetitionJudgesWithRoles(judgesRaw?: string | string[] | null): string {
  if (!judgesRaw) return ''
  const names = parseJudgeNames(judgesRaw)
  if (names.length === 0) return typeof judgesRaw === 'string' ? judgesRaw.trim() : ''
  if (names.length === 1) return `Главный судья: ${names[0]}`
  if (names.length === 2) return `Главный судья: ${names[0]}, судья: ${names[1]}`
  return `Главный судья: ${names[0]}, судьи: ${names.slice(1).join(', ')}`
}

/** @deprecated use getEventHeadline for calendar rows */
export function getEventTitle(event: CalendarEvent): string {
  if (event.title) return event.title
  const parts = [event.competition_kind, event.competition_type].filter(Boolean)
  return parts.join(' · ') || 'Соревнование'
}

export function getEventMeta(event: CalendarEvent): string {
  const parts: string[] = []
  if (event.location) parts.push(event.location)
  if (event.host_club) parts.push(event.host_club)
  return parts.join(' · ')
}

export function getEventYear(event: CalendarEvent): number | null {
  if (event.year) return event.year
  return parseDate(event.date_start)?.getFullYear() ?? null
}

function monthLabel(year: number, monthIndex: number): string {
  const label = new Date(year, monthIndex, 1).toLocaleDateString('ru-RU', {
    month: 'long',
    year: 'numeric',
  })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function compareEventsAsc(a: CalendarEvent, b: CalendarEvent): number {
  const aVal = parseDate(a.date_start)
  const bVal = parseDate(b.date_start)
  if (aVal == null && bVal == null) return (a.id ?? 0) - (b.id ?? 0)
  if (aVal == null) return 1
  if (bVal == null) return -1
  const diff = aVal.getTime() - bVal.getTime()
  if (diff !== 0) return diff
  return (a.id ?? 0) - (b.id ?? 0)
}

export function groupEventsByMonth(events: CalendarEvent[]): { key: string; label: string; events: CalendarEvent[] }[] {
  const map = new Map<string, { label: string; events: CalendarEvent[] }>()

  for (const event of events) {
    const d = parseDate(event.date_start)
    if (!d) continue
    const key = `${d.getFullYear()}-${String(d.getMonth()).padStart(2, '0')}`

    if (!map.has(key)) {
      map.set(key, { label: monthLabel(d.getFullYear(), d.getMonth()), events: [] })
    }
    map.get(key)!.events.push(event)
  }

  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => ({
      key,
      label: value.label,
      events: [...value.events].sort(compareEventsAsc),
    }))
}

export function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10)
}
