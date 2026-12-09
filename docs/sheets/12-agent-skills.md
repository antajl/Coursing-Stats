---
title: Agent Skills & Rules
verified: 2026-11-08
---

# 12 — Agent Skills & Rules

## Purpose

Как агент выбирает skills/rules для CoursingStats. **Slash-команды пользователю не нужны** — auto-routing по контексту задачи.

## Truth table

| Слой | Где | Когда |
|------|-----|-------|
| Project skills | `.agents/skills/*/SKILL.md` | доменные workflows CoursingStats |
| Global skills | `~/.gemini/config/skills/` / `plugins/` / builtin | инженерные практики (`ponytail`, `verification`) и глобальный дизайн-стек (`impeccable`, `unslop`, `modern-web-guidance`, `chrome-devtools`, `stitch-*`) |
| MCP | `.mcp.json` + `~/.gemini/config/mcp_config.json` | GitHub Copilot, Cloudflare, Google `stitch` MCP |

### Priority

1. Project skills (`.agents/skills/`)
2. Global / builtin skills (`ponytail`, `verification-before-completion`, `incremental-implementation`)

### Project skills (доменные и инженерные навыки)

| Skill | Когда |
|-------|-------|
| `three-domains` | неясный scope / границы спорта, выставок и Донино |
| `competition-ingest` | безопасный ввод соревнований через `yarn ingest-competition` |
| `competitions-domain` | спорт: курсинг, БЗМП, бега, рейтинги, протоколы |
| `shows-domain` | выставки: календарь РКФ, рейтинги собак/судей, протоколы S3/CDN |
| `donino-domain` | Донино: замеры скорости (км/ч) и курсинг 350м (сек) |
| `sport-show-linkage` | связывание идентичности собак спорт ↔ выставки |
| `shows-pdf-pipeline` | пайплайн обработки отчетов и дипломов РКФ в PDF |
| `coursing-stats-dev` | сборка индексов, CDN-only пайплайн, publish-gates |
| `coursing-stats-parsers` | парсеры procoursing.ru (windows-1251, grand_total) |
| `bot-add-handler` | добавление команд и клавиатур в Telegram-бота |
| `bot-deploy` | деплой Telegram-бота в Cloudflare Workers через wrangler |
| `workers-best-practices` | правила разработки и проверки Cloudflare Workers |
| `old-money-design` | дизайн-система Old Money, цвета, типографика, адаптивность, запрет эмодзи |
| `unslop` | очистка AI-мусора в UI, авторская доводка интервалов, типографики и деталей |
| `smart-commit-and-learn` | автономное обучение инвариантам проекта и умные Conventional Commits (без эмодзи) |
| `code-review` | параллельный аудит стандартов и спецификаций изменений |
| `accessibility` | аудит и исправление доступности интерфейса по WCAG 2.2 |
| `react-composition-patterns` | композиция React-компонентов без раздувания boolean-пропов |
| `react-performance` | 70+ правил оптимизации React 19, ререндеров и бандла (Vercel Labs) |
| `responsive-design` | адаптивные сетки, container queries и mobile-first брейкпоинты |
| `systematic-debugging` | научный поиск первопричин багов вместо метода тыка |
| `secret-leak-scanner` | проверка кода и диффов на утечки токенов Telegram, S3 и ключей |
| `hyrum-law-guard` | защита контрактов данных /data/v1/ от поломки фронтенда и бота |
| `dead-code-pruner` | аудит и зачистка неиспользуемых компонентов, экспортов и стилей |
| `markdown-link-integrity-checker` | валидация целостности внутренних ссылок документации docs/ |
| `ui-verify` | экономичная верификация UI, визуальная отладка и E2E (`yarn check-page`, `agent-browser`, Playwright) |

### Global (активируются автоматически)

- `ponytail` — минималистичные решения, YAGNI, стандартная библиотека
- `verification-before-completion` — обязательная проверка тестами перед отчетом о готовности
- `incremental-implementation` — пошаговая разработка тонкими вертикальными слайсами
- `old-money-design` — эстетика Old Money, отсутствие эмодзи, палитра camel/cream, touch targets >= 44px
- `impeccable` — UX-критика, аудит и дизайн-полировка (поверх `old-money-design`, максимум 1–2 дизайн-скилла на задачу)
- `unslop` — очистка шаблонного AI-мусора
- `stitch-design` / `stitch-build` / `stitch-utilities` + `stitch` MCP (`~/.gemini/config/mcp_config.json`) — только для новых экранов и редизайна с нуля
- `modern-web-guidance` — современные HTML/CSS/DOM API (только при реальной необходимости)
- `chrome-devtools` — живая инспекция DOM/CSS/перформанса в браузере
- `smart-commit-and-learn` — автономная фиксация проектных законов (zero-prompt) и атомарные коммиты

## Key files

- `.agents/skills/*/SKILL.md` — 26 проектных скиллов
- `AGENTS.md` — главная точка входа для любого ИИ-агента
- `docs/ROADMAP.md` — дорожная карта развития и актуальный фокус
- `docs/specs/_template.md` — компактный шаблон спеки и pre-implementation чеклист для крупных фич
- `.mcp.json` — конфигурация MCP-серверов (GitHub Copilot, Cloudflare)

## Docs entry

`AGENTS.md` → `docs/ROADMAP.md` (план) / `docs/MAP.md` (навигация) → конкретная шпаргалка.

## Pitfalls

- Не дублировать проектные скиллы в глобальные каталоги.
- Старые артефакты Devin / `.cursor` не использовать как источник правды.
- Запрещено добавлять соревнования вручную в обход `yarn ingest-competition`.

## See also

[00-overview](00-overview.md) · [MAP](../MAP.md) · [ROADMAP](../ROADMAP.md)
