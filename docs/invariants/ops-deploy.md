---
title: Ops, Deploy & Infrastructure Invariants
domain: ops-deploy
description: Правила инфраструктуры: Yandex Object Storage S3, кэширование, пререндер, CI/CD, протокол коммитов без автопуша.
---

# Ops, Deploy & Infrastructure Invariants

> Правила инфраструктуры: Yandex Object Storage S3, кэширование, пререндер, CI/CD, протокол коммитов без автопуша.  
> Читать вместе с [AGENTS.md](../../AGENTS.md) и [docs/sheets/09-ops-deploy.md](../sheets/09-ops-deploy.md).

---

## Index

- Public site (L60-L63)
- Hosting (L64-L67)
- S3 Cache policy (L68-L71)
- Truth (L72-L75)
- CDN packs (L76-L79)
- Pages slim (L80-L83)
- Calendars (L84-L87)
- Turso (L88-L91)
- Legacy scripts & Drafts (L92-L95)
- S3 Asset Compression (L96-L99)
- Incremental SEO Prerender, Loader Decoupling & S3 Cost Guard (L100-L106)
- Package manager (L107-L110)
- Local secrets (L111-L114)
- Bot (L115-L118)
- Local Dev Data Compression Parity (L119-L122)
- S3 Trailing Slash Canonical & Crawl Invariant (L123-L126)
- Static S3 Prerender Hubs & Legacy Redirects Invariant (L127-L130)
- Schema.org Dataset License & Distribution Invariant (L135-L138)
- Unofficial Status & Author Attribution Invariant (L139-L142)
- Modular Sitemap & 10K Chunking Invariant (L143-L146)
- AI Search & GEO Discovery Invariant (L147-L150)
- Canonical Old Money OG Image Invariant (L151-L154)
- Apple Touch Icon & SEO Component Invariants (L155-L161)
- SEO Sitelinks & Hash Anchors (L162-L165)
- SEO & Social Preview Natural Phrasing Invariant (L166-L173)
- Clean Canonical Links & Bot Parity Invariant (L174-L179)
- Frontend Bundle Optimization & Dead Code Invariant (L180-L183)
- UI-First Fast Diagnosis vs Database Dump Probing (L184-L187)
- AI Documentation Tool Bounds & 40 KB File Cap Invariant (L188-L193)
- Pre-Commit Secret Leak Scanner & Credential Guard (L194-L198)
- RKF Tracker & Browser Extension Isolation Invariant (L199-L202)
- Git Ignore & Exclusion Architecture (L203-L209)
- Agent Skills Scoping & Customization Hygiene (L210-L215)
- RKF Tracker Bot Single-Bubble Ergonomics & MenuButton Invariant (L216-L219)
- RKF Tracker Security, Tickets & Cloud Sync Invariants (L220-L223)
- Strict Frontend Build, CI Tests & Unified Bot Tracker Security (L224-L231)
- Monthly S3 Push Cadence, Deploy Billing Guard & Bucket Hygiene (L232-L238)
- Sitemap Redirect-Stub & Soft 404 Guard (L240-L243)
- Hub Prerender Data Parity, Seasonal Isolation & Async Infinite Scroll (L245-L251)
- Unified Apps Directory & CI Path Sync Invariant (L252-L255)
- Token-Efficient UI Verification & E2E Isolation (L256-L259)
- Shows Hub Canonical & Meta Parity Invariant (L261-L265)
- Telegram Bot UX, Routing & Cloud Sync Invariants (L267-L273)
- Domain Forbidden Rules (L275-L285)

---

## Invariants & Architectural Rules

### Public site

JSON from CDN only — **no** Worker/D1 runtime

### Hosting

**Yandex Object Storage** (`deploy.yml` CI sync)

### S3 Cache policy

`/assets/*` 1y immutable, HTML no-cache, `/data/v1/` 1h ([sheet 09](../sheets/09-ops-deploy.md))

### Truth

`data/v1/` in git

### CDN packs

`dog-profiles/pack-*`, show `judge-details/pack-*` ([ADR-014](../decisions/014-cdn-packs-vs-turso.md))

### Pages slim

exclude `dogs/by-id` + bulk exhibitions (`publish-exclude.js`)

### Calendars

ON in `data/v1/ui-flags.json` (competitions + shows)

### Turso

Удален из проекта. Все 56 225 протоколов выставок отдаются статически из Яндекс S3 CDN (`/data/v1/shows/protocols/{id}.json`) в gzip. В `deploy.yml` команда `aws s3 sync data/v1/ ... --delete` обязана содержать `--exclude "shows/protocols/*"`.

### Legacy scripts & Drafts

Одноразовые скрипты состязаний (2021–2022), утилиты Turso и Elo удалены (история в git). Ввод ведется строго через `yarn ingest-competition`.

### S3 Asset Compression

Хэшированные JS/CSS в `/assets/*` предварительно сжимаются gzip level 9 (`yarn compress-assets`) и синхронизируются в S3 с `--content-encoding gzip`.

### Incremental SEO Prerender, Loader Decoupling & S3 Cost Guard

1) **Отвязка ~127 000 entity-страниц от сборки (`/assets/loader.js`) и заморозка оболочки:** Вся SEO-разметка (`<title>`, `<meta description>`, `canonical`, Schema.org JSON-LD, кличка/результаты в `#root`) остается в статическом HTML (`buildEntitySpaShell` в `html-shell.ts`), а хэшированные чанки Vite вынесены в стабильный `/assets/loader.js` (`public, max-age=0, must-revalidate`). Правки React/CSS в `frontend/src/` не меняют HTML-хэши, но любые изменения `frontend/index.html` или `html-shell.ts` инвалидируют все ~127k страниц сразу (запрещено без крайней необходимости и явного `[allow large seo]`).
2) **Инкрементальная хеш-карта (`_seo-state.json.gz`) и fail-closed Cost Guard:** `prerender-pages.ts` + `incremental-state.ts` сравнивают SHA-256 итогового HTML с `_seo-state.json.gz` из S3 (проверяется через `aws s3api head-object`; сбой скачивания прерывает джобу без сброса в `{}`) и формируют точные списки `--hubs-out`, `--delta-out` и `--delete-out`. Перед записью в S3 `S3 Cost Guard` блокирует деплой при `entity_delta > 5000` (тест-контракт: `backend/tests/deploy-cost-guard.test.ts`). При сбое в `s3_apply_delta.py` состояние `_seo-state.json.gz` на S3 не обновляется.
3) **Защита активных вкладок, конкурентности и live smoke check:** В `deploy.yml` включен `concurrency: group: deploy-yandex-s3`, старые корневые чанки `/assets/*.{js,css}` хранятся 7 дней по `LastModified` перед удалением, для ручного аудита есть `dry_run`, а в конце деплоя запускается `yarn run verify-live` (`backend/scripts/ops/verify-live-deploy.ts`) — проверка HTTP 200, `<main>`, `canonical`, `/assets/loader.js` и отсутствия пустого SPA fallback на реальных URL из всех 12 дочерних sitemap (включая Донино, судей, выставки, протоколы и редирект `/procoursing/`). Хаб `/shows/judges/2026/` и `/shows/judges/all/` выгружаются через `--hubs-out` и не классифицируются как entity-страницы.
4) **Паритет числовых ID судей в пререндере:** `prerenderSportJudges` и `prerenderShowJudges` обязаны иметь fallback-резолв `numeric_id` через `resolveSportJudgeNumericId` / `resolveShowJudgeNumericId` (`judgeIdMap.generated.ts`), чтобы пересборка `judges-summary.json` не отрывала пререндер `/judges/:id/` от `sitemap-judges.xml`.

### Package manager

**yarn@1.22.22**

### Local secrets

`.env.ai` (gitignored)

### Bot

Workers + Grammy + KV; aggregates only

### Local Dev Data Compression Parity

В локальном сервере разработки (frontend/vite.config.ts -> serveDataV1) раздача файлов .json из /data/v1/ обязана поддерживать gzip-сжатие при наличии заголовка Accept-Encoding: gzip, обеспечивая паритет скорости передачи данных с продакшн CDN S3 и предотвращая передачу многомегабайтных несжатых файлов через loopback

### S3 Trailing Slash Canonical & Crawl Invariant

На статическом S3 все канонические URL (`<link rel="canonical">`), `BreadcrumbList`, ссылки разделов/хабов и `sitemap*.xml` обязаны содержать замыкающий слэш (`/`), иначе S3 отдаёт `302 Found`. Редиректы со старых путей (`/donino/championship/standings` → `/donino/championship/`, `/donino/championship/analytics` → `/donino/analytics/`, `/donino-championship` → `/donino/championship/`) регистрируются в `AppRoutes.tsx` с `replace`.

### Static S3 Prerender Hubs & Legacy Redirects Invariant

На статическом хостинге Yandex S3 все сезонные хабы (`/shows/judges/${year}/`, `/competitions/judges/${year}/`, `/all/`) и каталог всех пород `/breeds/` обязаны быть включены в `HUB_PAGES` и `STATIC_PAGES`. Все устаревшие адреса и редиректы (`/procoursing`, `/top`, `/top-dogs`, `/judges`, `/breed`, `/shows/champions`, `/coursing-records`, `/donino/records`, `/donino-championship*`, `/calendar/2027`) обязаны пререндериться как физические `index.html` файлы с мета-редиректом и статусом HTTP 200 OK через функцию `prerenderStaticRedirects()`, исключая появление HTTP 404, всплывающих баннеров Wayback Machine и отклонений в Google Search Console

### Schema.org Dataset License & Distribution Invariant

При разметке структурированных данных Schema.org `Dataset` (для базы радарных замеров скорости и спринта 350 м полигона Донино: `doninoDatasetJsonLd()` в `hub-seo.ts` и `doninoDatasetSchema` в `JsonLd.tsx`) строго обязательно наличие поля `license` (URL открытой лицензии `https://creativecommons.org/licenses/by/4.0/`), флага бесплатного доступа `isAccessibleForFree: true`, а также массива `distribution` (`DataDownload` с прямыми ссылками на JSON-файлы датасетов `speed_records.json` и `coursing_records.json`). Это предотвращает предупреждения Google Search Console («Отсутствует поле "license"») и обеспечивает полное соответствие стандартам Google Dataset Search

### Unofficial Status & Author Attribution Invariant

Проект CoursingStats — независимый общественный аналитический архив, не являющийся официальным ресурсом РКФ или бегового клуба в Донино. Строго запрещено позиционировать сайт, Telegram-бота, базу данных, протоколы или рейтинги как «официальные» (запрещены формулировки: «официальный бот», «официальная база», «официальный протокол состязания: ...», «официальный спортивный профиль», «официальные рекорды Донино», «единый всероссийский рейтинг»). Слово «официальный» допустимо исключительно при описании внешних первоисточников и нормативов: правил и регламентов РКФ/FCI, официальных титулов РКФ (CAC, CACL, ЧР, НЧ РК), судейских отчетов и рекордов Книги Гиннесса. В подсказках спортивного рейтинга (`CoursingRatingHint.tsx`) и профилях собак (`DogProfile/index.tsx`) обязательны дисклеймеры о независимом характере данных и неофициальном статусе ресурса

### Modular Sitemap & 10K Chunking Invariant

`sitemap.ts` генерирует модульный индекс `https://coursing-stats.ru/sitemap-index.xml` (12 подкатегорий: `sitemap-main.xml`, `sitemap-events.xml`, `sitemap-protocols.xml`, `sitemap-dogs.xml`, `sitemap-judges.xml`, и выставки `sitemap-shows-*.xml` с чанками до 10 000 URL). В `robots.txt` декларируется только `sitemap-index.xml`. В XML исключены `<priority>` и `<changefreq>`. Для быстрой индексации используется IndexNow (`yarn indexnow`).

### AI Search & GEO Discovery Invariant

Для AI-поиска в `robots.txt` открыты `Google-Extended`, `OAI-SearchBot`, `PerplexityBot`, `Applebot`, `ChatGPT-User`. Для краулеров обучения (`GPTBot`, `ClaudeBot`, `anthropic-ai`, `Applebot-Extended`, `meta-externalagent`) — allowlist хабов, `/breeds/`, `/guide/`, `llms*.txt`, `sitemap-main.xml` + `Disallow: /` (защита S3 GET от 77k+ entity-страниц). В `<head>` подключены `llms.txt` и `llms-full.txt`.

### Canonical Old Money OG Image Invariant

Каноническое OG-изображение для соцсетей и мессенджеров — светлая картина маслом `frontend/public/og-image.png` (1200×630, салюки/афган на фоне холмов). Тёмные плашки удалены. Сброс превью в Google Search Console выполняется через Refresh Outdated Content (вкладка «Изображение»).

### Apple Touch Icon & SEO Component Invariants

1) Иконка для iOS/macOS (`apple-touch-icon.png`, 180×180 px) лежит в `/apple-touch-icon.png` с тегом `<link rel="apple-touch-icon">` в `<head>`.
2) В `frontend/src/components/SEO.tsx` проп `description` опционален; мета-теги рендерятся строго при наличии описания, а утилиты `cleanOgTitle`/`cleanOgDescription` защищены от `undefined`.
3) В SPA `YandexMetrica.tsx` переходы триггерят `ym('hit')` и `gtag('page_view')`.
4) Векторные HTML-протоколы (`export-protocol-vector.ts`) содержат Open Graph теги и Schema.org `SportsEvent`.

### SEO Sitelinks & Hash Anchors

Быстрые ссылки строятся на 3 уровнях: 1) Семантический `<nav aria-label="Разделы платформы">` на главной; 2) Оглавления (`hub-toc`/`guide-toc`) и `<section id="...">` с `<h2>` на ключевых страницах; 3) `<ScrollToHash />` с экспоненциальным backoff до 1.5 с для плавной прокрутки к `#якорям` при Suspense-чанках; 4) Используются `BreadcrumbList`, `hasPart` (`WebPage`/`CollectionPage`) и `manifest.webmanifest`.

### SEO & Social Preview Natural Phrasing Invariant

1) Бренд в Open Graph — строго «Курсинг Статс» (`og:site_name`).
2) `cleanOgTitle` удаляет дубли бренда, а `cleanOgDescription` отсекает повтор имени/породы в начале (`${entity}: `).
3) Склонение числительных строго через `pluralizeRu` («24 участника», «20 забегов», «1 победа (золото)», «8 медалей»).
4) Запрещено слово «старты» (используются «забеги» для собак и «состязания» для турниров).
5) В кличках собак разделитель RU/EN — слэш (`NameRu / NameLat (Порода)`), без двойных скобок.

### Clean Canonical Links & Bot Parity Invariant

1) Все внутренние ссылки в компонентах сайта, пререндере SEO и боте ведут на прямые канонические ссылки активного сезона (`/competitions/ranking/2026/`, `/shows/ranking/2026/`, `/speed-records/2026/`), без устаревших параметров `?tab=`.
2) Завершающий слэш перед query-параметрами обязателен: ссылки с параметрами строятся как `/dog/${id}/?name=...` (не `/dog/${id}?name=...`), предотвращая 301/308 редиректы в Google Search Console.
3) Schema.org для животных: профили собак размечаются строго как `@type: ItemPage` (`mainEntity: Thing`). Разметка собак через `@type: ProfilePage` запрещена стандартами Google Rich Results.

### Frontend Bundle Optimization & Dead Code Invariant

1) Силуэты 64 пород вынесены из JS-бандла в статические файлы `frontend/public/assets/silhouettes/{key}.json` (`compress-dist-assets.cjs` сжимает `dist/assets/silhouettes/*.json` gzip level 9) и лениво подгружаются с модульным кэшем в `DogSilhouettes.tsx` (чанк `DogProfileHeader` ~121 КБ / 33 КБ gzip вместо 4.6 МБ); 2) Имена чанков в `frontend/vite.config.ts` используют чистый контентный хэш (`assets/[name]-[hash].js`, аварийный сброс только через `VITE_FORCE_CACHE_BUST`) без per-build штампов, сохраняя годовой `immutable`-кэш неизменных чанков; 3) Маппинг пород (`breedMapping.ts`) импортирует лёгкий `breed-slugs.ts` вместо `breed-hubs-data.ts`, а `judgeIdMap.generated.ts` изолирован за `JudgeRoutes.tsx`; 4) Метрика (`tag.js`) грузится отложенно с сохранением очереди `window.ym`; 5) Аудит мёртвого кода учитывает `ios-safari-modal-invariants.test.ts`.

### UI-First Fast Diagnosis vs Database Dump Probing

При пользовательских замечаниях о верстке, кривом отображении, лишних элементах или растянутости на страницах (`/dog/:id`, `/shows`, `/competitions`, etc.) агент обязан немедленно начинать диагностику с целевых React-компонентов и стилей (принцип Ponytail / YAGNI). Строго запрещено запускать фоновые скрипты парсинга тяжелых 100+ МБ CDN-шардов или баз данных ради поиска единичных ID без крайней необходимости, предотвращая зависание очереди и блокировку ответа

### AI Documentation Tool Bounds & 40 KB File Cap Invariant

1) **Лимит размера файлов документации:** Все файлы `.md` в папках `docs/` и `.agents/` обязаны иметь размер строго менее 40 КБ (~20 000 символов). Инструмент чтения агентов (`read_file`) имеет жесткий лимит в 46 080 байт; в UTF-8 для кириллицы каждый символ занимает 2 байта, поэтому файлы больше 22 000 символов усекаются, приводя к потере контекста агентом.
2) **Модуляризация скиллов и спецификаций:** Если документ или скилл разрастается сверх 30–35 КБ, детальные спецификации геометрии, CSS-правила или примеры кода обязаны выноситься в подпапку `references/` (по эталону `docs/invariants/references/ui-shell-and-themes.md`), оставляя основной `SKILL.md` компактным (~10–15 КБ).
3) **Строгая доменная изоляция инвариантов:** Все правила в каталоге `docs/invariants/` распределяются строго по 7 специализированным доменным файлам (соревнования, выставки, Донино, судьи, идентичность собак, ops/деплой, UI/дизайн). Запрещено сваливать правила по ключевым словам или раздувать файлы до непригодного для чтения размера.

### Pre-Commit Secret Leak Scanner & Credential Guard

1) **Защита токенов и ключей:** Перед выполнением `git commit` агент обязан проверять `git diff --cached` и `git status` на утечки секретов: Telegram bot token (`bot[0-9]{9}:...`), токены Cloudflare, S3 AWS Access Key/Secret Key, файлы `.env` и локальные дампы авторизации (`apps/rkf-tracker/**/config.json`).
2) **Откат при обнаружении:** При обнаружении учетных данных коммит немедленно блокируется, файл добавляется в `.gitignore` или секреты выносятся в переменные окружения. Запрещено использовать `git add .` без избирательной проверки staged-файлов.

### RKF Tracker & Browser Extension Isolation Invariant

`apps/rkf-tracker/` (extension, bot, web) изолирован от деплоя сайта в S3 (`paths-ignore`), без серверного хранения паролей и с соблюдением Nominative Fair Use РКФ. Подробнее: [references/ops-rkf-tracker.md](references/ops-rkf-tracker.md).

### Git Ignore & Exclusion Architecture

1) **Единый источник правды — `.gitignore`:** Все правила исключения проекта (секреты, переменные окружения, артефакты сборки, локальные дампы данных, кэши компиляторов и IDE) фиксируются исключительно в корневом `.gitignore`.
2) **Изоляция `.git/info/exclude`:** Файл `.git/info/exclude` предназначен строго для локальных персональных оверрайдов на конкретной машине разработчика (личные заметки, ad-hoc скрипты), не подлежащих коммиту. Запрещено дублировать туда общие правила проекта или правила из `.gitignore`, чтобы предотвратить скрытые рассинхронизации и непредсказуемое маскирование файлов.
3) **Защита шаблонов конфигураций:** При игнорировании переменных окружения и локальных настроек (`**/.env*`, `apps/rkf-tracker/**/config.json`) обязательны исключения (`!**/.env.example`, `!apps/bot/.dev.vars.example`, `!apps/rkf-tracker/**/config.example.json`), гарантирующие постоянное нахождение публичных шаблонов в репозитории.
4) **Запрет игнорирования системных файлов:** Запрещено вносить в `.gitignore` отслеживаемые системные файлы и документацию репозитория (включая `AGENTS.md`).

### Agent Skills Scoping & Customization Hygiene

1) **Локальная изоляция проектных скиллов:** Специфичные для сторонних проектов скиллы (например, `roblox-dev`) обязаны храниться локально в целевом каталоге (`<workspace>/.agents/skills/`), а не в глобальном каталоге пользователя (`~/.gemini/config/skills/`). Это гарантирует чистый системный промпт и нулевой расход токенов в несвязанных проектах.
2) **Двухуровневая модель UI-скиллов:** Проектные UI-скиллы (`old-money-design`, `accessibility`, `react-performance`, `react-composition-patterns`) сохраняются модульными с разделением на компактный `SKILL.md` (< 40 КБ) и каталоги углубленных спецификаций (`rules/`, `references/`). Это предотвращает усечение лимитами `read_file` (46 080 байт) и исключает шум в контексте при точечных задачах.
3) **Пошаговая разработка vs Рой (Incremental over Swarm):** Для исследовательских задач и проектирования новых продуктов с нуля (0-to-1) применяется строго последовательная разработка вертикальными слоями одним агентом. Использование параллельных роев (Swarm) запрещено во избежание конфликтов несовместимых веток и рассинхронизации структур данных.

### RKF Tracker Bot Single-Bubble Ergonomics & MenuButton Invariant

Single-Bubble навигация через `ctx.editMessageText()`, `MenuButton` вместо `ReplyKeyboardMarkup` и file-budget `< 250` строк. Подробнее: [references/ops-rkf-tracker.md](references/ops-rkf-tracker.md).

### RKF Tracker Security, Tickets & Cloud Sync Invariants

Одноразовые тикеты `bind_tk_<ticket>`, `escapeHtml()` в расширении, единый часовой крон `calendar:2026:v1` и запрет `.trim()` для паролей. Подробнее: [references/ops-rkf-tracker.md](references/ops-rkf-tracker.md).

### Strict Frontend Build, CI Tests & Unified Bot Tracker Security

1. **Строгий `tsc --noEmit` и CI test gate:** Команда `build` в `frontend/package.json` строго выполняет `tsc --noEmit && vite build`, а `.github/workflows/deploy.yml` ставит зависимости через `--frozen-lockfile` (root + `apps/bot/` + `apps/rkf-tracker/bot/`; `frontend` — workspace) перед `yarn test -- --maxWorkers=2`. Воркфлоу ботов (`deploy-bot.yml`, `deploy-tracker-bot.yml`) используют `sparse-checkout`, `concurrency`, `timeout-minutes: 10`, Node 24 экшены (`checkout@v7`, `setup-node@v7`, `wrangler-action@v4`) и post-deploy проверки `/health`. Тесты обязаны читать канонические данные из `data/v1/` (не из gitignored `frontend/public/data/v1/`), а `loadExhibitionsByYear` (`sitemap.ts`) при отсутствии локальной SQLite `data/local/exhibitions-rkf-archive.sqlite` опирается на закоммиченные `frontend/public/sitemap-shows-*.xml`.
2. **Единый календарь РКФ (`yarn sync-tracker`):** Файл `rkf-competitions-2026.json` синхронизируется во все клиенты (`apps/bot/src/tracker/`, `apps/rkf-tracker/{web,extension,bot}/`) строго через `apps/rkf-tracker/shared/sync-tracker-calendar.cjs`, без унификации визуального дизайна разных платформ (сайт vs расширение).
3. **Безопасность и лимиты объединённого Telegram-бота (`apps/bot/src/tracker/`):** Токены `rkfToken` шифруются в KV алгоритмом AES-GCM (`enc:v1:`), WebApp-авторизация проверяется по HMAC-SHA256, а крон-опрос (`*/15 * * * *`) ограничен round-robin квотой `MAX_RKF_POLLS_PER_CRON = 8` (пакеты по 4).
4. **Стиль маркеров в Telegram-боте:** См. [references/ops-telegram-bot.md](references/ops-telegram-bot.md) (в `@coursing_stats_bot` допустимы сдержанные функциональные UI-эмодзи; сайт, расширение, тесты и коммиты — строго 0 эмодзи).
5. **Очистка наследия Turso и одноразовых скриптов:** Зависимости `@libsql/client`, `@tursodatabase/api`, `turso:*` команды и устаревшие одноразовые скрипты (`backend/scripts/repair/`, `tmp-*`, `check-*`, `test-*.js`) удалены из репозитория.

### Monthly S3 Push Cadence, Deploy Billing Guard & Bucket Hygiene

1. **Ежемесячное накопление крупных обновлений данных (`data/v1/`):** Новые соревнования, выставки РКФ и массовые пересборки индексов копятся локально и пушатся на прод **1 раз в ~28–30 дней**, а ежедневные обновления Донино и плана 2027 идут отдельно через `update-speed-records.yml` (0 ₽). Перед любым `git push origin main`, затрагивающим сайт/данные, агент обязан проверить дату последнего S3-деплоя командой `git log -1 origin/main -- . ':!apps' --format="%ci %h %s"` и при интервале `< 28` дней предупредить пользователя, получив подтверждение (UI-правки или мелкие турниры после внедрения `loader.js` + `_seo-state.json.gz` тратят минимум операций S3).
2. **Нулевой `LIST` по данным, gzip HTML/JSON и S3 Cost Guard:** `deploy.yml` (`timeout-minutes: 30`) игнорирует непродовые пути (`docs/**`, `.agents/**`, `*.md`, `backend/tests/**`, `vitest.config.*`). И инкрементальная, и полная (`full_sync`) заливка `data/v1/` (и крон `update-speed-records.yml` с `public, max-age=3600, must-revalidate`, где сбои синка РКФ не блокируют Донино, но завершают джобу с ошибкой в финальном шаге) идут через `s3_apply_delta.py --gzip-json --archive-cache-control "public, max-age=604800"` (0 вызовов `LIST`, `shows/protocols/` исключены, fail-closed `_data-deploy-sha.txt` и `_frontend-deploy-sha.txt`). Для `/assets/` выполняется один `list-objects-v2 --prefix "assets/"` + `s3_apply_delta.py --precompressed-gzip`; `frontend/public/` и `/protocols/` синкаются только при диффе от `_frontend-deploy-sha.txt`. Некорневые хабы (~345) и ~77.6k entity-страниц (массовые 50k редиректов алиасов отключены через `PRERENDER_ALIASES_MAX=0` при сохранении 37 `id-migrations.json` и всех 56.8k выставок) используют `/assets/loader.js`, трекаются в `_seo-state.json.gz` (fail-closed `head-object`) и заливаются с `--gzip-html` (кроме `UNCOMPRESSED_HTML_KEYS`: `index.html`, `404.html`, `spa-shell/index.html` для защиты S3 `--error-document`) с `public, max-age=3600, stale-while-revalidate=86400` на entity HTML. `S3 Cost Guard` блокирует деплой при `entity_delta > 5000` без `allow_large_seo=true` (только дельта без `--force-entities`), `full_prerender=true` или `[allow large seo]`. `frontend/public/robots.txt` блокирует SEO-скрейперов (`Bytespider`, `AhrefsBot`, `SemrushBot`, `CCBot` и др.), открывает AI-поиск (`Google-Extended`, `OAI-SearchBot`, `PerplexityBot`, `Applebot`, `ChatGPT-User`) и ограничивает AI-краулеров обучения (`GPTBot`, `ClaudeBot` и др.) allowlist-ом хабов, `/breeds/` и `llms*.txt`.
3. **Защита 87 классических выставок и окна сборок в `assets/`:** В `data/v1/shows/exhibitions/` на S3 хранятся 87 файлов из `data/v1/shows/index.json`, которых нет в `shows/protocols/` — при зачистке дублей их удалять запрещено. В `assets/` на S3 удаляются только корневые `assets/*.{js,css}` старше 7 дней, отсутствующие в текущей сборке, не затрагивая `loader.js` и медиапапки (`badges`, `brand`, `errors`, `hero`, `home`, `icons`).
4. **Бесплатный DNS-хостинг (Selectel) вместо Yandex Cloud DNS:** Публичный DNS для `coursing-stats.ru` вынесен в Selectel (`a..d.ns.selectel.ru`, зона в reg.ru), чтобы не платить ~44 ₽/мес за Yandex Cloud DNS (остается только Object Storage ~12–20 ₽/мес и бесплатный Certificate Manager). Корневой `ALIAS` -> `coursing-stats.ru.website.yandexcloud.net.` (TTL 600) скрыт в UI Selectel, но создается нативно через DNS API v2 (`POST /zones/{zone_id}/rrset`, единственное число, с Project IAM-токеном `X-Auth-Token`); статические API-ключи (`X-Token`) работают только в legacy v1. Для автопродления SSL и Search Console обязательны оба `_acme-challenge` / `_acme-challenge.www` `CNAME` (`*.cm.yandexcloud.net.`) и корневой `TXT` (`google-site-verification=...`).

### Sitemap Redirect-Stub & Soft 404 Guard

Запрещено включать в `STATIC_PAGES` (`backend/scripts/build-derived/sitemap.ts`) и файлы `sitemap*.xml` URL-адреса, которые пререндерятся функцией `prerenderStaticRedirects()` (`backend/scripts/seo/prerender-pages.ts`) как заглушки редиректов (например, `/competitions/2027/` -> `/competitions/archive/2027/`). Страницы из Sitemap, отдающие HTTP 200 OK с `<meta name="robots" content="noindex, follow" />` и мгновенным мета-редиректом, классифицируются Google Search Console как «Ложная ошибка 404» (Soft 404). В Sitemap попадают исключительно канонические конечные URL.

### Hub Prerender Data Parity, Seasonal Isolation & Async Infinite Scroll

1. **Реальные таблицы в пререндере хабов:** Ключевые хабы (`/`, `/breeds/`, `/competitions/ranking/*`, `/shows/ranking/*`, `/donino/analytics/`, `/donino/championship/`) обязаны отдавать реальные сводные данные (лидеров, скорости пород, этапы) в статическом HTML (`breeds-seo.ts`, `home-donino-seo.ts`, `hub-seo.ts`) и включать `/breeds/` в сквозную навигацию `HUB_NAV` и `llms*.txt`.
2. **Сезонная изоляция пререндера и `/all/`-метаданных:** Каждый сезонный маршрут (`/competitions/ranking/{year}/`, `/shows/ranking/{year}/`, `/all/`) подгружает собственный индекс года (`top-placement-{year}.json`, `dog-ranking-{year}-page0.json`) без дублирования лидеров 2026 года; React-страницы `Competitions.tsx` и `Shows.tsx` обязаны отдавать «за все годы» для `routeYear === 'all'`.
3. **Async-mount `IntersectionObserver`:** Хуки бесконечного скролла (`useInfiniteScroll.ts`, `useBreedsFilterAndSort.ts`) обязаны включать состояния готовности/пагинации (`hasMore`, `visibleCount`, `loading`) в зависимости эффекта наблюдателя, иначе при начальном скелетоне `loadMoreRef.current === null` подгрузка списка зависает навсегда.
4. **Защита Cost Guard, JSON-LD и S3 root sync:** Нормализация JSON-LD (`data-rh="true"`, чистка `@context` в `@graph`) в `html-shell.ts` применяется только при `isHub: true` (0 дельты на 77.6k entity HTML); `deploy.yml` заливает корневые SEO-файлы (`sitemap*.xml`, `robots.txt`, `llms*.txt`) через `s3_apply_delta.py` с учётом `git diff` и кэшем 1 ч, а `--error-document` указывает строго на `404.html`.

### Unified Apps Directory & CI Path Sync Invariant

Приложения (`apps/bot/`, `apps/rkf-tracker/`, gitignored `apps/donino-autofill/`) изолированы от S3 в `.github/workflows/deploy.yml` через `paths-ignore: - 'apps/**'`. При переносе путей синхронно обновляй `paths-ignore`, шаги `Install dependencies` в `deploy.yml`, `ROOT` в `apps/rkf-tracker/shared/sync-tracker-calendar.cjs` и `backend/scripts/ops/pack-extension.cjs`.

### Token-Efficient UI Verification & E2E Isolation

1) Playwright-спеки именуются строго `*.e2e.ts` (`testMatch: /.*\.e2e\.ts$/` в `playwright.config.ts`), чтобы Vitest не запускал браузерные тесты.
2) `yarn check-page <route>` (`check-page.ts` + `e2e/helpers/pageAudit.ts`) переиспользует `:5173` (или поднимает и гасит Vite), проверяя desktop/mobile, same-origin `4xx/5xx` (игнорируя внешнюю аналитику) и overflow; временные скрины пишутся в `.tmp/ui-verify/` ([ui-verify](../../.agents/skills/ui-verify/SKILL.md)).

### Shows Hub Canonical & Meta Parity Invariant

1) Безгодовые маршруты выставок (`/shows/`, `/shows/ranking/`, `/shows/archive/`, `/shows/judges/`) должны канонизироваться на актуальный сезон (`/shows/<tab>/2026/`) и в `frontend/src/pages/Shows.tsx`, и в `backend/scripts/seo/prerender-pages.ts` (`HUB_CANONICAL_OVERRIDES`), чтобы не создавать каннибализацию.
2) `title`, `description` и `<h1>` в `Shows.tsx` обязаны динамически соответствовать активной вкладке и году и совпадать с `backend/scripts/seo/entities/hub-seo.ts`, чтобы гидратация React не подменяла метаданные пререндера.

### Telegram Bot UX, Routing & Cloud Sync Invariants

См. [references/ops-telegram-bot.md](references/ops-telegram-bot.md) и [references/ops-quality-gates.md](references/ops-quality-gates.md).

---

## Domain Forbidden Rules

- ZERO эмодзи на сайте, в расширении, тестах и git-коммитах (в UI `@coursing_stats_bot` допустимы сдержанные функциональные эмодзи).
- Запрет на авто-push при «лёрн и коммит» (только локально; push по прямому запросу).
- S3 vs Cloudflare: сайт/данные (`frontend/**`, `data/v1/**`) пушатся раз в ~28–30 дней с проверкой `git log -1 origin/main`; `apps/**` игнорируются S3 (`paths-ignore`) и деплоятся в Workers бесплатно.
- Все `.md` в `docs/` и скиллах — строго < 40 КБ.
- Никаких серверных БД (Turso/D1/Postgres) в проде — только S3 CDN.
- Нет живых HTTP-запросов в юнит-тестах (только фикстуры/моки).
- Нет нежатых gzip-ассетов в `/assets/`.
- Запрещён эпитет «официальный» в отношении CoursingStats, сайта и бота.
- 152-ФЗ / ст. 1259 ГК РФ: клички собак, титулы и результаты состязаний РКФ — публичные спортивные факты, не ПДн владельцев.
