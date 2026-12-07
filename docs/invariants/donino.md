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

- Donino Championship Carousel & Desktop Invariant (L31-L34)
- Donino Championship Carousel Header Invariant (L35-L38)
- Donino Sheets Pipeline & S3 Sync Invariant (L39-L42)
- Donino Multi-Stage Scoring Integrity (L43-L46)
- Championship Dynamic Counts Contract (L47-L50)
- Donino Cross-Stage Dog Translit Dedupe (L51-L54)
- Electronic timing official roles (L55-L58)
- Club League Columns (L59-L62)
- Breed Hub 3-Discipline Unified Layout & Annual Donino Alignment Invariant (L63-L66)
- Donino Yandex Forms Autofill Extension Invariant (L67-L72)
- Domain Forbidden Rules (L73-L79)

---

## Invariants & Architectural Rules

### Donino Championship Carousel & Desktop Invariant

В клубном чемпионате Донино (`/donino/championship`, `ChampionshipStandingsTab.tsx`, `useChampionshipCarousel.ts`) карусельный свайп-трек активен строго на мобильных экранах ($< 1024px$). На десктопе ($\ge 1024px$): 1) Внешний контейнер сохраняет `overflow-x-clip` (запрещён `lg:overflow-visible`, приводивший к вываливанию неактивного слайда в левое/правое поле экрана) и `lg:select-auto`; 2) Трек фиксируется строго на `x = 0` (`lg:gap-0 lg:!transform-none lg:animate-none`, `transform: none`); 3) Неактивный слайд скрывается через `lg:hidden` (`sortMode === 'points' ? 'lg:hidden' : ''` для скорости, `sortMode === 'time' ? 'lg:hidden' : ''` для баллов); 4) В `useChampionshipCarousel` анимация приглашения к свайпу `triggerNudge` и таймер первого входа блокируются на десктопе (`window.innerWidth >= 1024`), исключая паразитное подергивание страницы

### Donino Championship Carousel Header Invariant

В шапке рейтинга чемпионата Донино (`ChampionshipStandingsTab.tsx`) мобильные защитные отступы заголовка (`pr-20` на 1-м слайде под кнопку «Баллы» справа, `pl-20` на 2-м слайде под кнопку «Скорость» слева) обязаны строго сбрасываться на десктопе через `sm:px-0` (`sm:pr-0` / `sm:pl-0`), исключая горизонтальный сдвиг заголовка «Сводный рейтинг: по баллам» вправо при переключении слайдов

### Donino Sheets Pipeline & S3 Sync Invariant

В пайплайне экспорта Донино (`export-speed-from-sheets.ts`, `export-coursing-from-sheets.ts`, `.github/workflows/update-speed-records.yml`): 1) Обязательны защитные пороги записей (sanity guards): $\ge 150$ для скорости и $\ge 180$ для курсинга 350 м, прерывающие экспорт с ошибкой при пустом/поврежденном ответе Google Таблиц; 2) Бега 350 м объединяют две таблицы: архивную (до 01.08.2026) и актуальную с электронным хронометражем (с 09.08.2026); 3) В кроне `update-speed-records.yml` после коммита изменений обязательна прямая синхронизация в S3 (`aws s3 cp data/v1/donino/`), обеспечивая автономное обновление боевого сайта без ожидания основного деплоя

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

---

## Domain Forbidden Rules

- Запрещено смешивать замеры Донино (speed_records, coursing_records 350m) со спортивными соревнованиями (procoursing) или выставками РКФ.
- Запрещено использовать замеры скорости Донино в качестве квалификационных спортивных баллов или титулов.
- Запрещено создавать профили собак Донино без предварительной нормализации кличек и транслитерации через runningdog.ru.
- Запрещено изменять структуру таблиц Донино без обратной совместимости с Google Sheets (update-donino.bat).
