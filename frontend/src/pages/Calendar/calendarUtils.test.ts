import { describe, expect, it, beforeEach, vi } from 'vitest'
import type { CalendarEvent } from '../Events/eventListUtils'
import {
  buildYearMonths,
  eventsInMonth,
  eventsOnDay,
  isFutureEvent,
  filterCalendarEvents,
  eventMatchesQuery,
  locationClusterKey,
  locationMatchesFilter,
  loadFavorites,
  saveFavorites,
  toggleFavorite,
  FAVORITES_KEY,
  type CalendarDay,
} from './calendarUtils'

function ev(partial: Partial<CalendarEvent> & { id: number }): CalendarEvent {
  return {
    date_start: '2026-04-10',
    ...partial,
  } as CalendarEvent
}

function allDays(months: { weeks: CalendarDay[][] }[]): CalendarDay[] {
  return months.flatMap((m) => m.weeks.flat())
}

describe('buildYearMonths', () => {
  it('строит 12 месяцев с неделями пн-вс', () => {
    const months = buildYearMonths(2026, [])
    expect(months).toHaveLength(12)
    for (const m of months) {
      expect(m.weeks.length).toBeGreaterThanOrEqual(4)
      for (const week of m.weeks) {
        expect(week).toHaveLength(7)
        // Неделя начинается с понедельника
        expect(week[0].date.getDay()).toBe(1)
      }
    }
  })

  it('первый день апреля 2026 — среда 1 апреля', () => {
    const months = buildYearMonths(2026, [])
    const april = months[3]
    const firstInMonth = allDays([april]).find((d) => d.inMonth)
    expect(firstInMonth?.iso).toBe('2026-04-01')
    expect(firstInMonth?.date.getDay()).toBe(3)
  })

  it('дни соседних месяцев помечены inMonth=false', () => {
    const months = buildYearMonths(2026, [])
    const april = months[3]
    const days = allDays([april])
    const before = days.filter((d) => d.iso < '2026-04-01')
    const after = days.filter((d) => d.iso > '2026-04-30')
    expect(before.length + after.length).toBeGreaterThan(0)
    expect(before.every((d) => !d.inMonth)).toBe(true)
    expect(after.every((d) => !d.inMonth)).toBe(true)
    expect(days.filter((d) => d.inMonth)).toHaveLength(30)
  })

  it('isToday выставлен только сегодняшнему дню', () => {
    const today = new Date()
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    const months = buildYearMonths(today.getFullYear(), [])
    const marked = allDays(months).filter((d) => d.isToday)
    expect(marked).toHaveLength(1)
    expect(marked[0].iso).toBe(iso)
  })
})

describe('eventsOnDay', () => {
  const events = [
    ev({ id: 1, date_start: '2026-04-03', date_end: '2026-04-05' }),
    ev({ id: 2, date_start: '2026-04-10', date_end: null }),
    ev({ id: 3, date_start: '2026-04-20', date_end: '2026-04-22' }),
  ]

  it('находит многодневное событие на каждом дне диапазона', () => {
    expect(eventsOnDay(events, '2026-04-03').map((e) => e.id)).toEqual([1])
    expect(eventsOnDay(events, '2026-04-04').map((e) => e.id)).toEqual([1])
    expect(eventsOnDay(events, '2026-04-05').map((e) => e.id)).toEqual([1])
  })

  it('не находит событие за пределами диапазона', () => {
    expect(eventsOnDay(events, '2026-04-02')).toEqual([])
    expect(eventsOnDay(events, '2026-04-06').map((e) => e.id)).not.toContain(1)
  })

  it('однодневное событие (date_end null) — только в свой день', () => {
    expect(eventsOnDay(events, '2026-04-10').map((e) => e.id)).toEqual([2])
    expect(eventsOnDay(events, '2026-04-11').map((e) => e.id)).not.toContain(2)
  })

  it('событие через границу месяца попадает в оба месяца', () => {
    const cross = [ev({ id: 9, date_start: '2026-04-30', date_end: '2026-05-02' })]
    expect(eventsOnDay(cross, '2026-04-30').map((e) => e.id)).toEqual([9])
    expect(eventsOnDay(cross, '2026-05-01').map((e) => e.id)).toEqual([9])
    expect(eventsOnDay(cross, '2026-05-02').map((e) => e.id)).toEqual([9])
    expect(eventsOnDay(cross, '2026-05-03')).toEqual([])
  })
})

describe('isFutureEvent', () => {
  it('событие сегодня — будущее', () => {
    expect(isFutureEvent(ev({ id: 1, date_start: '2026-12-19' }), '2026-12-19')).toBe(true)
  })
  it('прошедшее событие — не будущее', () => {
    expect(isFutureEvent(ev({ id: 1, date_start: '2026-12-18' }), '2026-12-19')).toBe(false)
  })
  it('будущее событие — будущее', () => {
    expect(isFutureEvent(ev({ id: 1, date_start: '2027-04-03' }), '2026-12-19')).toBe(true)
  })
})

describe('favorites storage', () => {
  beforeEach(() => {
    const store: Record<string, string> = {}
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => { store[k] = v },
      removeItem: (k: string) => { delete store[k] },
    })
  })

  it('round-trip save/load', () => {
    saveFavorites(new Set([1, 5, 9]))
    expect(loadFavorites()).toEqual(new Set([1, 5, 9]))
  })

  it('битый JSON → пустой Set', () => {
    localStorage.setItem(FAVORITES_KEY, '{oops')
    expect(loadFavorites()).toEqual(new Set())
  })

  it('toggleFavorite добавляет и удаляет', () => {
    let ids = new Set<number>()
    ids = toggleFavorite(ids, 7)
    expect(ids.has(7)).toBe(true)
    ids = toggleFavorite(ids, 7)
    expect(ids.has(7)).toBe(false)
  })

  it('localStorage бросает — не падает', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => { throw new Error('denied') },
      setItem: () => { throw new Error('denied') },
    })
    expect(loadFavorites()).toEqual(new Set())
    expect(() => saveFavorites(new Set([1]))).not.toThrow()
  })
})

describe('filterCalendarEvents', () => {
  const events = [
    ev({ id: 1, date_start: '2026-01-10', event_type: 'coursing' }),
    ev({ id: 2, date_start: '2026-06-10', event_type: 'racing' }),
    ev({ id: 3, date_start: '2027-04-03', event_type: 'coursing' }),
    ev({ id: 4, date_start: '2026-09-01', event_type: 'bzmp' }),
  ]

  it('пустой набор дисциплин = все события', () => {
    expect(filterCalendarEvents(events, new Set(), false, '2026-12-19')).toHaveLength(4)
  })

  it('фильтрует по дисциплине', () => {
    const res = filterCalendarEvents(events, new Set(['coursing']), false, '2026-12-19')
    expect(res.map((e) => e.id).sort()).toEqual([1, 3])
  })

  it('onlyFuture отсекает прошедшие', () => {
    const res = filterCalendarEvents(events, new Set(), true, '2026-12-19')
    expect(res.map((e) => e.id)).toEqual([3])
  })

  it('onlyFuture + дисциплина вместе', () => {
    const res = filterCalendarEvents(events, new Set(['coursing']), true, '2026-06-01')
    expect(res.map((e) => e.id)).toEqual([3])
  })
})

describe('location clusters', () => {
  it('склеивает варианты написания одного места', () => {
    expect(locationClusterKey('Пермский край, г. Пермь')).toBe(locationClusterKey('Пермский край, Пермь'))
    expect(locationClusterKey('Санкт-Петербург')).toBe(locationClusterKey('г. Санкт-Петербург'))
    expect(locationClusterKey('Ярославская область, г. Ярославль')).toBe(
      locationClusterKey('Ярославская область, Ярославль'),
    )
  })

  it('Раменское и Донино — один кластер (Раменский район МО)', () => {
    const cluster = locationClusterKey('Московская область, Раменское')
    for (const loc of [
      'Москва, Раменское',
      'Московская область, г. Раменское, Раменский ипподром',
      'Московская область, д. Донино',
      'Московская область, Раменский р-н, д. Донино',
    ]) {
      expect(locationClusterKey(loc)).toBe(cluster)
    }
  })

  it('locationMatchesFilter матчит кластер и не матчит чужие места', () => {
    const filter = 'Московская область, Раменское'
    expect(locationMatchesFilter('Москва, Раменское', filter)).toBe(true)
    expect(locationMatchesFilter('Московская область, Раменский р-н, д. Донино', filter)).toBe(true)
    expect(locationMatchesFilter('Московская область, д. Леоново', filter)).toBe(false)
    expect(locationMatchesFilter('Пермский край, Пермь', filter)).toBe(false)
    expect(locationMatchesFilter('', filter)).toBe(false)
    expect(locationMatchesFilter('Москва, Раменское', '')).toBe(true)
  })
})

describe('eventsInMonth', () => {
  const events = [
    ev({ id: 1, date_start: '2026-04-10' }),
    ev({ id: 2, date_start: '2026-04-30', date_end: '2026-05-02' }),
    ev({ id: 3, date_start: '2026-05-15' }),
    ev({ id: 4, date_start: '2026-03-31', date_end: '2026-04-01' }),
  ]

  it('события месяца + пересекающие границу', () => {
    expect(eventsInMonth(events, 2026, 3).map((e) => e.id).sort()).toEqual([1, 2, 4])
    expect(eventsInMonth(events, 2026, 4).map((e) => e.id).sort()).toEqual([2, 3])
  })
})

describe('eventMatchesQuery', () => {
  it('пустой запрос — всё совпадает', () => {
    expect(eventMatchesQuery(ev({ id: 1 }), '  ')).toBe(true)
  })

  it('ищет по названию, клубу, локации и судьям без учёта регистра', () => {
    const e = ev({
      id: 1,
      title: 'Чемпионат РКФ по курсингу',
      host_club: 'Кинологический центр «Элита»',
      location: 'Московская область, Раменское',
      judges: ['Иванов И.И.', 'Петрова А.С.'],
    })
    expect(eventMatchesQuery(e, 'элита')).toBe(true)
    expect(eventMatchesQuery(e, 'раменское')).toBe(true)
    expect(eventMatchesQuery(e, 'иванов')).toBe(true)
    expect(eventMatchesQuery(e, 'чрф')).toBe(false)
  })

  it('judges строкой тоже ищется', () => {
    const e = ev({ id: 1, judges: 'Сидоров С.С.' })
    expect(eventMatchesQuery(e, 'сидоров')).toBe(true)
  })
})
