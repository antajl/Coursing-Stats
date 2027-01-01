# Quality Gates, 2027 Rollover & Frontend Cache Invariants

Вынесено для соблюдения лимита `< 40 КБ` в [ops-deploy.md](../ops-deploy.md).

1. **Межсезонье и динамические годы (2027+):**
   - `verify-publish-gates.ts` и `publish-gates.test.ts` требуют непустой `indexes/top-placement-${year}.json` только когда в `data/v1/competitions/${year}/` реально есть файлы результатов (в январе до первых стартов пустой файл — штатное состояние).
   - `ARCHIVE_DATA_RE` (`backend/scripts/ops/s3_apply_delta.py`), сезоны `sitemap.ts`, `build-show-indexes.ts`, `build-breed-calendar-index.ts`, `export-protocols-to-s3.ts`, `enrich-main-ring.ts` и `JsonLd.tsx` вычисляют годы динамически от `currentUtcYear` / наличия данных на диске.
2. **Единый источник исключений S3 и fail-closed гейты:**
   - `backend/scripts/publish/publish-exclude.js` — единственный SSOT (включает `shows/protocols` и `shows/indexes/show-dog-lookup`, НЕ исключает `dog-ranking-2026.json`). `deploy.yml` импортирует `shouldExcludePublishPath` напрямую; `deploy-cost-guard.test.ts` проверяет это контрактом.
   - Пустые `catch {}` в `verify-publish-gates.ts` (`show_ranking_canonical_integrity`) и `backend/parsers/shows/rkf-cert/catalog-dogs.ts` (`parseMainRingItems`) запрещены: гейт падает fail-closed, парсер логирует предупреждение.
   - `compress-dist-assets.cjs` проверяет magic bytes `0x1f 0x8b` перед сжатием (идемпотентность против двойного gzip); `submit-indexnow.ts` завершается с кодом `1`, если все эндпоинты упали.
3. **Изоляция Vitest, офлайн-тесты и кроссплатформенный tooling:**
   - Корневой `vitest.config.ts` исключает `apps/**` и `e2e/**`, чтобы деплой сайта не зависел от `node_modules` ботов.
   - `backend/tests/racing-heats.test.ts` использует оффлайн-фикстуру `Complete_Results_2025-06-08.html` (без live HTTP); `e2e/winter-snow-ledges.e2e.ts` пропускается при отключённой зимней теме (`data-theme !== 'winter'`).
   - В исполняемых скриптах строго `yarn run` (не `npm run`); корневой `package.json` использует кроссплатформенные команды вместо POSIX `grep`/`find`.
4. **Фронтенд кэш, ошибки и dev-сервер:**
   - `frontend/src/lib/staticData/core.ts` (`fetchJson`) выселяет `null`/ошибки и ограничивает `jsonCache` LRU-лимитом 256; внешние дублирующие кэши в `dogs.ts`, `shows/judges.ts`, `shows/ranking.ts` убраны (включая `id-migrations.json` в `AppRoutes.tsx`). `console.debug` в `shows/` закрыты `import.meta.env.DEV`.
   - `reloadOnChunkError.ts` не перезагружает страницу на `/reading ['"]default['"]/i`; `ErrorBoundary.tsx` чистит `sessionStorage` (`cs:error-reload`) и не авто-перезагружает React `#310/#300/#185`; `<AppRoutes />` обёрнут в route-scoped `<ErrorBoundary>` внутри `<main>`; `EventHeader.tsx` парсит `track_schemes` через `try/catch`.
   - `frontend/eslint.config.js` игнорирует `.vite` и `.wrangler`; `frontend/tsconfig.node.json` проверяет `vite.config.ts` и `vite-plugin-*.ts`; `vite-plugin-cloudflared.ts` включается только явно (`TUNNEL=1`); `serveDataV1()` проверяет `path.sep`, ловит битый `decodeURIComponent` и закрывает SQLite при остановке сервера.
5. **Хранение данных в Git, бандл и CSS-каскад (2027-01-01):**
   - `data/v1/shows/indexes/` и `search-shards/` остаются в Git ради дешёвого инкрементального `git diff` деплоя на S3 (удаление из Git грозит лишними PUT-операциями, а `show-dog-lookup` на S3 вообще не заливается). Периодический локальный `git gc` безопасно сжимает `.git` (с `6.82 GB` до `1.65 GB`, `-5.18 GB`).
   - `judgeIdMap.generated.ts` уже выносится Vite в отдельный не-прелоадимый чанк (`dist/index.html` его не грузит); `breedMapping.ts` синхронно импортируется в 88 файлах — не дробить в async ради ~40 КБ gz.
   - `home-v2-panels.css` и `seasonal-winter.css` подключены после `tailwindcss/utilities` и `home-v2-layout.css`, поэтому 172 лишних `!important` убраны — зимняя тема перекрывает базовую через `html[data-theme='winter']` без `!important` (оставлены только 5 осмысленных правил).
