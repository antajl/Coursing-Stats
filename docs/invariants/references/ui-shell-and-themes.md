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
5. **Токены и preload:** Все используемые CSS-переменные (`--page-bg`, `--white`, `--om-500`, `--char-600`, `--char-950`) обязаны быть объявлены в [tokens-zindex.css](../../../frontend/src/styles/tokens-zindex.css). В [index.html](../../../frontend/index.html) не размещать `<link rel="preload">` для hero-фото главной страницы, чтобы не нагружать остальные маршруты.

---

## 2. Липкая шапка (`sticky`) и порталы `backdrop-filter`

1. **`overflow-x: clip` вместо `overflow-x: hidden`:** На `html, body` в [page-shell.css](../../../frontend/src/styles/page-shell.css) строго используется `overflow-x: clip`. Комбинация `overflow-x: hidden; max-width: 100vw;` на обоих элементах превращает `body` в отдельный scroll-контейнер и полностью отключает `position: sticky` у `<Nav />`.
2. **Без конфликта `sticky` + `relative`:** На `<nav className="nav-glass sticky top-0 z-50 print:hidden">` в [Nav.tsx](../../../frontend/src/components/Nav.tsx) и классе `.nav-glass` в [nav.css](../../../frontend/src/styles/nav.css) запрещено дублировать `position: relative` / Tailwind `relative`.
3. **Порталы для `position: fixed` рядом с `.nav-glass`:** Любой `position: fixed` элемент (включая полосу перехвата правого свайпа мобильного меню в [NavMobile.tsx](../../../frontend/src/components/nav/NavMobile.tsx)) обязан рендериться через `createPortal(..., document.body)`, а не внутри `<nav>`. Свойство `backdrop-filter` на `.nav-glass` создаёт новый containing block для `fixed`-потомков и схлопывает их размеры к высоте шапки.

---

## 3. Эталон базовой темы и план сезонного зимнего режима

Этот раздел фиксирует **каноническую базовую (несезонную) тему** после рефакторинга, чтобы при включении и последующем отключении сезонного зимнего режима (весной или в новом чате) можно было без потерь вернуться к исходному состоянию.

### Базовая (несезонная) тема — Canonical Default

| Элемент | Базовое значение | Где задано |
|---|---|---|
| Фон сайта (`--page-bg`) | Ровный тёплый кремовый `#f5f1e8` | [tokens-zindex.css](../../../frontend/src/styles/tokens-zindex.css), [index.html](../../../frontend/index.html) (`html, body` + `theme-color: #F5F1E8`) |
| Шов hero на главной | `#f5f1e8` / `var(--page-bg)` | [Home.tsx](../../../frontend/src/pages/Home.tsx), [home-v2-layout.css](../../../frontend/src/styles/home-v2-layout.css) |
| Шапка `.nav-glass` | `rgba(245, 241, 232, 0.92)` + `blur(14px) saturate(160%)` | [nav.css](../../../frontend/src/styles/nav.css) |
| Акцентная палитра | Тёплый верблюжий (`--camel-*`), кремовый (`--cream-*`), угольный (`--char-*`) | [tokens-zindex.css](../../../frontend/src/styles/tokens-zindex.css) |
| Сезонные эффекты | Отсутствуют (нет частиц, снежных шапок и зимнего тонирования) | — |

### Правило переключения на сезонную зимнюю тему

- Зимнее оформление включается **обратимо** — через единый флаг конфигурации и/или атрибут темы на корневом элементе (например, `data-theme="winter"` на `<html>`), переопределяющий `--page-bg` и связанные поверхностные токены.
- Выключение сезонного флага (возврат к `default`) обязано полностью восстанавливать таблицу базовой темы выше без ручной правки компонентов.
