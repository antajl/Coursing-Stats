---
title: Testing
verified: 2026-11-08
---

# 11 — Testing

## Purpose

Что гонять перед merge/deploy по типу задачи.

## Truth table — Done when

| Задача | Критерий |
|--------|----------|
| Site / data | `yarn run build-all-data` OK + `yarn test` |
| Parsers | `yarn run test-parser-fixtures` (+ `test-parser`) |
| Bot | `cd apps/bot; yarn run build` + `cd apps/bot; yarn test:run` |
| Security | `yarn run security:audit` без critical |
| Data integrity | `yarn run data:check` |
| Performance | `yarn run perf:measure` |
| Integrity | `yarn run data:validate` (целостность данных) |
| Publish | `yarn run publish-gates` |

## Key commands / paths

```bash
yarn test                              # vitest backend/tests/
yarn run test-parser-fixtures
yarn run test:e2e                      # playwright
yarn run publish-gates
```

- Fixtures: `backend/tests/fixtures/`
- Data & Judge integrity: `backend/tests/competition-integrity.test.ts` (100% calendar-linked, 0 duplicates), `backend/tests/judge-integrity.test.ts` (summary ↔ details sync)
- SEO & SPA prerender: `backend/tests/prerender-seo.test.ts` (Schema.org ItemPage, ISO-даты, SPA fallback)
- Dedupe: `backend/tests/show-dog-dedupe.test.ts`, `backend/tests/show-judge-name-dedupe.test.ts`
- PDF shows tests: `backend/tests/parse-rkf-certificate-pdf.test.ts`, `show-grades.test.ts`
- Publish slim: `backend/tests/publish-exclude.test.ts`, `backend/tests/cdn-packs.test.ts`, `backend/tests/deploy-cost-guard.test.ts`
- WCAG AA contrast: `backend/tests/wcag-contrast.test.ts` (автотест палитры Old Money)
- CI: static-indexes / publish-gates tests в workflow

## Pitfalls

- Зелёный HTTP 200 на index ≠ non-empty ranking — проверяй payload.
- Менял парсер без fixtures → регрессии на windows-1251/score.
- Bot: typecheck (`build`) важнее «просто deploy».

## See also

[02-data-pipeline](02-data-pipeline.md) · [06-parsers](06-parsers.md) · [telegram-bot](../../.agents/skills/telegram-bot/SKILL.md)
