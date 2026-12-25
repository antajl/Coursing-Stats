---
title: Sport Cumulative Titles & 5-Criteria Coursing Analytics
domain: competitions-racing
description: Точный разбор сертификатов спортивных титулов РКФ (НЧ РК, ПЧ РК, C.I.C.) и каноническая аналитика 5 критериев курсинга.
---

# Sport Cumulative Titles & 5-Criteria Coursing Analytics

> Вынесено из [../competitions-racing.md](../competitions-racing.md) для соблюдения лимита размера файлов (< 40 КБ).

---

### Sport Cumulative Titles, Exact Certificate Tokenization & File Budget

1) **Точный разбор токенов сертификатов (`sportHelpers.ts`):** В расчёте спортивных званий (`sportEvaluator.ts`) запрещено искать `CACL` через `.includes('CACL')`, так как это ложно засчитывает резервные `R.CACL` и породные `CACLBr`. Токены обязаны проверяться точными регексами (`/^CACL$/i`, `/^CACIL$/i`, `/^CACL\s*Br$/i`).
2) **Полный охват схем РКФ (`НЧ РК`, `ПЧ РК`, `C.I.C.`):** Расчёт `НЧ РК` реализует все 6 официальных схем Положения о титулах по состязаниям (п. 3.3.1: `ПКР + ЧРКФ`, `2 × ПКР`, `ПКР + 2 × CACL`, `2 × ЧРКФ`, `ЧРКФ + 2 × CACL`, `5 × CACL` в 5 субъектах РФ у 4 судей). Породный чемпион `ПЧ РК` считается по `3 × CACLBr` у ≥ 2 судей (п. 3.3.2), а прогресс `C.I.C.` — по `2 × CACIL` с проверкой допуска по экстерьеру.
3) **Модульность (`< 300` строк):** Пайплайн `frontend/src/lib/cumulativeTitles.ts` декомпозирован на тематические модули в `frontend/src/lib/cumulativeTitles/` (`types.ts`, `sportHelpers.ts`, `sportEvaluator.ts`, `showHelpers.ts`, `showClubEvaluator.ts`, `showEvaluator.ts`, `supremeEvaluator.ts`, `explanations.ts`, `index.ts`).

### 5-Criteria Coursing Analytics & Protocol Builder Standard

1) **Канонический порядок 5 критериев курсинга (`М, Р, В, П, Э`):** Во всех модулях (`backend/lib/coursing-criteria.ts`, `TableProtocolView.tsx`, `DogCoursingCriteriaSection`, `ProtocolBuilder`) используется единый порядок РКФ/FCI: **М** (Маневренность / `agility`), **Р** (Резвость / `speed`), **В** (Выносливость / `endurance`), **П** (Преследование / `intelligence`), **Э** (Энтузиазм / `enthusiasm`), максимум 20 баллов на критерий.
2) **Агрегация радара курсинга и всесезонный бенчмарк (`coursing-criteria.ts`, `coursingSpeedBenchmark.ts`):** Средние профили в `dog-profiles/pack-*.json` (`coursing_criteria`) строятся из `raw_scores_json.heats` за **все годы** с базовой линией строго в пределах своей канонической породы по принципу leave-one-dog-out (`>= 1` чужой забег для общего зачёта `breed_avg` и `>= 1` чужой последний раунд для `breed_last_avg`, без глобального fallback на «Все породы»). Если собака является единственным представителем породы в курсинге (`breed_avg: null` / `breed_last_avg: null`), радар, шкалы и карточка паспорта отображаются в сольном режиме без пунктирного контура сравнения и колонки дельт. Сравнение скорости бегов в профиле строится по всем годам породы строго на базе `indexes/top-speed-all.json` (без смешивания с Донино), а потолок шкалы `100%` обязан совпадать по метрике с самой полосой (макс. `avg_speed` породы для средней скорости и `best_speed` — только в резервном режиме без `avg_speed`).
3) **Круги в курсинге vs рейсинге (`dog-profiles.ts`):** В курсинге с судейскими оценками по правилам РКФ/FCI максимум 2 круга (`0` стартов с 3 кругами по базе). В рейсинге 3-й круг (финал) присутствует массово (`662` старта), причём `heat.heat_number` хранит сквозной номер забега в протоколе, поэтому круговые средние (`run1_avg_speed`, `run2_avg_speed`, `run3_avg_speed`) в `buildRacingStats` агрегируются строго по позиционному индексу в массиве `parsed.heats`. Для корректного сравнения последнего раунда состязания независимо от 2- или 3-кругового формата в `racing_stats` дополнительно считаются парные `first_avg_speed`, `last_avg_speed` (`parsed.all[0]` vs `parsed.all[parsed.all.length - 1]` на стартах с `>= 2` валидными забегами), `last_heat_max` и породные ориентиры последнего раунда (`breed_last_avg_speed`, `breed_last_max_speed`, `breed_last_peer_count` при наличии `>= 2` других собак породы).
