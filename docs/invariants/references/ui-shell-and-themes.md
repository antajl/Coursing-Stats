---
title: Page Shell, Sticky Navigation & Seasonal Theme Baseline
domain: ui-design
description: Инварианты единого фона сайта, sticky-шапки, порталов и эталон базовой (несезонной) темы для обратимого переключения на зимний режим.
---

# Page Shell, Sticky Navigation & Seasonal Theme Baseline

> Вынесено из [../ui-design.md](../ui-design.md) для соблюдения лимита размера файлов (< 40 КБ).

---

## 1. Единый фон, оболочка и отказ от градиента/grain

1. **Единый токен фона (`--page-bg`):** Базовый фон всего сайта задаётся единой CSS-переменной `--page-bg` в [tokens-zindex.css](../../../frontend/src/styles/tokens-zindex.css) и применяется к `html`, `body` и `.cs-page-shell` ([page-shell.css](../../../frontend/src/styles/page-shell.css)).
2. **Запрет document-height градиента на `.cs-page-shell`:** Нельзя вешать `radial-gradient` / `linear-gradient` в процентах на растягивающуюся оболочку `.cs-page-shell`. На страницах с длинным скроллом и ленивой подгрузкой (рейтинги, архивы) рост высоты документа пересчитывает проценты градиента и вызывает резкий скачок оттенка фона внизу экрана.
3. **Запрет полноэкранного SVG-шума (`feTurbulence` + `mix-blend-mode`):** Нельзя накладывать фиксированные полноэкранные слои `feTurbulence` с `mix-blend-mode: multiply` поверх интерфейса (в `App.tsx` или `.cs-page-shell::before`). Это заставляет браузер пересчитывать блендинг при каждом кадре скролла и ломает порядок слоёв относительно `<Nav />`.
4. **Изоляция каскада `.cs-page-shell`:** Стили `.cs-page-shell` должны находиться внутри `@layer components` и содержать только `background-color` (без `position: relative; z-index: 0;`), чтобы не перебивать `fixed` и `z-[9999]` на оверлеях вроде `ErrorBoundary.tsx`.
5. **Токены и preload:** Все используемые CSS-переменные (`--page-bg`, `--white`, `--om-500`, `--char-600`, `--char-950`) обязаны быть объявлены в [tokens-zindex.css](../../../frontend/src/styles/tokens-zindex.css). В общем [index.html](../../../frontend/index.html) не размещать `<link rel="preload">` для hero-фото главной страницы (чтобы не нагружать остальные маршруты) — preload инжектится строго в `homeSpaHtml` внутри [prerender-pages.ts](../../../backend/scripts/seo/prerender-pages.ts) (`hub.path === '/'`) с media-условиями и должен синхронизироваться с `SEASONAL_THEME` в [seasonalTheme.ts](../../../frontend/src/lib/seasonalTheme.ts).

---

## 2. Липкая шапка (`sticky`) и порталы `backdrop-filter`

1. **`overflow-x: clip` вместо `overflow-x: hidden`:** На `html, body` в [page-shell.css](../../../frontend/src/styles/page-shell.css) строго используется `overflow-x: clip`. Комбинация `overflow-x: hidden; max-width: 100vw;` на обоих элементах превращает `body` в отдельный scroll-контейнер и полностью отключает `position: sticky` у `<Nav />`.
2. **Без конфликта `sticky` + `relative`:** На `<nav className="nav-glass sticky top-0 z-50 print:hidden">` в [Nav.tsx](../../../frontend/src/components/Nav.tsx) и классе `.nav-glass` в [nav.css](../../../frontend/src/styles/nav.css) запрещено дублировать `position: relative` / Tailwind `relative`.
3. **Порталы для `position: fixed` рядом с `.nav-glass`:** Любой `position: fixed` элемент (включая полосу перехвата правого свайпа мобильного меню в [NavMobile.tsx](../../../frontend/src/components/nav/NavMobile.tsx)) обязан рендериться через `createPortal(..., document.body)`, а не внутри `<nav>`. Свойство `backdrop-filter` на `.nav-glass` создаёт новый containing block для `fixed`-потомков и схлопывает их размеры к высоте шапки.
4. **Порталы для модалок внутри `#main-content`:** `main#main-content:not(:has(.home-v2))` имеет `position: relative; z-index: 2` ([page-shell.css](../../../frontend/src/styles/page-shell.css)) — это stacking context, поэтому любой оверлей/модалку (`z-[100]` и выше), отрендеренную внутри `main`, зимние слои `<WinterSnowCanvas>` (`fixed z-40`) и `<WinterSnowLedgeLayer>` (`absolute z-40`) закрашивают поверх. Все страничные модалки обязаны монтироваться через `createPortal(..., document.body)` (паттерн `QuickSearchModal`, `CalendarDayModal`, `CalendarEventModal`), а не возвращать JSX внутри дерева страницы.

---

## 3. Эталон базовой темы и план сезонного зимнего режима

Этот раздел фиксирует **каноническую базовую (несезонную) тему** после рефакторинга, чтобы при включении и последующем отключении сезонного зимнего режима (весной или в новом чате) можно было без потерь вернуться к исходному состоянию.

### Базовая (несезонная) тема — Canonical Default

| Элемент | Базовое значение | Где задано |
|---|---|---|
| Фон сайта (`--page-bg`) | Ровный тёплый кремовый `#f5f1e8` | [tokens-zindex.css](../../../frontend/src/styles/tokens-zindex.css), [index.html](../../../frontend/index.html) (`html, body` + `theme-color: #F5F1E8`) |
| Шов hero на главной | `#f5f1e8` / `var(--page-bg)` | [Home.tsx](../../../frontend/src/pages/Home.tsx), [home-v2-layout.css](../../../frontend/src/styles/home-v2-layout.css) |
| Шапка `.nav-glass` | `rgba(245, 241, 232, 0.92)` + `blur(14px) saturate(160%)` | [nav.css](../../../frontend/src/styles/nav.css) |
- Акцентная палитра: Тёплый верблюжий (`--camel-*`), кремовый (`--cream-*`), угольный (`--char-*`) в [tokens-zindex.css](../../../frontend/src/styles/tokens-zindex.css).
- Physical Glass пилюли: `.cs-glass-pill-active` (`inset 0 1.5px 1px 0 #fff, inset 0 0 0 1px rgba(255, 240, 200, 0.85), 0 3px 14px 0 rgba(120, 80, 30, 0.12), 0 1px 4px 0 rgba(70, 45, 15, 0.05)`) и `.cs-glass-pill` (`inset 0 1px 1px 0 rgba(255, 255, 255, 0.95), inset 0 0 0 1px rgba(230, 215, 195, 0.65), 0 2px 8px 0 rgba(100, 80, 60, 0.04)`).
| Сезонные эффекты | Отсутствуют (нет частиц, снежных шапок и зимнего тонирования) | — |

### Правило переключения на сезонную зимнюю тему

- Зимнее оформление включается **обратимо** — через единый флаг конфигурации и/или атрибут темы на корневом элементе (например, `data-theme="winter"` на `<html>`), переопределяющий `--page-bg` и связанные поверхностные токены.
- Выключение сезонного флага (возврат к `default`) обязано полностью восстанавливать таблицу базовой темы выше без ручной правки компонентов.

---

## 4. Реализация сезонной зимней темы (Winter Mode)

1. **Единый контроллер, защита от FOUC и полный откат темы (`seasonalTheme.ts`, `index.html`):**
   - Конфигурация `SEASONAL_THEME = 'winter'` и ключ `THEME_STORAGE_KEY = 'cs:winter-theme'` живут в [seasonalTheme.ts](../../../frontend/src/lib/seasonalTheme.ts). Инициализация `initSeasonalTheme()` вызывается синхронно в [main.tsx](../../../frontend/src/main.tsx) до рендера React.
   - Чтобы исключить кремовую вспышку `#f5f1e8` при старте до загрузки JS-бандла, в `<head>` [index.html](../../../frontend/index.html) размещён ранний inline-скрипт (`localStorage.getItem('cs:winter-theme') !== '0'` ставит `data-theme="winter"` и `theme-color = #EDF2F7`) и правило `html[data-theme='winter'], html[data-theme='winter'] body { background-color: #edf2f7; }`. При откате `SEASONAL_THEME = 'default'` этот inline-скрипт также удаляется.
   - Кнопка снежинки (`WinterSnowToggle`) в [NavDesktop.tsx](../../../frontend/src/components/nav/NavDesktop.tsx) и [NavMobile.tsx](../../../frontend/src/components/nav/NavMobile.tsx) переключает не только частицы снега, но **всю тему целиком** (переводит `data-theme` на `<html>` между `'winter'` и `'default'`, возвращая классический Old Money без перезагрузки).
2. **RGB-параметризация Tailwind и CSS-токенов:**
   - Цветовые шкалы `om`, `cream`, `camel`, `old-money`, `amber`, `orange` (50/100) в [tailwind.config.js](../../../frontend/tailwind.config.js) и [tokens-zindex.css](../../../frontend/src/styles/tokens-zindex.css) заданы через RGB-каналы (`rgb(var(--tw-...) / <alpha-value>)`).
   - Оверлей [seasonal-winter.css](../../../frontend/src/styles/seasonal-winter.css) переопределяет `--page-bg: #edf2f7`, `--tw-*`, `--om-*`, `--cream-*`, `--camel-*`, `.nav-glass`, `.cs-glass-card`, `.home-v2-monolith-shell`, а также интерактивные состояния `:active`, `:hover`, `:focus-within` (`.cs-glass-pill:active`, `.doc-physical-btn:active`, `.home-v2-scroll-cue:hover`, `.home-v2-search-field`, `.tab-track-default`) строго под селектором `html[data-theme='winter']`.
   - Запрещено хардкодить тёплые `rgba(195, 168, 128, ...)`, `#fbf7f0`, `#FAF7F0`, `#c4956a` или использовать несуществующие классы вроде `bg-sand-100` в компонентах ([DogPhotoFrame.tsx](../../../frontend/src/components/DogPhotoFrame.tsx), [ErrorBoundary.tsx](../../../frontend/src/components/ErrorBoundary.tsx), [About.tsx](../../../frontend/src/pages/About.tsx)) и спарклайнах — использовать `bg-cream-*`, `rgb(var(--tw-camel-300) / ...)` и `var(--camel-400)`.
3. **Сезонные ассеты (Hero и логотипы) и печатные исключения:**
   - Hero-изображения (`background-winter*.webp`) и векторные логотипы ([logo-winter.svg](../../../frontend/public/assets/brand/logo-winter.svg), [logo-badge-winter.svg](../../../frontend/public/assets/brand/logo-badge-winter.svg) с `#3D6894` и `#516478`) отдаются через `useSeasonalTheme()` (`heroImageUrl`, `brandLogoUrl`).
   - Печатные A4-протоколы (`ProtocolPrintView.tsx` с `logo.webp`) и экспортная карточка `DogPassportCard` намеренно сохраняют классическое оформление Old Money.
4. **Canvas-снегопад, сугробы и иней на блоках (`WinterSnowCanvas`, `snowPhysics.ts`, `snowLedges.ts`, `snowLedgeCap.ts`, `snowFrost.ts`):**
   - Кристаллические 6-лучевые спрайты (`SPRITE_ARMS = [2.6, 3.6, 4.6]`, ледяная обводка + белое ядро) с плотностью `40 / 52 / 85` снежинок по ширине экрана и числу ядер.
   - Сугробы на верхних гранях карточек (`MAX_DRIFT = 10`) вынесены из `position: fixed` полноэкранного канваса в документный слой `<WinterSnowLedgeLayer />` (`#winter-snow-ledge-layer`, `position: absolute; inset: 0; overflow-x-clip; pointer-events-none`) внутри `.relative`-обёртки вокруг `#main-content` ([App.tsx](../../../frontend/src/App.tsx)): каждая шапка рендерится в собственный `<canvas>` (`snowLedgeCap.ts`), чтобы вертикальный скролл на мобильных выполнялся композитором с 0 мс задержки, а `borderTopLeftRadius` / `borderTopRightRadius` считываются через `getComputedStyle` для огибания скруглений (`quadraticCurveTo`).
   - При смене маршрута (`[pathname, search, key]` в `WinterSnowCanvas.tsx`) очистка выполняется синхронно в `useLayoutEffect` до отрисовки кадра браузером (`clearSnowLedges` удаляет DOM-канвасы из `#winter-snow-ledge-layer`, сбрасывает `sim.puffs`, `sim.idleSec` и `sim.frostLevel`), а `MutationObserver` (с `attributeFilter: ['class', 'hidden']`) и `ResizeObserver` мгновенно удаляют отсоединившиеся/скрытые узлы и синхронизируют координаты пакетно (reads перед writes).

### Winter Card Frost & Voronoi Glass Background Invariant

Заморозка карточек в зимней теме рендерится строго в `background-image` (`[data-snow-frost='1']`, `seasonal-winter.css`) позади текста, фото и кнопок (без `z-40` наложения и без `mix-blend-multiply`, который гасит белые блики): 4 независимых угла + 4 стороны периметра с нерегулярным инеем + разломы Вороного (`snowFrost.ts`), со сдвигом `--frost-ox`/`--frost-oy`, медленным дрейфом `--frost-card-alpha` (`snowLedges.ts`, `snowPhysics.ts`) и плавным оттаиванием по клику/вводу (`-0.22/с`) и возвратом при простое (`+dt/7`).

---

## 5. Доступность каруселей главной и мобильной шторки (PageSpeed / Lighthouse)

1. **Скрытые слайды через `inert`, не `aria-hidden`:** В 3-слотовом треке [HomeBreedSlideTrack.tsx](../../../frontend/src/pages/Home/components/HomeBreedSlideTrack.tsx) слоты `prev` и `next` помечаются атрибутом `inert` (вместо `aria-hidden="true"`), чтобы исключить фокусируемые ссылки из дерева доступности и убрать ошибки `aria-hidden-focus` / Agentic Browsing.
2. **Семантика диалоговой шторки:** `#mobile-drawer` с `role="dialog"` в [NavMobile.tsx](../../../frontend/src/components/nav/NavMobile.tsx) рендерится как `<div>` (не `<aside>`), а `drawerRef` в [useInteractiveDrawer.ts](../../../frontend/src/hooks/useInteractiveDrawer.ts) типизирован как `HTMLDivElement`.
3. **Размер точек пагинации (`target-size`):** В [HomeBreedCarouselPager.tsx](../../../frontend/src/pages/Home/components/HomeBreedCarouselPager.tsx) слот `DOT_SLOT_WIDTH_PX = 24` (`24×32` px для всех кнопок-точек, удовлетворяет WCAG 2.2 AA `≥ 24×24`).
4. **Различимые `aria-label` ссылок пород:** Во всех 5 каруселях главной (`SeasonCompetitionsCarousel`, `SeasonRacingCarousel`, `SeasonDoninoSpeedCarousel`, `SeasonDoninoCoursingCarousel`, `SeasonShowsCarousel`) ссылки с коротким видимым именем породы задают уникальный `aria-label` с дисциплиной и видимым названием (правило WCAG 2.5.3 / `identical-links-same-purpose`).
