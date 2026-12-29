# AGENTS.md — AI Agent Entry Point & Invariant Router

> Start here → **[docs/MAP.md](docs/MAP.md)** (task → sheet). Domain rules live in **[docs/invariants/](docs/invariants/)**. Code is the source of truth.

## Quick Links

- [docs/ROADMAP.md](docs/ROADMAP.md) — стратегия и текущий фокус
- [docs/MAP.md](docs/MAP.md) — навигатор задача → шпаргалка (`docs/sheets/00–16`)
- [docs/invariants/](docs/invariants/) — 7 каталогов доменных инвариантов (читай `## Index` сверху → только нужный блок по строкам)
- [docs/GLOSSARY.md](docs/GLOSSARY.md) · [docs/decisions/](docs/decisions/) · `.agents/skills/*/SKILL.md`

## Core Principles

- **ponytail**: простейшее рабочее решение (YAGNI, stdlib first, минимум кода/зависимостей).
- **ui-craft**: чистый крафт без AI-мусора (фиолетовых/неоновых градиентов, glow/blob, случайных отступов, капса, шаблонных бейджей).
- **verification-before-completion**: тесты и сборка обязательны перед отчётом о готовности.
- **incremental-implementation**: тонкие вертикальные слои с верификацией каждого шага.
- **file-budget (< 300 строк)**: при приближении к лимиту декомпозировать на подкомпоненты, `use*`-хуки, утилиты и типы.

## Fundamental Architecture Facts

| Факт | Значение |
|------|----------|
| **Public site** | Чистый статический JSON с CDN — никаких Worker/D1/БД рантаймов на сайте |
| **Hosting & Cache** | **Yandex Object Storage** (`deploy.yml`): `/assets/*` 1y immutable, HTML no-cache, `/data/v1/` 1h ([sheet 09](docs/sheets/09-ops-deploy.md)) |
| **Data Truth** | `data/v1/` в git |
| **Zero Turso** | Turso удалён; 56 225 протоколов выставок отдаются статически gzip с S3 (`/data/v1/shows/protocols/{id}.json`) |
| **CDN packs** | Собаки `dog-profiles/pack-*`, судьи выставок `judge-details/pack-*` ([ADR-014](docs/decisions/014-cdn-packs-vs-turso.md)) |
| **Incremental SEO** | Хабы (~180 стр.) на каждый деплой; ~25k entity HTML отвязаны от чанк-хэшей через `/assets/loader.js` и обновляются дельтой по `_seo-state.json.gz` |
| **Asset Compression** | Хэшированные JS/CSS в `/assets/*` предварительно сжимаются gzip level 9 (`yarn compress-assets`) |
| **Package manager** | Строго **yarn@1.22.22** (не npm, не Yarn v4 PnP) |
| **Calendars** | Включены в `data/v1/ui-flags.json` (competitions + shows) |

## Domain Invariants Router

> При работе с доменом открой только `## Index` нужного файла (первые ~35 строк) и дочитай целевую секцию по номерам строк.

| Домен | Файл | Область |
|-------|------|---------|
| **UI, дизайн** | [docs/invariants/ui-design.md](docs/invariants/ui-design.md) | Old Money, палитра, типографика, FLIP QuickBreedBar, 120 FPS карусели, скролл, touch ≥ 44px |
| **Соревнования** | [docs/invariants/competitions-racing.md](docs/invariants/competitions-racing.md) | Курсинг/рейсинг, попоны (bibs), забеги (не старты), медали, зачет сезона vs CS-v2, титулы |
| **Выставки РКФ** | [docs/invariants/shows-rkf.md](docs/invariants/shows-rkf.md) | 56k протоколов, Главный ринг, PDF, нормализация судей, топ-100 |
| **Донино** | [docs/invariants/donino.md](docs/invariants/donino.md) | Скорость km/h vs 350m, чемпионаты, Google Sheets, runningdog.ru |
| **Судьи** | [docs/invariants/judges.md](docs/invariants/judges.md) | Профили судей, Proper Case, строгость, ленивая отрисовка (chunking 25–30) |
| **Идентичность собак** | [docs/invariants/dogs-identity.md](docs/invariants/dogs-identity.md) | Связи спорт↔выставки (`competition-links.json`), двуязычные клички, дедупликация |
| **Ops, деплой, тесты** | [docs/invariants/ops-deploy.md](docs/invariants/ops-deploy.md) | S3 деплой, кэш, пререндер, Vite dev стриминг, моки в тестах |

## Universal Forbidden Rules

- **ZERO эмодзи** на сайте (`frontend/`), в браузерном расширении, коде сайта, тестах и git-коммитах; в Telegram-боте (`@coursing_stats_bot`) допустимы сдержанные функциональные UI-эмодзи (единый стиль интерфейса), а в `docs/`, `README.md` и GitHub Issues/PR — редкие функциональные маркеры.
- **Нет авто-push:** «лёрн и коммит» делает только локальные коммиты. `git push origin main` — только по отдельному прямому запросу с учётом 28-дневного правила S3.
- **Никаких серверных БД** (Turso, D1, Postgres) в публичном рантайме сайта — только статический CDN.
- **Нет живых HTTP-запросов** в юнит-тестах (только оффлайн-фикстуры или моки).
- **Нет ручного создания собак/протоколов** в обход `yarn ingest-competition`.
- **Нет `Co-Authored-By`** и коммитов от бот-аккаунтов.
- **Нет смешивания доменов:** Донино никогда не попадает в спорт или выставки.
- **Запрещён эпитет «официальный»** в отношении CoursingStats, сайта и бота.

## Critical Commands (PowerShell: разделитель `;`, не `&&`)

```bash
yarn dev                                # Vite dev-сервер :5173
cd frontend; yarn build                 # TypeScript + Vite сборка
yarn check-page <route>                 # Быстрый UI-аудит маршрута (desktop+mobile)
yarn test:fast                          # Быстрые тесты (~3 сек, Vitest)
yarn test                               # Все тесты (~13 сек)
yarn test:e2e                           # E2E smoke-аудит основных страниц (Playwright)
yarn run ingest-competition <draft.json> # Безопасный импорт состязания
yarn export-protocol <eventId> [outDir]  # Векторный HTML/PDF протокол
yarn run build-all-data                 # Полная пересборка индексов и publish-gates
cd apps/bot; yarn test:run; yarn build       # Проверка Telegram-бота
```

## UI & Visual Verification Router (auto-select by task)

> Подробный протокол — [.agents/skills/ui-verify/SKILL.md](.agents/skills/ui-verify/SKILL.md). Выбирай минимальный достаточный уровень, не проси скриншоты у пользователя.

| Тип задачи / жалобы | Инструмент | Расход токенов |
|---|---|---|
| Логика, формулы, данные, бот | `cd frontend; yarn build` + `yarn test:fast` | Минимальный |
| Новая страница, правка вёрстки, mobile, ошибки/404 | `yarn check-page <route>` (сам переиспользует `:5173`) | Очень низкий |
| Отступы, размеры, структура DOM без PNG | `yarn check-page <route> --inspect=".sel" --aria` | Очень низкий |
| Повтор кликов, фильтров, модалок вживую | `agent-browser` (`open` -> `snapshot -i` -> `click` -> `diff snapshot` -> `close`) | Низкий |
| Визуальная оценка дизайна / Old Money | `yarn check-page <route> --shot=".sel"` (обрезанный PNG) | Умеренный |
| Сквозная регрессия перед отчётом | `yarn test:e2e` (`e2e/*.e2e.ts`) | Очень низкий |

**Дизайн-роутер (авто-выбор, максимум 1–2 дизайн-скилла на задачу):**
- **Приоритет:** в `CoursingStats` бренд-контракт задаёт локальный `old-money-design` (`docs/invariants/ui-design.md`, `docs/sheets/14-design-system.md`), а универсальную базу (анти-slop, состояния, адаптив, a11y, анимации, микрокопирайтинг) даёт глобальный `ui-craft`.
- **Оценка вида / полировка:** сначала смотреть глазами (`yarn check-page --shot` или `Chrome DevTools`), затем применять `ui-craft` строго внутри палитры `old-money-design`.
- **`modern-web-guidance`:** только при работе с современными HTML/CSS/DOM API, не на каждую правку стилей.

## Протокол «Лёрн и коммит» (строго локально, без push)

1. **Learn:** извлечь новые правила/решения/фиксы (проблема → решение → файлы) в профильный `docs/invariants/<domain>.md` (и при необходимости `docs/sheets/`). Не раздувать `AGENTS.md` — сюда только глобальные архитектурные изменения.
2. **Verify:** проверить `git status` и `git diff` (без мусора и `console.log`), прогнать `yarn test:fast` (или `yarn test` при правках данных/парсеров).
3. **Atomic Commits:** разбить по `git add <files>` на атомарные Conventional Commits на английском (`feat|fix|docs|refactor|perf|data(<scope>): ...`, lowercase, imperative, без точки, без эмодзи, без союза `and`). Для инвариантов — `docs(learn): ...`. Вывести отчёт о правилах и коммитах.
4. **Push Protocol (только по прямому запросу «пуш» / «git push»):**
   - **Сайт/данные (`frontend/**`, `data/v1/**`, `.github/workflows/deploy.yml`):** правило **1 пуша в ~28–30 дней**. Перед пушем проверить: `git log -1 origin/main -- . ':!apps' --format="%ci %h %s"`. Если прошло `< 28` дней — остановиться, показать дату/срок и пушить только после повторного явного согласия.
   - **Донино и план 2027:** авто-обновление 2 раза в день через `update-speed-records.yml` (точечно ~2–4 файла).
   - **Боты и приложения (`apps/**`):** S3 игнорирует (`paths-ignore`); деплой ботов в Cloudflare Workers бесплатный в любой момент.

## Done When

| Область | Критерий |
|---------|----------|
| **Фронтенд** | `cd frontend; yarn build` без ошибок; при UI/вёрстке — `yarn check-page <route>` |
| **Сайт / данные** | `yarn run build-all-data` + `yarn test:fast` |
| **Бот** | `cd apps/bot; yarn run build` + `yarn test:run` |
| **Парсеры** | `yarn run test-parser-fixtures` |
| **Соревнования** | `backend/tests/competition-integrity.test.ts` (0 дублей, 100% привязка к календарю) |
| **Документация** | Инварианты в `docs/invariants/`, `AGENTS.md` < 12 КБ |
