# Sport Calendar `/calendar` Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Страница `/calendar` — годовая сетка спортивных стартов (курсинг/рейсинг/БЗМП/прочие) 2015–2027 из `data/v1/calendar/{year}.json`, с фильтрами, модалкой будущего события и избранным в localStorage.

**Architecture:** Новая папка `frontend/src/pages/Calendar/`. Переиспользуем `useEvents(year)` (уже грузит `calendar/{year}.json`), `useYears()` (`indexes/years.json` → 2027..2015), helpers из `pages/Events/eventListUtils.ts` (`CalendarEvent`, `getEventHeadline`, `getEventDiscipline`, `eventMatchesDiscipline`, `parseDate`, `formatDateRange`, `isEventCancelled`, `formatCompetitionJudgesWithRoles`, `DISCIPLINE_BADGE`, `LEGEND_DOT_COLOR`).

**Tech Stack:** React + react-router-dom, TanStack Query (useApi), Tailwind (токены old-money/forest/blue/rose/amber/camel), Vitest, lucide-react icons.

**Spec:** `docs/superpowers/specs/2026-12-19-sport-calendar-design.md`

## Global Constraints

- Только статические данные: `fetchJson`/`useEvents`/`useYears`, никаких новых API.
- Роут — точный `/calendar` (и `/calendar/`). Существующие редиректы `/calendar/2027` НЕ трогать.
- ZERO эмодзи. Файлы < 300 строк (декомпозиция).
- Коммиты: Conventional Commits на английском, без `Co-Authored-By`, без push.
- Проверки: `yarn test:fast` после каждой задачи; `cd frontend; yarn build` в конце; `yarn check-page /calendar` для UI.
- Тап-таргеты ≥ 44px на mobile, Old Money палитра (`docs/invariants/ui-design.md`).

## Review Focus

- Событие без `date_start` или с битой датой → не должно падать сетка (пропускаем, покрыто `parseDate` → null).
- Многодневное событие через границу месяца/года (`date_end` в другом месяце) → маркер только внутри каждого месяца, день-событие считается по диапазону.
- `event_type` отсутствует/неизвестен → `getEventDiscipline` отдаёт 'other', не ломает фильтры.
- localStorage недоступен (private mode) → избранное молча пустое, без исключений.
- Сегодняшний год = граница «прошедшее/будущее»: событие сегодня — считать будущим до конца дня (сравнение по локальной дате, не по времени).

---

### Task 1: `calendarUtils.ts` — чистая логика сетки и фильтров

**Files:**
- Create: `frontend/src/pages/Calendar/calendarUtils.ts`
- Test: `frontend/src/pages/Calendar/calendarUtils.test.ts`

**Interfaces:**
- Consumes: `CalendarEvent`, `parseDate`, `eventMatchesDiscipline`, `getEventDiscipline`, `compareEventsAsc` из `../Events/eventListUtils`.
- Produces (используется Tasks 2–4):
  - `type CalendarDay = { date: Date; iso: string; inMonth: boolean; isToday: boolean }`
  - `buildYearMonths(year: number, events: CalendarEvent[]): CalendarMonth[]` где `CalendarMonth = { monthIndex: number; label: string; weeks: CalendarDay[][] }`
  - `eventsOnDay(events: CalendarEvent[], iso: string): CalendarEvent[]` — события, у которых `date_start <= iso <= date_end` (date_end null → только date_start)
  - `isFutureEvent(event: CalendarEvent, todayIso: string): boolean` — `date_start >= todayIso`
  - `FAVORITES_KEY = 'cs-calendar-favorites'`, `loadFavorites(): Set<number>`, `saveFavorites(ids: Set<number>): void`, `toggleFavorite(ids: Set<number>, id: number): Set<number>` — localStorage в try/catch, невалидный JSON → пустой Set
  - `filterCalendarEvents(events, disciplines: Set<string>, onlyFuture: boolean, todayIso: string): CalendarEvent[]`

- [ ] **Step 1: Написать failing tests** в `calendarUtils.test.ts`:
  - `buildYearMonths(2026, [])` → 12 месяцев, каждая неделя 7 дней, первый день месяца совпадает с реальным календарём (напр. 2026-04-01 = среда), `inMonth=false` для дней соседних месяцев.
  - `eventsOnDay`: событие 03–05.04 находится в днях 03,04,05 и НЕ в 02 и 06.2026; однодневное (date_end null) — только в свой день.
  - `isFutureEvent`: date_start == today → true; date_start < today → false.
  - `loadFavorites`/`saveFavorites`/`toggleFavorite`: round-trip через подменённый localStorage (vi.stubGlobal), битый JSON → пустой Set, toggle добавляет/удаляет.
  - `filterCalendarEvents`: фильтр дисциплин через `eventMatchesDiscipline`, `onlyFuture` отсекает `date_start < todayIso`.

- [ ] **Step 2: Run tests — FAIL** (`function not defined`).

- [ ] **Step 3: Реализовать `calendarUtils.ts`.** Сетка: недели пн–вс (`weekStartsOn=1`), `weeks` — массив недель, каждый день `CalendarDay`. `iso` — `YYYY-MM-DD` локальной даты (не toISOString — TZ!). `label` месяца — `toLocaleDateString('ru-RU', {month:'long'})` с заглавной буквы. localStorage-функции обёрнуты в try/catch.

- [ ] **Step 4: Run tests — PASS.**

- [ ] **Step 5: Commit** `feat(calendar): add year grid and favorites utils`

---

### Task 2: `useCalendarFavorites` + `CalendarEventModal`

**Files:**
- Create: `frontend/src/pages/Calendar/useCalendarFavorites.ts`
- Create: `frontend/src/pages/Calendar/CalendarEventModal.tsx`

**Interfaces:**
- Consumes: `CalendarEvent`, `getEventHeadline`, `getEventMeta`, `formatDateRange`, `isEventCancelled`, `formatCompetitionJudgesWithRoles`, `DISCIPLINE_BADGE`, `getEventDiscipline`, `isFutureEvent` (Task 1), `toggleFavorite`/`loadFavorites`/`saveFavorites`.
- Produces:
  - `useCalendarFavorites(): { favorites: Set<number>; toggle: (id: number) => void }` — useState + useEffect(load), toggle → save.
  - `CalendarEventModal({ event, isFavorite, onToggleFavorite, onClose }: {...})` — overlay-модалка (паттерн QuickSearchModal: `fixed inset-0 z-[100] ... bg-charcoal-950/75`, role="dialog", Escape/клик по фону → onClose).

- [ ] **Step 1: Реализовать `useCalendarFavorites.ts`** — тонкий хук над utils Task 1 (~30 строк).

- [ ] **Step 2: Реализовать `CalendarEventModal.tsx`** (<300 строк):
  - Заголовок: `getEventHeadline(event)` + бейдж дисциплины `DISCIPLINE_BADGE[getEventDiscipline(event)]`.
  - Строки: даты `formatDateRange`, локация `getEventMeta` (location · host_club), region, судьи `formatCompetitionJudgesWithRoles(event.judges)` (если есть), `notes`, `participants_count`/`result_count` (если >0), бейдж «Отменено» при `isEventCancelled`.
  - Ссылки (только если поле непустое): `results_url`, `catalog_url`, `rules_url`, `results_pdf_url` — `<a target="_blank" rel="noopener noreferrer">`.
  - Для будущих (`!event.has_results` && isFutureEvent): кнопка «В избранное»/«В избранном» — иконка `Star`/`StarOff` из lucide-react (НЕ эмодзи), filled-стиль когда активно.
  - Для прошлых с результатами: кнопка `<Link to={/event/${event.id}/}>` «Результаты».
  - Кнопка закрытия `X`, `aria-label="Закрыть"`.

- [ ] **Step 3: `cd frontend; yarn build` — без ошибок типов.**

- [ ] **Step 4: Commit** `feat(calendar): add event modal and favorites hook`

---

### Task 3: `CalendarToolbar` + `CalendarYearGrid` + `CalendarDayModal`

**Files:**
- Create: `frontend/src/pages/Calendar/CalendarToolbar.tsx`
- Create: `frontend/src/pages/Calendar/CalendarYearGrid.tsx`
- Create: `frontend/src/pages/Calendar/CalendarDayModal.tsx`

**Interfaces:**
- Consumes: `CalendarMonth`, `CalendarDay`, `eventsOnDay`, `isFutureEvent`, `filterCalendarEvents` (Task 1); `CalendarEvent`, `DISCIPLINE_BADGE`, `LEGEND_DOT_COLOR`, `getEventHeadline`, `formatDateRange`, `getEventDiscipline` (eventListUtils); `useCalendarFavorites` (Task 2); `CalendarEventModal` (Task 2).
- Produces:
  - `CalendarToolbar({ year, years, onYearChange, disciplines, onToggleDiscipline, onlyFuture, onToggleFuture, onlyFavorites, onToggleFavorites, favoritesCount })` — ‹ › по годам + селект/пилюли дисциплин (переиспользовать `DISCIPLINE_OPTIONS` из EventsToolbar + `DISCIPLINE_DOT`-стиль) + переключатель «Только будущие» + «Избранное (n)».
  - `CalendarYearGrid({ months, onDayClick })` — 12 мини-месяцев (grid-cols-2 sm:grid-cols-3 lg:grid-cols-4), в ячейке дня: число + до 2 точек/чипов событий (цвет `LEGEND_DOT_COLOR[discipline]`), `+N` если больше; today-подсветка; клик по дню с событиями → `onDayClick(iso)`.
  - `CalendarDayModal({ iso, events, todayIso, favorites, onToggleFavorite, onClose })` — список событий дня (headline + discipline badge + даты), клик по событию → открывает `CalendarEventModal` (внутренний state `selected`).

- [ ] **Step 1: Реализовать `CalendarToolbar.tsx`** — компактная панель в стиле `PageToolbar`/`cs-glass-pill` (см. Competitions2027): год ‹ 2027 ›, пилюли дисциплин с цветными точками (toggle-мультивыбор, пустой Set = все), два toggle-чипа «Будущие» и «Избранное».

- [ ] **Step 2: Реализовать `CalendarYearGrid.tsx`** — CSS-grid мини-календарь; каждый месяц: label + сетка дней недели (Пн..Вс одной строкой) + ячейки. Маркер события — точка цвета дисциплины; >2 событий — «+N». Пустые дни соседних месяцев — приглушённые. min-h ячеек на mobile ≥ 44px hit-area через padding.

- [ ] **Step 3: Реализовать `CalendarDayModal.tsx`** — модалка списка событий дня + вложенный `CalendarEventModal` для выбранного события (state `selectedEvent`).

- [ ] **Step 4: `cd frontend; yarn build` — без ошибок.**

- [ ] **Step 5: Commit** `feat(calendar): add year grid, toolbar and day modal`

---

### Task 4: Страница `pages/Calendar/index.tsx` + роут + навигация

**Files:**
- Create: `frontend/src/pages/Calendar/index.tsx`
- Modify: `frontend/src/AppRoutes.tsx` — lazy import + `<Route path="/calendar" element={<CalendarPage />} />` и `/calendar/` (поставить ДО `/calendar/2027` редиректов не обязательно — react-router v6 матчит точные пути, но проверить)
- Modify: `frontend/src/components/nav/navLinks.ts` — пункт «Календарь» (to `/calendar/`, icon `Icons.calendar`, isActive `pathname === '/calendar' || startsWith('/calendar/')` — ВНИМАНИЕ: `/calendar/2027` редиректит на archive, активность календаря там не нужна, но startsWith('/calendar/') подсветит и на редиректе — допустимо, т.к. редирект мгновенный; точнее: только `=== '/calendar' || === '/calendar/'`)
- Modify: `frontend/src/components/Nav.tsx` — добавить `isCalendarActive` и проброс в меню, где формируются items (найти где вызывается `competitionsMenuItems`/`NavDesktop`/`NavMobile` и добавить пункт — изучить `NavDesktop.tsx`/`NavMobile.tsx` структуру меню; если меню — dropdown'ы, добавить «Календарь» отдельным пунктом верхнего уровня рядом с «Соревнования» либо внутрь меню «Соревнования» — выбрать менее инвазивное, зафиксировать в коде)

**Interfaces:**
- Consumes: всё из Tasks 1–3; `useEvents(year)`, `useYears()` из `../../hooks/useApi`; `SEO`, `JsonLd`/`breadcrumbListSchema`.
- Produces: страница `/calendar`.

- [ ] **Step 1: Реализовать `index.tsx`** (<300 строк):
  - State: `year` (default = текущий год, clamp в диапазон years; если текущего нет — max), `disciplines: Set<string>` (пустой = все), `onlyFuture`, `onlyFavorites`.
  - `useEvents(String(year))` → events; `useYears()` → years desc.
  - `todayIso` — локальная дата `YYYY-MM-DD` (не toISOString).
  - `useMemo`: `filterCalendarEvents` → `buildYearMonths(year, filtered)`.
  - `onlyFavorites` → дополнительно фильтр `favorites.has(id)` (внутри filterCalendarEvents параметром или отдельным `.filter`).
  - Layout: `SEO` (title «Календарь соревнований по курсингу — все годы | Курсинг Статс», canonical `/calendar/`), `JsonLd` breadcrumb, `<h1 className="sr-only">`, `CalendarToolbar`, `isLoading ? <LoadingCard/> : <CalendarYearGrid/>`, `CalendarDayModal` по `selectedDay`.
  - EmptyState когда после фильтров 0 событий.

- [ ] **Step 2: Роут** — lazy `const CalendarPage = lazy(() => import('./pages/Calendar'))`, routes `/calendar` и `/calendar/` → `<CalendarPage />`. Проверить что `/calendar/2027` редирект продолжает работать (порядок роутов/точность матчинга).

- [ ] **Step 3: Навигация** — добавить пункт «Календарь» (`/calendar/`). Выбрать размещение по факту структуры NavDesktop/NavMobile (минимально инвазивно).

- [ ] **Step 4: `yarn test:fast` + `cd frontend; yarn build` — зелёные.**

- [ ] **Step 5: UI-верификация** — `yarn check-page /calendar` (desktop+mobile, при необходимости `--shot`).

- [ ] **Step 6: Commit** `feat(calendar): add /calendar page with year grid`

---

## Self-Review заметки

- Spec coverage: годовая сетка ✓ (T1,T3,T4), фильтры дисциплин+период ✓ (T1,T3,T4), other всегда ✓ (нет фильтра-исключения; 'other' — просто одна из дисциплин), прошлое → /event/:id ✓ (T2 кнопка «Результаты»), будущее → модалка+избранное localStorage ✓ (T1,T2), клик по дню → список ✓ (T3), роут `/calendar` без конфликта с `/calendar/2027` ✓ (T4 step 2 проверка), static data only ✓.
- Не покрыто спецификацией и сознательно отложено: поля расширения (регламент/заявка) — отдельная data-задача; `?year=` в URL — nice-to-have, в план не включён (YAGNI для v1).
