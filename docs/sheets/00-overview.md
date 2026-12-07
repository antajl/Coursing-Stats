---
title: Overview
verified: 2026-11-08
---

# 00 — Overview

## Purpose

CoursingStats — агрегатор статистики собак: соревнования (procoursing.ru), выставки РКФ, замеры Донино, Telegram-бот. Прод: https://coursing-stats.ru · GitHub: antajl/Coursing-Stats.

## Truth table

| Факт | |
|------|--|
| Публичный сайт | Static React SPA на **Yandex Object Storage** → CDN `/data/v1/*.json` |
| Worker/D1 в prod сайта | **Нет** (чистый статический хостинг без runtime бэкенда) |
| Источник правды данных | `data/v1/` в git |
| Bot | Cloudflare Workers + Grammy + KV |
| Package manager | **yarn@1.22.22** |
| Календари на проде | ON (`data/v1/ui-flags.json`) |
| Turso | Полностью удалён из проекта. Все 56 225 протоколов выставок (2019–2026) отдаются статически из Яндекс S3 CDN (`/data/v1/shows/protocols/{id}.json`) в сжатом виде gzip |
| CDN packs | Профили спорта и судьи выставок — `pack-*.json` ([ADR-014](../decisions/014-cdn-packs-vs-turso.md)) |
| CDN slim | `dogs/by-id` **не** копируется на прод (сайт читает шардированные `indexes/dog-profiles/pack-*.json`) |
| Статус проекта | Неофициальный независимый архив; запрещено называть проект, бота, базу или рейтинги «официальными» |

**Статистика (ориентир 2026-09):** соревнования 161/163 с results / ~2 577 dogs / ~9 104 результатов; выставки ~62k в каталоге; Донино — отдельные JSON.

## Key files

- `AGENTS.md` — короткий entry
- `docs/ROADMAP.md` — дорожная карта и актуальный фокус
- `docs/MAP.md` — роутер
- `frontend/` — SPA (Vite + React 19)
- `backend/` — парсеры, build scripts, генерация индексов
- `apps/bot/` — Telegram worker
- `data/v1/` — JSON канон

## Workflows

```bash
yarn run dev                 # Vite :5173
yarn run build-all-data      # indexes + copy + publish-gates
yarn test                    # backend vitest
cd apps/bot; yarn run build  # перед деплоем бота
```

PowerShell: цепочки через `;`, не `&&`.

## Forbidden (без явного запроса)

- Все породы + архив 2015–2026 в UI
- Смержить medals и CS points; менять CS без `cs-v2` + guide
- Parse Breed Archive PDF (только URL)
- Ребрендить procoursing.ru
- Deploy Worker в CI сайта
- Commit/push без просьбы
- Runtime D1 на проде
- Полная история собаки в боте (только aggregates)
- Эмодзи в UI или документации (стиль Old Money, только векторные Lucide)
- Использовать термин «старты» вместо «забеги»
- Называть проект, бота, базу данных, протоколы или рейтинги сайта «официальными» (проект строго независимый)
- Возвращать рейтинг Elo в UI и пайплайн
- Ссылки на Яндекс Диск для документов (только Google Диск)
- Импорт соревнований вручную в обход `yarn run ingest-competition`

## See also

[01-three-domains](01-three-domains.md) · [02-data-pipeline](02-data-pipeline.md) · [09-ops-deploy](09-ops-deploy.md) · [decisions/](../decisions/)
