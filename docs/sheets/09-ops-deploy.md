---
title: Operations & Deployment
verified: 2026-11-08
---

# 09 — Operations & Deployment

## Purpose

Инфраструктура, хостинг, пайплайн деплоя сайта и Telegram-бота, управление секретами.

## Truth table

| Область | Реализация |
|---------|------------|
| DNS | **Selectel DNS** (`a..d.ns.selectel.ru`, 0 ₽; ALIAS → бакет S3 через API v2 `/rrset`) |
| Прод сайта | **Yandex Object Storage** (`https://storage.yandexcloud.net`) |
| CDN корень | `https://coursing-stats.ru/data/v1/` |
| Публичный runtime | **Отсутствует** (чистый статический хостинг + CDN JSON, без D1/Workers на проде сайта) |
| Пайплайн деплоя сайта | **GitHub Actions** (`.github/workflows/deploy.yml`) по пушу в `main` |
| Деплой бота | **GitHub Actions** (`deploy-bot.yml` / `deploy-tracker-bot.yml`) по пушу в `apps/**` или вручную (`yarn run deploy`) |
| Cron обновления Донино | `.github/workflows/update-speed-records.yml` (2 раза в день: 05:00 и 17:00 UTC) |
| Локальная разработка | `yarn run dev` → Vite SPA на `http://localhost:5173` |
| Секреты сайта | GitHub Repository Secrets (`AWS_*`, `S3_BUCKET`) |
| Секреты бота | Cloudflare Workers Dashboard / `wrangler secret put` |
| Локальные секреты | `.env.ai` (gitignored) |

---

## Архитектура деплоя

```
[Git Push -> main]
       │
       ▼
GitHub Actions (deploy.yml)
       │
       ├── 1. yarn install --frozen-lockfile (root workspace)
       ├── 2. cd frontend && yarn build  -> frontend/dist/
       ├── 3. python3 backend/scripts/ops/s3_apply_delta.py -> s3://$S3_BUCKET/ (Yandex Object Storage)
       └── 4. If data/v1/ changed:
              s3_apply_delta.py (--gzip-json, filtered via publish-exclude.js) -> s3://$S3_BUCKET/data/v1/
```

---

### Защита от лишних списаний биллинга (Incremental Delta, `/assets/loader.js` & S3 Cost Guard)
В CI-скрипте `deploy.yml` реализован инкрементальный деплой с защитой от массовых PUT-операций:
1. **Отвязка ~25 000 entity-страниц через `/assets/loader.js`:** Хэшированные чанки Vite вынесены в стабильный `/assets/loader.js` (`max-age=0, must-revalidate`). Обычные правки React/CSS меняют только ~180 хабов и новые чанки (~200 PUT, < 0,25 ₽ за деплой); **запрещено** менять `frontend/index.html` или `html-shell.ts` без необходимости (это инвалидирует SHA-256 всех entity-страниц).
2. **Fail-closed `_seo-state.json.gz` и `S3 Cost Guard` (`MAX_SAFE_SEO_DELTA=5000`):** Перед скачиванием `_seo-state.json.gz` проверяется через `aws s3api head-object`, чтобы сбой сети не сбросил кэш хэшей в `{}`. Перед любыми S3 PUT-операциями шаг `S3 Cost Guard` блокирует деплой при `entity_delta > 5000`, если не указан явный флаг `full_prerender: true` (`[allow large seo]` / `[seo full]`). Для аудита без записи в S3 используется `dry_run: true`.
3. **Инкрементальная дельта данных (`_data-deploy-sha.txt` + `publish-exclude.js`):** `data/v1/` заливается через `s3_apply_delta.py` строго по `git diff` с фильтрацией через `shouldExcludePublishPath` из `backend/scripts/publish/publish-exclude.js` (архивный кэш `7d` через динамический `ARCHIVE_DATA_RE` охватывает завершённые годы `< currentUtcYear`, `.woff2`/`.avif` включены в `CONTENT_TYPES`). При `mode=full` список собирается локально через тот же `publish-exclude.js` (исключая `shows/protocols/` и `shows/indexes/show-dog-lookup/`).
4. **Точечный синк Донино (`update-speed-records.yml`):** Заливаются только файлы, фактически изменённые в коммите (`git diff-tree`), без `--recursive`.

---

### Предварительное сжатие ассетов Gzip Level 9 (S3 Native Compression)
Yandex Object Storage (как и любой S3-бакет) **не сжимает статические файлы на лету**.
Без предварительного сжатия браузеры и поисковые аудиторы (Google PageSpeed Insights) скачивают «сырые» файлы: ~205 КБ для `index.css`, ~681 КБ для `index.js` и ~3.8 МБ для всех 116 чанков JS/CSS, что задерживает загрузку на мобильных устройствах.

В пайплайне деплоя внедрено нативное предварительное сжатие:
1. `yarn run compress-assets` (`backend/scripts/ops/compress-dist-assets.cjs`): сжимает все `.js`, `.css` и `silhouettes/**/*.json` файлы в `frontend/dist/assets/` через `zlib.gzipSync(..., { level: 9 })`, уменьшая вес бандла на **73%** (`index.css`: 205 КБ -> 33 КБ, −84%; `index.js`: 681 КБ -> 187 КБ, −73%; все 116 JS/CSS чанков: 3 836 КБ -> 1 018 КБ).
2. `aws s3 sync` заливает CSS-файлы с параметрами:
   `--content-encoding gzip --content-type "text/css; charset=utf-8"`
3. `aws s3 sync` заливает JS-файлы с параметрами:
   `--content-encoding gzip --content-type "application/javascript; charset=utf-8"`
4. В `<head>` входного `frontend/index.html` вшит критический baseline-CSS (фон `#f5f1e8`, системный шрифт и базовые стили `#root > main`), что полностью устраняет вспышку нестилизованного контента (FOUC) и обеспечивает мгновенный First Contentful Paint (FCP) в пределах 250–350 мс.

---

## Политика кэширования (S3 / Yandex Object Storage)

Для идеальных показателей Core Web Vitals и оптимизации трафика деплой `deploy.yml` выставляет строгие заголовки `Cache-Control`:

| Тип ресурса | Путь | Cache-Control | Зачем |
|---|---|---|---|
| Хэшированные чанки JS/CSS | `/assets/*` | `public, max-age=31536000, immutable` | Кэш на 1 год: имена содержат контентный хэш и build-stamp, повторная загрузка исключена |
| Статические медиа | `/assets/hero/*`, баннеры, фавиконки, `/assets/errors/*` | `public, max-age=604800` | Кэш на 1 неделю (нехэшированные имена — без `immutable`; при замене `.png` -> `.webp` синхронно обновлять `verify-live-deploy.ts` и удалять старые ключи с S3 после деплоя) |
| Корневые мета-файлы | `robots.txt`, `llms.txt`, `sitemap*.xml` | `public, max-age=3600, must-revalidate` | Корневые директивы для поисковых краулеров и LLM-агентов (живут в `frontend/public/`) |
| Входные HTML | `index.html`, `404.html` | `public, max-age=0, must-revalidate` | Мгновенное применение новых версий без задержки |
| SPA Fallback | S3 `--error-document 404.html` | — | Отдаёт HTTP 404 с сохранёнными скриптами SPA для клиентского роутинга редких профилей и честного 404 |
| Данные CDN | `/data/v1/*` | `public, max-age=3600, must-revalidate` | Кэш на 1 час для экономии трафика мобильных клиентов |

---

## SPA Роутинг и Fallback на S3 (Yandex Object Storage)

Сайт работает по гибридной схеме (SSG + Client SPA):
1. **SSG (Static Site Generation)**:
   При сборке в CI скрипт `yarn prerender-seo` генерирует готовые статичные файлы `index.html` для хабов, соревнований, Донино, выставок, судей и топ-15 000 самых активных выставочных собак (по числу выставок). На такие запросы S3 отвечает чистым `HTTP 200 OK` с полной микроразметкой и метатегами для роботов Google и Яндекс.
2. **SPA Fallback (Client Hydration)**:
   Для сотен тысяч остальных собак выставок и динамических фильтров физические HTML-файлы на диске отсутствуют. При прямом переходе по ссылке вида `/dog/{id}` из поисковика S3 отдаёт `404.html` через `--error-document 404.html` (с сохранёнными клиентскими скриптами SPA). Браузер запускает React, считывает ID собаки из URL, подгружает CDN-шард (`shows/indexes/dog-details/{000-255}.json`) и мгновенно отображает профиль.
3. **Строгий инвариант**:
   Запрещено вырезать клиентские скрипты из `404.html` — это ломает гидратацию динамических маршрутов (профили редких выставочных собак, фильтры).

## Инварианты SEO и статического хостинга S3

1. **Обязательный завершающий слэш (`/`)**:
   - В статическом веб-хостинге S3 запрос папки без завершающего слэша (например, `/dog/5782` или `/competitions`) отдаёт `302 Found` с редиректом на `/dog/5782/` (и сбрасывает query-параметры `?tab=...`).
   - Все внутренние ссылки (`<Link to="...">`), вызовы `navigate(...)`, `<link rel="canonical">` и теги `<loc>` в sitemap обязаны строго содержать слэш на конце. Несоблюдение приводит к расходу краулингового бюджета на редиректы и тысячам ложных дубликатов в Google Search Console.
2. **Чистые UTF-8 имена папок в S3 (Запрет `encodeURIComponent`)**:
   - Веб-сервер S3/Nginx перед сопоставлением ключа объекта декодирует входящий URI (преобразуя `%D0%91...` обратно в `Богаченко В.В.`).
   - Папки пререндера на диске и ключи в бакете обязаны храниться в нативном UTF-8 (`dist/judges/Богаченко В.В./index.html`). Применение `encodeURIComponent` в именах папок создает литеральные `%`-ключи, которые не находятся сервером и вызывают ошибку `HTTP 404 Not Found`.
3. **Открытый доступ к CDN данным в `robots.txt`**:
   - Краулеры современных поисковых систем (Google WRS) выполняют JavaScript на клиенте и обязаны иметь беспрепятственный доступ к fetch-запросам данных (`/data/v1/...`). Запрет `Disallow: /data/` блокирует гидрацию клиентских страниц и приводит к индексации пустых экранов и статусам «Ложная ошибка 404 (Soft 404)».

---

## Деплой Telegram-бота

Бот хостится на **Cloudflare Workers** (`deploy-bot.yml` / `deploy-tracker-bot.yml` запускаются автоматически при пуше в `apps/**`, сайт на S3 игнорирует `apps/**`):
- Ручной деплой после проверки тестов:

```bash
cd apps/bot
yarn run build       # Проверка типов tsc (обязательно!)
yarn test            # Vitest тесты логики бота
yarn run deploy      # Wrangler deploy в Cloudflare Workers
```

---

## Локальная разработка

```bash
# Установка всех зависимостей
yarn install
cd frontend && yarn install

# Запуск dev-сервера (Vite на порту :5173)
yarn run dev

# Проверка тестов
yarn test

# Полная пересборка индексов данных перед релизом
yarn run build-all-data
```

---

## Управление секретами

| Секрет | Где хранится | Назначение |
|--------|--------------|------------|
| `AWS_ACCESS_KEY_ID` | GitHub Secrets | Ключ доступа к Yandex Object Storage (S3 API) |
| `AWS_SECRET_ACCESS_KEY` | GitHub Secrets | Секретный ключ к Yandex Object Storage |
| `S3_BUCKET` | GitHub Secrets | Имя бакета Yandex Object Storage |
| `TELEGRAM_BOT_TOKEN` | Cloudflare Workers Secrets | Токен Telegram-бота |
| `TELEGRAM_SECRET_TOKEN` | Cloudflare Workers Secrets | Секрет валидации вебхука Telegram |

> [!WARNING]
> Никакие секреты никогда не должны попадать в Git-коммиты, документацию или скиллы. Все локальные файлы с ключами (`.env.ai`, `apps/bot/.dev.vars`) находятся в `.gitignore`.

---

## Мониторинг и проверка доступности

1. **Сайт:** Проверка ответа `https://coursing-stats.ru` и CDN-файлов (например, `https://coursing-stats.ru/data/v1/manifest.json`).
2. **Бот:** Проверка эндпоинта `/health` на воркере Cloudflare.
3. **Логи воркера:** Cloudflare Dashboard → Workers & Pages → `coursing-stats-bot` → Logs.

---

## See also

[AGENTS.md](../../AGENTS.md) · [02-data-pipeline](02-data-pipeline.md) · [telegram-bot](../../.agents/skills/telegram-bot/SKILL.md) · [ops-deploy](../invariants/ops-deploy.md) · [ROADMAP](../ROADMAP.md)
