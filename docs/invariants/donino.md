---
title: Donino Training Ground Invariants
domain: donino
description: Правила тренировочного комплекса Донино: замеры скорости (km/h), coursing 350m (секунды), чемпионаты и синхронизация Google Sheets.
---

# Donino Training Ground Invariants

> Правила тренировочного комплекса Донино: замеры скорости (km/h), coursing 350m (секунды), чемпионаты и синхронизация Google Sheets.  
> Читать вместе с [AGENTS.md](../../AGENTS.md) и [docs/sheets/05-donino.md](../sheets/05-donino.md).

---

## Index

- Donino Championship Carousel & Desktop Invariant (L33-L36)
- Donino Championship Carousel Header Invariant (L37-L40)
- Donino Sheets Pipeline & S3 Sync Invariant (L41-L44)
- Donino Multi-Stage Scoring Integrity (L45-L48)
- Championship Dynamic Counts Contract (L49-L52)
- Donino Cross-Stage Dog Translit Dedupe (L53-L56)
- Electronic timing official roles (L57-L60)
- Club League Columns (L61-L64)
- Breed Hub 3-Discipline Unified Layout & Annual Donino Alignment Invariant (L65-L68)
- Donino Yandex Forms Autofill Extension Invariant (L69-L72)
- Donino Records Row Layout & Sparkline Density Invariant (L73-L76)
- Domain Forbidden Rules (L78-L84)

---

## Invariants & Architectural Rules

### Donino Championship Carousel & Desktop Invariant

В клубном чемпионате Донино (`/donino/championship`, `ChampionshipStandingsTab.tsx`, `useChampionshipCarousel.ts`) карусельный свайп-трек активен строго на мобильных экранах ($< 1024px$). На десктопе ($\ge 1024px$): 1) Внешний контейнер сохраняет `overflow-x-clip` (запрещён `lg:overflow-visible`, приводивший к вываливанию неактивного слайда в левое/правое поле экрана) и `lg:select-auto`; 2) Трек фиксируется строго на `x = 0` (`lg:gap-0 lg:!transform-none lg:animate-none`, `transform: none`); 3) Неактивный слайд скрывается через `lg:hidden` (`sortMode === 'points' ? 'lg:hidden' : ''` для скорости, `sortMode === 'time' ? 'lg:hidden' : ''` для баллов); 4) В `useChampionshipCarousel` анимация приглашения к свайпу `triggerNudge` и таймер первого входа блокируются на десктопе (`window.innerWidth >= 1024`), исключая паразитное подергивание страницы

### Donino Championship Carousel Header Invariant

В шапке рейтинга чемпионата Донино (`ChampionshipStandingsTab.tsx`) мобильные защитные отступы заголовка (`pr-20` на 1-м слайде под кнопку «Баллы» справа, `pl-20` на 2-м слайде под кнопку «Скорость» слева) обязаны строго сбрасываться на десктопе через `sm:px-0` (`sm:pr-0` / `sm:pl-0`), исключая горизонтальный сдвиг заголовка «Сводный рейтинг: по баллам» вправо при переключении слайдов

### Donino Sheets Pipeline & S3 Sync Invariant

В пайплайне экспорта Донино (`export-speed-from-sheets.ts`, `export-coursing-from-sheets.ts`, `fetch-sheet-xlsx.ts`, `excel-date.ts`, `.github/workflows/update-speed-records.yml`): 1) Обязательны защитные пороги записей (sanity guards): $\ge 150$ для скорости и $\ge 180$ для курсинга 350 м, а оба скрипта обязаны завершаться через `process.exit(1)` при ошибке и качать XLSX с таймаутом 30 с и 3 ретраями на 429/5xx; `convertExcelDate` работает строго в UTC (`getUTC*`) и сохраняет ISO `YYYY-MM-DD`; 2) Бега 350 м объединяют две таблицы: архивную (до 01.08.2026) и актуальную с электронным хронометражем (с 09.08.2026); 3) В кроне `update-speed-records.yml` после коммита изменений обязательны `concurrency` (`cancel-in-progress: false`), `yarn install --frozen-lockfile`, тест `donino-records.test.ts` до коммита, `git pull --rebase origin main` перед `git push` и 3 ретрая прямой синхронизации в S3 (`aws s3 cp data/v1/donino/`)

### Donino Multi-Stage Scoring Integrity

В клубных чемпионатах скрипт `fetch-donino-championship-sheet.ts` обязан считывать как сводный лист «Рейтинг», так и все отдельные листы этапов (I, II, III). При расхождениях между ручными цифрами сводного листа и листами этапов приоритет отдаётся проверенной математике этапа (место + бонусы). Бонусы за рекорд именуются строго «Рекорд клубного чемпионата» / «Рекорд клубной серии» (не «Рекорд трассы»)

### Championship Dynamic Counts Contract

В `frontend/src/pages/DoninoChampionship/ChampionshipStandingsTab.tsx` объект счетчиков `dynamicLeagueCounts` обязан предоставлять поле `total: breedAndSearchFiltered.length` (наряду с `all`), исключая появление ошибки `Всего: undefined собак`

### Donino Cross-Stage Dog Translit Dedupe

В клубных чемпионатах и сериях турниров Донино (`championship.json`) собаки, зарегистрированные на разных этапах под латиницей и кириллицей (например, `VIRNA` на I этапе и `ВИРНА` на III этапе), обязаны дедуплицироваться в единый канонический профиль (`dog_id`) внутри одной породы через транслитерацию, предотвращая завышение числа уникальных участников (91 собака в 2026 году: 25 Абсолют, 37 Чемпионов, 19 Прогресс, 10 Юниоры) и искажение статистики лиг

### Electronic timing official roles

В соревнованиях с электронным хронометражем и фотофинишем (рейсинг, клубные чемпионаты Донино) руководитель серии («Руководитель серии: Манухин М.А.») не является судьей субъективной оценки: поле `judges` состязания устанавливается в `null`, исключая загрязнение судейской статистики и рейтингов строгости

### Club League Columns

В клубных чемпионатах с системой лиг («Прогресс», «Чемпионы», «Абсолют») в протоколах и таблицах результатов столбцы именуются «Лига» и «Переход в лигу» (вместо нерелевантных «СС» и «Титул»). В колонке «Переход в лигу» запрещено вставлять декоративные стрелки `→` (переносятся на новую строку); выводится чистый текст лиг («Чемпионов», «Прогресс», «Абсолют») строго по первоисточнику

### Breed Hub 3-Discipline Unified Layout & Annual Donino Alignment Invariant

В хабах пород (страница `/breed/:slug`, компонент `BreedHubColumns.tsx`) Зал славы структурируется строго в единый монолитный блок из трёх синхронных колонок («Курсинг по годам», «Рейсинг по годам», «Донино по годам») с общей рамкой и сквозными горизонтальными разделительными линиями через все три колонки. 1) В Донино результаты агрегируются по годам (`computeDoninoAnnualLeaders`): совмещаются радарные замеры скорости на прямой и забеги 350 м (пересчёт в км/ч: $350 / t \times 3.6$), выявляя пикового лидера породы каждого сезона (2026, 2025). Для сезонов без зафиксированных стартов (2024..2015 в Донино, 2021, 2016, 2015 в рейсинге) выводится приглушённый прочерк «—» с годом, обеспечивая идеальное построчное выравнивание год-к-году; 2) Все три колонки имеют идентичные размеры ячеек (`px-3 py-2`, `min-h-[52px]`), типографику, ховер строки и ссылки: год ведёт в соответствующий сезон рейтинга состязаний или полигона (`/speed-records/2026/?breed=...`), а кличка — в профиль собаки; 3) На мобильных устройствах ($<1024$px) дисциплины переключаются компактным переключателем табов со свайп-жестами

### Donino Yandex Forms Autofill Extension Invariant

Локальное браузерное расширение `apps/donino-autofill/` (Manifest V3, дизайн Old Money без системных `<select>` и эмодзи) отделено от `apps/rkf-tracker/extension/` и предназначено для однократного автозаполнения форм записи на тренировки в Донино (`forms.yandex.ru` / `forms.yandex.com`). 1) Поиск полей выполняется по текстовым заголовкам вопросов (`form-filler.js`), что делает скрипт независимым от меняющихся еженедельно URL и ID форм; 2) Поле даты рождения (`g-date-date-picker__field`, `input[id^="answer_date_"]`) в Яндекс Формах управляется React-обработчиками Gravity UI и игнорирует ввод из изолированного мира content script — его заполнение выполняется через `date-bridge.js` (`"world": "MAIN"` в `manifest.json`), вызывающий `__reactProps$` (`onFocus`, `onMouseDown`, `onPaste` / `onKeyDown` + `onBeforeInput`); 3) Переключение профиля собаки не сбрасывает текущие выбранные категорию забега и опцию замера скорости (по умолчанию «Нет»).

### Donino Records Row Layout & Sparkline Density Invariant

В строках рекордов Донино (`/speed-records/`, `DoninoListRecordRow.tsx`, `speedRecordsFilters.ts`, `donino.css`): 1) Тип трассы (`круг` / `прямая`) перенесён в правый блок метрики (`N зам. · ○ круг`), а `DeltaBadge` выводится inline в строке клички после `DogSexIcon` с `RankBadge hideDelta` и `min-h-[44px]`, чтобы бейджи сдвига не увеличивали высоту карточки; 2) Подзаголовок слева строится строго в формате `ДД.ММ.ГГ · короткая порода` (сокращения через `CANDIDATE_BREEDS` / `displayBreed`); 3) При наличии спарклайна (`!compact`) левый блок фиксируется по ширине (`sm:w-[172px] md:w-[182px]`), спарклайн получает предвычисленный `points`, `viewBoxWidth={260}` и `sm:h-9 sm:max-w-[234px]`, а при 4+ точках в `SpeedHistorySparkline.tsx` / `CoursingHistorySparkline.tsx` подписываются только первая, текущая и последняя точки; 4) При выборе года в `speedRecordsFilters.ts` `history` ограничивается забегами выбранного сезона без дублирования `best`, а `filterCoursingRecords` применяет год до поиска и ищет симметрично с замерами (кличка, порода, пол, время `.`/`,`, дата)

---

## Domain Forbidden Rules

- Запрещено смешивать замеры Донино (speed_records, coursing_records 350m) со спортивными соревнованиями (procoursing) или выставками РКФ.
- Запрещено использовать замеры скорости Донино в качестве квалификационных спортивных баллов или титулов.
- Запрещено создавать профили собак Донино без предварительной нормализации кличек и транслитерации через runningdog.ru.
- Запрещено изменять структуру таблиц Донино без обратной совместимости с Google Sheets (update-donino.bat).
