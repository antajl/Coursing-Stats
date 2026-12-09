---
title: UI, UX & Design System Invariants
domain: ui-design
description: Правила интерфейса, дизайн-системы Old Money, типографика, адаптивность (2K/FHD/мобильные), FLIP-анимации, тач-свайп 120 FPS.
---

# UI, UX & Design System Invariants

> Правила интерфейса, дизайн-системы Old Money, типографика, адаптивность (2K/FHD/мобильные), FLIP-анимации, тач-свайп 120 FPS.  
> Читать вместе с [AGENTS.md](../../AGENTS.md), [docs/sheets/14-design-system.md](../sheets/14-design-system.md) и [.agents/skills/old-money-design/SKILL.md](../../.agents/skills/old-money-design/SKILL.md).

---

## Index

- Old Money Aesthetic Principles & Zero Emoji Standard (L50-L58)
- Physical Glassmorphism, Shadow Clearance & Corner Radii Hierarchy (L59-L70)
- QuickBreedBar Edge-to-Edge Alignment, FLIP Motion & Stability (L71-L77)
- Mobile 120 FPS Touch Swipe, Safari Viewport & Lighthouse Accessibility Standard (L78-L86)
- Unified Responsive Breakpoints & Touch-Target Expansion (L87-L96)
- Two-Column Dashboard Horizon Alignment & Home Executive Consoles (L98-L103)
- Dog Profile Mobile Toolbar, Edge Tabs & Stationary Indicators Invariant (L105-L107)
- Breed Hub Multi-Discipline Architecture, Hero & Swipe Navigation (L109-L111)
- Breeds Catalog 4-Column Table, Toolbar Sequence & FCI Groups Invariant (L113-L115)
- Guide 4-Tab Architecture, Smart Search & Topics Marquee (L117-L119)
- Dog Silhouette 2D Vector Generation & Optical Fit Standard (L121-L128)
- Component Decomposition, Toolbar Architecture & Plumbing Standard (L130-L135)
- Canonical Season Routing, URL Paths & Navigation Subtab Persistence (L137-L142)
- Dropdown Filters, Sex Filter Uniformity & Clean Breed Slugs (L144-L149)
- Dog Profile Header, Action Buttons & Stable Fallbacks Invariant (L151-L153)
- Typography Hierarchy, Clean Info Pages, Skeletons & Stable Scrollbar (L155-L163)
- Header Navigation, Underline Animation & Mobile Header Buttons (L165-L173)
- Placement Medal Badges, Compact Event Header & Error Fallback (L175-L179)
- Component Architecture, File Budget (< 300 Lines) & Decomposition (L181-L189)
- Unslop & Anti-Slop Interface Polish Standard (L194-L201)
- Ranking Dog Card Density & Consolidated Metrics Invariant (L203-L208)
- Canine Card (Dog Passport) & Profile Action Bar Invariants (L210-L212)
- BreedHub Modular Decomposition & File Budget Standard (L214-L216)
- Status Badges & Non-Wrapping Text Invariant (L218-L220)
- Tracker Navigation & Unified Single-Row Toolbar Invariant (L222-L224)
- Dog Profile Achievements & One-Step-Away Card Invariants (L226-L228)
- Protocol Builder Production UX, Responsive Cards & Multi-Page PDF (L230-L232)
- Section Footers, Ranking Cards Consistency & Profile Discovery (L234-L236)
- Dog Profile Criteria, History & Discipline Plaques (L238-L240)
- Page Shell, Sticky Navigation & Seasonal Theme Baseline (L242-L244)
- Domain Forbidden Rules (L246-L256)

---

## Invariants & Architectural Rules

### Old Money Aesthetic Principles & Zero Emoji Standard

Интерфейс проекта CoursingStats выдержан в строгой эстетике **Old Money / Quiet Luxury**:
1. **Цветовая палитра:** Базовые молочные и песочные фоны (`sand-50` / `#FAF8F5`, `sand-100` / `#F5F0E8`), глубокий угольный текст (`charcoal-900` / `#221F1F`, `charcoal-700` / `#4A4238`), благородные верблюжьи акценты (`camel-500` / `#C89D66`, `camel-600` / `#B28247`). Запрещены кислотные или холодные неоновые оттенки (purple, violet, cyan glow).
2. **Строго ZERO эмодзи:** Никаких эмодзи в интерфейсе (ни в коде, ни в заголовках, ни в кнопках, ни в табах, ни в бейджах, ни в сообщениях об ошибках). Все визуальные акценты создаются исключительно иконками Lucide или типографикой.
3. **WCAG Контрастность:** Подписи метрик карточек и вторичный текст строго темнее `#685E53` (контраст $\ge 4.5:1$ к фону `sand-100`). Текст активных плашек имеет глубокий контраст `#201202`.
4. **Интерактивные зоны (Touch Targets):** Любой интерактивный элемент на мобильных устройствах обязан иметь физическую зону нажатия $\ge 44 \times 44\text{px}$ (через `min-h-[44px]` или `before:absolute before:-inset-2`).
5. **Чистая консоль (Zero Console Noise):** При открытии страниц в браузере не должно быть предупреждений React, ошибок гидратации или мусорных `console.log`.

### Physical Glassmorphism, Shadow Clearance & Corner Radii Hierarchy

1. **Иерархия скруглений:**
   - **Одиночные интерактивные элементы (кнопки, плашки фильтров, пилюли поиска, чипы):** Строго капсульные `rounded-full` (`border-radius: 9999px`) в стиле Physical Floating Glass.
   - **Внешние карточки и панели (Hero, колонки, консоли, модалки):** Строго `rounded-2xl` (16px).
   - **Внутренние вложенные блоки:** Строго `rounded-xl` (12px) или `rounded-lg` (8px). Запрещена обратная иерархия.
2. **Стиль Physical Glass:** Активные плашки (`.cs-glass-pill-active`) и неактивные плашки (`.cs-glass-pill`) оформляются кристальным янтарным телом стекла с тонким кантом `border: 1px solid rgba(195, 168, 128, 0.75)` и мягкой рассеянной многослойной тенью:
   - Активные: `inset 0 1.5px 1px 0 #fff, inset 0 0 0 1px rgba(255, 240, 200, 0.85), 0 3px 14px 0 rgba(120, 80, 30, 0.12), 0 1px 4px 0 rgba(70, 45, 15, 0.05)`.
   - Неактивные: `inset 0 1px 1px 0 rgba(255, 255, 255, 0.95), inset 0 0 0 1px rgba(230, 215, 195, 0.65), 0 2px 8px 0 rgba(100, 80, 60, 0.04)`.
3. **Типографика плашек:** И активные, и неактивные плашки оформляются строго `font-semibold` (`font-weight: 600`). Запрещен `font-bold` для активных плашек.
4. **Shadow Clearance:** Контейнеры карточек с тенями строго запрещено обрезать свойствами `contain: paint` или жестким `overflow: hidden`, срезающими мягкую тень в прямой угол. Контейнер обязан сохранять прозрачный зазор безопасности $\ge 4\text{px}$ (`p-1` или `px-1 py-1.5`).

### QuickBreedBar Edge-to-Edge Alignment, FLIP Motion & Stability

1. **Edge-to-Edge выравнивание:** Панель фильтрации `QuickBreedBar` является самой правой частью тулбара и растягивается на 100% ширины контейнера (`w-full min-w-0`), крайняя правая кнопка выравнивается строго по правому краю контента.
2. **Состояние одиночной породы (Single-Breed State):** При выборе любой породы все остальные плашки скрываются. В строке отображается ровно один аккуратный компактный бейдж выбранной породы в стиле активного кристального стекла со встроенным крестиком сброса `(x)`. Отдельная кнопка «Сбросить фильтр» упразднена как визуальный мусор.
3. **FLIP-анимация:** Переход между полным набором плашек и одиночным состоянием осуществляется через нативные CSS-переходы (`transform`, `opacity`, `scale`), исключая резкие скачки верстки.
4. **Стабильность при загрузке:** Базовые породы-кандидаты (`SHOW_CANDIDATE_BREEDS`, `CANDIDATE_BREEDS`) запрещено отсекать при частичной или асинхронной загрузке данных (`page0` рейтинга выставок). Строгая фильтрация включается строго после полного завершения фоновой загрузки.

### Mobile 120 FPS Touch Swipe, Safari Viewport & Lighthouse Accessibility Standard

1. **Единый свайп-хук (`useHorizontalSwipe` + `ColumnSwipeEdgeTab`):** Для мобильной свайп-навигации между вкладками и колонками (`BreedHubColumns`, `DogDisciplinesMobileView`, `TopDogsColumns`, `ShowRankingColumns`, `DoninoRecordsColumns`) используется строго единый хук `useHorizontalSwipe` (`frontend/src/hooks/useHorizontalSwipe.ts`) с общим мобильным язычком `ColumnSwipeEdgeTab` (`frontend/src/components/ui/ColumnSwipeEdgeTab.tsx`). Зазор между мобильными колонками в 2-колоночных рейтингах (`TopDogsColumns`, `ShowRankingColumns`, `DoninoRecordsColumns`) унифицирован до `16px` (`gapPx: 16`, `gap-4`) с одноразовой WAAPI-подсказкой (`enableNudge: true`, `750ms` через `600ms`, с уважением `prefers-reduced-motion` и ширины `< 1024px`).
2. **In-Card Swipe:** Свайп происходит строго внутри монолитного контейнера карточки (или согласованной свайп-пары колонок), язычки вкладок интегрируются в верхний кант карточки.
3. **Аппаратное ускорение 120 FPS:** Перемещение управляется через GPU (`translate3d(calc(...), 0, 0)`, `will-change: transform`), без вызова ререндеров React во время движения пальца. На граничных слайдах применяется степенное демпфирование (`deltaX * 0.25`).
4. **Защита от Scroll Container Trap:** На мобильных устройствах во избежание паразитных скролл-ловушек запрещено сочетание `overflow-x-hidden` с отрицательными марджинами (`-mx-4`), срезающими интерактивные кнопки при вертикальном скролле.
5. **iOS Safari и доступные триггеры:** Во всех модальных окнах, дроверах (`NavMobile.tsx` + `useInteractiveDrawer.ts`), оверлеях (`fixed inset-0`) и шторках для кликабельных бэкдропов строго используются нативные `<button type="button">` с `aria-label` вместо `<div role="button">`. В триггерах выпадающих меню (`ModernDropdown.tsx`) используется `cloneElement` для прямого навешивания `onClick`/`aria-expanded` на элемент-триггер без вложенного `<div role="button">`. Мобильные оверлеи используют `100dvh` вместо `100vh`. Поля ввода имеют `text-base sm:text-sm` для предотвращения нежелательного авто-зума в Safari.
6. **Lighthouse 100/100:** Строго соблюдается непрерывная иерархия заголовков (`h1` -> `h2` -> `h3`) без пропусков уровней.

### Unified Responsive Breakpoints & Touch-Target Expansion

1. **Единые брейкпоинты перехода «мобилка <-> десктоп»:**
   - **Одноколоночные тулбары** (`EventsToolbar`, `JudgesToolbar`, `ShowJudgesToolbar`, `ChampionshipToolbar`): переключаются на десктопный вид строго с `md:` (`768px+`), не с `sm:` (`640px`).
   - **Двухколоночные рейтинги и их тулбары** (`TopDogsColumns` + `TopDogsFilters`, `ShowRankingColumns` + `ShowRankingFilters`, `DoninoRecordsColumns` + `DoninoPageToolbar`): переключаются на двухколоночный вид и десктопный `QuickBreedBar` синхронно с `lg:` (`1024px+`). На планшетах `768–1023px` используется мобильный свайп колонок и горизонтальная полоса тулбара.
   - **Статичный дашборд главной (`Home.tsx`, `home-v2-layout.css`):** режим заблокированного скролла `home-static-locked` включается строго с `lg:` (`1024px+`). На планшетах `768–1023px` страница прокручивается вертикально, а `HomeStatsPills` выстраивается в 2 колонки (`sm:grid sm:grid-cols-2`).
2. **Невидимое расширение тач-зон (`>= 44px` на `< md`):** Для компактных пилюль высотой `h-8` (`TOOLBAR_CHIP` в `toolbar.ts`, `ToolbarSearch`, `ColumnSwipeEdgeTab`) на мобильных добавляется невидимая псевдо-зона нажатия `before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] md:before:hidden`, а скролл-контейнеры тулбаров получают `py-1.5`, чтобы не обрезать тач-зону и сохранять визуальную высоту 32px.
3. **Избранное строго внутри профиля собаки:** Добавление в избранное доступно исключительно в шапке профиля собаки (`DogProfileHeader`, `DoninoDogHeader`). Карточки списочных рейтингов (`ShowDogCard`, `DogCard`, `DoninoListRecordRow`) не отображают кнопку избранного и не резервируют правую полосу отступа (`mr-6`/`mr-7`/`mr-8`).
4. **Компактные метрики судей на `< sm`:** И в `JudgeStatsOverview` (выставки), и в `JudgeProfileHero` (спорт) крупные иконки `h-10 w-10` скрываются на смартфонах (`hidden sm:flex`) в пользу компактных `h-4 w-4 sm:hidden` в заголовке метрики, с `whitespace-nowrap` для составных единиц (`/ 100 б.`).

### Two-Column Dashboard Horizon Alignment & Home Executive Consoles

1. **Горизонт двухколоночных дашбордов:** В двухколоночных макетах аналитики и главной страницы верхние границы левого и правого контентных блоков обязаны начинаться на строго одном горизонтальном уровне (`border-t` на единой оси).
2. **Монолитные консоли главной:** На десктопе ($\ge 1024px$, `lg:`) дашборд лидеров сезона и базы данных оформляется в виде двух симметричных консолей равной высоты (316px / 336px при $\ge 1280px$). Промежуточные служебные строки-подзаголовки и нижние футеры с дублирующими ссылками упразднены. На планшетах (`768–1023px`) скролл разблокирован.
3. **Сохранение табов без сдвигов (Zero Layout Thrashing):** В табированных экранах вкладки сохраняются в DOM при переключении (`visitedTabs` со стилями `hidden` / `.animate-fade-in`), предотвращая повторный сетевой фетч и мигание скелетонов.
4. **Синхронные породные слайды и единый фон Главной:** Все 3 вкладки («Спорт», «Выставки» Общий+НКП, «Донино») показывают одну породу в обеих колонках по убыванию уникальных собак (`>= 3`), с единым нижним пейджером (`6000 мс`, `HomeBreedSlideTrack`, `hideBreed` в строках), постоянным фоном Салюки и `scrollbar-gutter: auto !important` на статичном десктопе. См. [references/ui-cards-and-discovery.md](references/ui-cards-and-discovery.md).

### Dog Profile Mobile Toolbar, Edge Tabs & Stationary Indicators Invariant

Мобильные карусели дисциплин, язычки без счётчиков, 3-колоночный тулбар действий и адаптация 2-колоночных карточек `JudgeStatsOverview`. См. [references/ui-cards-and-discovery.md](references/ui-cards-and-discovery.md).

### Breed Hub Multi-Discipline Architecture, Hero & Swipe Navigation

Динамические метрики без заглушек, канонические латинские слаги и свайп дисциплин (`< 250` строк на субмодуль). См. [references/ui-profiles-and-catalogs.md](references/ui-profiles-and-catalogs.md).

### Breeds Catalog 4-Column Table, Toolbar Sequence & FCI Groups Invariant

Последовательный тулбар, 4-колоночная сетка с единой осью разделителей и номенклатура 10 групп РКФ. См. [references/ui-profiles-and-catalogs.md](references/ui-profiles-and-catalogs.md).

### Guide 4-Tab Architecture, Smart Search & Topics Marquee

4 канонические вкладки гида, поиск с опечатками/раскладкой и однострочная бегущая строка тем. См. [references/ui-profiles-and-catalogs.md](references/ui-profiles-and-catalogs.md).

### Dog Silhouette 2D Vector Generation & Optical Fit Standard

1. **Стандарт 2D-вектора силуэтов:** Все силуэты пород собак (для шапок `/dog/:id`, карточек выставок и витрин) генерируются строго по эталонному стандарту:
   - Все четыре лапы заземлены на базовой линии горизонта ($y = 170.0$).
   - Строгий боковой профиль (side view profile), четкий породный силуэт без наклонов в 3/4.
   - Чистый замкнутый векторный контур без паразитных внутренних пикселей.
2. **Оптическая нормализация:** Запрещено использовать линейное масштабирование 1:1 по высоте в холке (при котором миниатюрные породы сжимаются в нечитаемые точки, а гиганты вылезают за границы). Применяется суб-линейное масштабирование со сдвигом центра масс в нижнюю треть.
3. **Мульти-контурная векторизация:** При векторизации пород с прорезями между лапами контуры объединяются в корневой `<g fill="currentColor">`, сохраняя правильный рендеринг при смене темы.

### Component Decomposition, Toolbar Architecture & Plumbing Standard

1. **Лимит размера модулей:** Все интерактивные компоненты кодовой базы, хуки и скрипты обязаны сохранять модульную архитектуру ($\le 400$ строк). Крупные узлы (>500 строк) декомпозируются на специализированные субмодули (<100–250 строк).
2. **Тулбары страниц:** Сложные фильтры (`Judges`, `ShowJudges`, `EventResults`, `ShowRanking`) изолируются в отдельные компоненты в поддиректориях `components/`.
3. **Явный проп-пламбинг:** В тулбарах пропсы поиска (`dogIndex`, `onSelect`, `activeFilters`) явно типизируются в интерфейсе и пробрасываются в дочерние поисковые селекторы без скрытых глобальных состояний.
4. **Недублирование счетчиков:** В тулбарах запрещено выводить повторяющиеся счетчики событий («28 · отфильтровано: 28 · с результатом: 28»). Отображается ровно одно лаконичное итоговое число.

### Canonical Season Routing, URL Paths & Navigation Subtab Persistence

1. **Канонические пути со сквозным сезоном:** Маршрутизация в разделах соревнований (`/competitions/`), выставок (`/shows/`) и рекордов Донино (`/speed-records/`) использует строгие канонические пути с годом в URL (`/{section}/{tab}/{year}/`, например `/competitions/ranking/2026/`).
2. **Сезон по умолчанию:** Клик по навигации открывает активный сезон `2026`. Для будущих событий календаря допустим лимит `2027`.
3. **Запоминание подвкладок:** Сайт сохраняет последнюю активную подвкладку каждого раздела в `localStorage` (`frontend/src/lib/navState.ts`). Навигационные ссылки шапки динамически ведут на сохраненную вкладку.
4. **Синхронизация параметров:** Хуки синхронизации query-параметров (`setSearchParams`) строго исключают циклические зависимости между URL path и query string.

### Dropdown Filters, Sex Filter Uniformity & Clean Breed Slugs

1. **Ленивый рендеринг меню:** Все выпадающие списки (`ModernDropdown`, `BreedSearchDropdown`, селекторы годов и классов) обязаны использовать отложенный рендеринг (`renderMenu` или флаг открытия `isOpen`), предотвращая создание тяжелых скрытых DOM-деревьев до клика.
2. **Единообразие фильтра по полу:** Пункт сброса пола во всех тулбарах строго именуется кратким словом **«Все»** (вместо «Любой пол», вызывавшего нежелательный перенос строки на мобильных экранах 375px).
3. **Чистые латинские слаги:** В URL-параметрах и внутренних ссылках породы кодируются исключительно стабильными латинскими слагами (`whippet`, `borzoi`), а не кириллицей.
4. **Без технических суффиксов:** В названиях пород категорически запрещены искусственные технические суффиксы в скобках вроде `(тип не указан)`. Названия выводятся строго в каноническом виде.

### Dog Profile Header, Action Buttons & Stable Fallbacks Invariant

Компоновка шапки профиля собаки, стабильные `EMPTY_ARRAY` фолбэки и поддержка форматов пола `Кобель/Сука` и `M/F`. См. [references/ui-cards-and-discovery.md](references/ui-cards-and-discovery.md).

### Typography Hierarchy, Clean Info Pages, Skeletons & Stable Scrollbar

1. **Шрифтовая система:**
   - **Montserrat (`font-sans`):** Таблицы, навигация, кнопки, бейджи, списки, клички в рейтингах.
   - **Georgia (`font-serif`):** Крупные заголовки `h1`/`h2`, заголовки блоков, логотип бренда.
   - **JetBrains Mono (`font-mono`):** Баллы, секунды, скорости, номера забегов.
2. **Регистр текста:** Строго `Sentence case`. Сплошной `UPPERCASE` запрещен для кличек собак, судей, турниров и длинных заголовков. Допускается только для мини-бейджей (`text-[10px] tracking-wider uppercase`).
3. **Чистота страниц «О проекте» и «Справка»:** Запрещены лишние декоративные бейджи над `h1`. Текст описаний оформляется единым кеглем `text-sm leading-relaxed text-charcoal-700` без искусственного выцветания последующих абзацев. Контактные карточки имеют строго 2 строки (категория + значение).
4. **Скелетоны-близнецы и скроллбар:** Скелетоны загрузки (`SeasonTopSectionSkeleton`) на 100% повторяют размеры и отступы реальных карточек, обеспечивая нулевой CLS. На корневом контейнере активно свойство `scrollbar-gutter: stable`, предотвращающее горизонтальный скачок верстки при переходе между страницами.

### Header Navigation, Underline Animation & Mobile Header Buttons

1. **Адаптивность логотипа шапки:**
   - Экраны $\ge 1280px$ (FHD, 2K, 4K): Полный горизонтальный логотип `/assets/brand/logo.svg` (`h-[52px]` до `h-[58px]`).
   - Экраны $768px - 1279px$ (планшеты, ноутбуки): Компактный бренд-медальон `/assets/brand/logo-badge.svg` (`h-[46px]`), дающий чистый зазор >100px до абсолютно центрированных пунктов меню (`absolute left-1/2 -translate-x-1/2`).
   - Экраны $< 768px$ (смартфоны): В `NavMobile` логотип `h-9 sm:h-10`.
2. **Анимация подчеркивания табов:** Активная вкладка навигации имеет плавную полоску `absolute bottom-0 left-0 w-full h-0.5 origin-left bg-camel-600 transition-transform duration-300`. Все вкладки шапки имеют одинаковую высоту и вертикальные отступы `py-2`.
3. **Круглые кнопки мобильной шапки:** Кнопка «Избранное» оформляется круглой стеклянной пилюлей `w-10 h-10 rounded-full`, а вкладка «Меню» — компактной плашкой `px-3 h-10 rounded-full`.
4. **Отложенный предзагрузчик (Heavy Tab Prefetch Deferral):** Предзагрузка тяжелых данных неактивных табов откладывается до наступления `requestIdleCallback` (или наведения курсора `onMouseEnter`), исключая просадки FPS при первичной загрузке страницы.
5. **Состав и порядок пунктов шапки (`NavDesktop.tsx`, `NavMobile.tsx`):** Основное меню следует порядку `Главная · Соревнования · Выставки · Курсинг Донино · Породы · Справка · О проекте` (три домена подряд, затем сквозной справочник «Породы», затем информационные страницы). Правый блок шапки содержит только глобальные утилиты (`Поиск`, `Избранное`, сезонный переключатель); «РКФ Трекер» (`/tracker/`) размещается в разделе «О проекте» (`About.tsx`), а не в шапке или мобильной шторке.
6. **Подвкладки каталога пород (`Breeds/index.tsx`):** Верхняя панель `MobileSubNavTabs` разделяет страницу на вкладку `Каталог пород` (фильтры и список) и вкладку `Аналитика` (куда вынесен блок `BreedsFaqSection`).

### Placement Medal Badges, Compact Event Header & Error Fallback

1. **Синхронизация медалей и бейджей:** Бейджи призовых мест на всех страницах (протоколы соревнований, выставки, профили собак) используют синхронизированную палитру: 1 место — золотистый `amber-700` на `amber-50`, 2 место — `stone-600` на `stone-100`, 3 место — `amber-800` на `amber-100/60`.
2. **Компактная шапка события:** В карточках турниров серия («Кубок Золотого Кольца», «Кубок Зайца») выводится компактным бейджем над названием, дата и статус выравниваются в единую строку.
3. **Экран ошибки (Error Boundary Fallback):** Компонент падения интерфейса оформляется в благородной стилистике Old Money: иконка `AlertTriangle` в янтарном круге, заголовок Georgia, кнопка «Обновить страницу» в стиле Physical Glass с touch target $\ge 44\text{px}$.

### Component Architecture, File Budget (< 300 Lines) & Decomposition

1. **Лимит размера файлов (File Budget):** Исходный код любого React-компонента, страницы, хука или утилитного файла не должен превышать **250–300 строк**.
2. **Упреждающая декомпозиция:** Если файл приближается к 250 строкам или начинает накапливать несвязанную логику, его необходимо немедленно декомпозировать:
   - выносить вложенные JSX-блоки в самостоятельные подкомпоненты (`components/`);
   - выносить логику состояния, эффектов и событий в кастомные хуки (`hooks/use*`);
   - выносить статические данные, конфигурации, таблицы колонок и маппинги в константы (`constants/`);
   - выносить форматирование, парсинг и вычисления в чистые функции-утилиты (`utils/`).
3. **Запрет «файлов-мамонтов»:** Категорически запрещено создавать гигантские многоцелевые файлы («God components» на 500–1000+ строк).

### Unslop & Anti-Slop Interface Polish Standard

В интерфейсе исключены любые признаки небрежного AI-кодинга («slop»):
1. Никаких пурпурных градиентов (`from-purple-500 to-indigo-600`), фоновых цветных пятен (`blob`), неоновых рамок или размытых свечений (`glow`).
2. Никаких бейджей с искрами («New ✨», «AI-powered», «Smart AI»).
3. Никаких пульсирующих индикаторов (`animate-pulse`) на статических элементах.
4. Отступы и паддинги выстроены по строгой 4px/8px модульной сетке Tailwind (`p-2`, `p-4`, `p-6`).
5. **Авто-роутинг дизайн-инструментов (баланс качества и токенов):** главный стиль проекта — `old-money-design`; глобальные `impeccable` (`critique`/`audit`/`polish`), `unslop` и `stitch` MCP применяются строго внутри палитры Old Money. На одну задачу загружать не более 1–2 дизайн-скиллов; для оценки вида сначала визуальная проверка (`yarn check-page --shot` / `Chrome DevTools`), затем `impeccable`, без вызова `stitch`; `stitch` подключать только для новых экранов/редизайна с нуля; `modern-web-guidance` — только при работе со специфичными современными HTML/CSS/DOM API.

### Ranking Dog Card Density & Consolidated Metrics Invariant

Карточки участников в списках рейтингов (`ShowDogCard.tsx`, `TopDogsCard.tsx`) оптимизируются по вертикали для максимального обзора без паразитных пустот:
1. **Высота и паддинги:** `min-h-[4rem] sm:min-h-[4.25rem]`, вертикальный паддинг `py-1 sm:py-1.5`, обеспечивая высокую плотность элементов (от 8 до 10 карточек на первом экране ноутбука);
2. **Правая колонка метрик:** минималистичный числовой блок `min-w-[5.5rem] sm:min-w-[6.5rem]` с крупным числом (`text-base sm:text-lg font-bold text-camel-700`) и подстрочной подписью (`text-[8.5px] sm:text-[9px] uppercase tracking-wide text-charcoal-500 font-medium`);
3. **Единая лента наград:** все бейджи наград и отметки выполнения нормативов (`ЧНКП ✓`) концентрируются в одной горизонтальной линии `nowrap` слева под породой, исключая фрагментацию титулов по разным углам карточки.

### Canine Card (Dog Passport) & Profile Action Bar Invariants

Терминология «Карточка собаки» (A4 / Stories 9:16), однострочная панель действий и фиксированная ось `grid-cols-[1fr_135px]`. См. [references/ui-profiles-and-catalogs.md](references/ui-profiles-and-catalogs.md).

### BreedHub Modular Decomposition & File Budget Standard

Страница породы разбита на модули (`useBreedHubData`, `BreedHubHeader`, `BreedHubFaq`, `BreedHubCatalogNav`) строго `< 300` строк. См. [references/ui-profiles-and-catalogs.md](references/ui-profiles-and-catalogs.md).

### Status Badges & Non-Wrapping Text Invariant

В карточках состязаний (`EventListRow.tsx`), каталогах и списках событий все статусные бейджи («На согласовании», «В плане РКФ», «Отменено») обязаны использовать класс `whitespace-nowrap`, предотвращая неконтролируемый перелом текста на вторую строку. Контейнер правого блока метрик/статусов оформляется с эластичной шириной `min-w-[5.8rem] w-auto shrink-0` (вместо жесткого `w-[5.8rem]`), обеспечивая корректное позиционирование на экранах смартфонов и десктопов без наплыва на блок судей и участников.

### Tracker Navigation & Unified Single-Row Toolbar Invariant

Веб-трекер (`/tracker`), Mini App (`NavTracker`) и Chrome-расширение (`780x520`) используют однострочные тулбары без демо-заглушек, `createPortal` модалки и авторизацию без технического барьера. Полная спецификация вынесена в [references/ui-tracker-and-extension.md](references/ui-tracker-and-extension.md).

### Dog Profile Achievements & One-Step-Away Card Invariants

Параллельная загрузка выставок, сетка `2x2` спойлера «В шаге от титула» и унификация профиля Донино. См. [references/ui-profiles-and-catalogs.md](references/ui-profiles-and-catalogs.md).

### Protocol Builder Production UX, Responsive Cards & Multi-Page PDF

Публичный `/protocol-builder/`, адаптивные карточки `М/Р/В/П/Э`, touch targets `>= 44px` и постраничный PDF по `[data-pdf-block]`. См. [references/ui-profiles-and-catalogs.md](references/ui-profiles-and-catalogs.md).

### Section Footers, Ranking Cards Consistency & Profile Discovery

Единый `SectionFooter`, плотность строк рейтингов (`FavoriteCardStar`), навигатор «В шаге от титула» и пауза автопрокрутки каруселей. См. [references/ui-cards-and-discovery.md](references/ui-cards-and-discovery.md).

### Dog Profile Criteria, History & Discipline Plaques

Единая сетка 5 критериев и скорости, режимы «Общий зачёт / Последний раунд» и синхронное раскрытие истории дисциплин. См. [references/ui-profiles-and-catalogs.md](references/ui-profiles-and-catalogs.md).

### Page Shell, Sticky Navigation & Seasonal Theme Baseline

Единый ровный фон `--page-bg: #f5f1e8` без градиента/grain, `overflow-x: clip` для работы `sticky`-шапки, порталы для `fixed`-элементов вне `backdrop-filter` и эталон базовой темы для отката сезонного зимнего режима. См. [references/ui-shell-and-themes.md](references/ui-shell-and-themes.md).

## Domain Forbidden Rules

- Строго ZERO эмодзи в интерфейсе (только иконки Lucide и палитра Old Money).
- Запрещены ядовитые неоновые градиенты и размытия (purple-to-pink, cyan glow).
- Запрещены жесткие черные тени (shadow-2xl без янтарного оттенка).
- Запрещен сплошной UPPERCASE для кличек собак, судей или титулов.
- Запрещены интерактивные элементы с touch targets меньше 44px на мобильных устройствах.
- Запрещено создавать «матрёшки» из нескольких вложенных слоев матового стекла (backdrop-blur).
- Запрещено создавать монолитные файлы-мамонты (компоненты/страницы > 300 строк без декомпозиции).
- Запрещено использовать div с onClick без доступных клавиатурных ролей и семантики.
- Запрещено использовать эпитет «официальный» применительно к сайту, рейтингам или боту.
