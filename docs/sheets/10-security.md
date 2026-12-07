---
title: Security
verified: 2026-11-08
---

# 10 — Security

## Purpose

Секреты, hardening бота и сайта, сканы.

## Truth table

| Область | Практика |
|---------|----------|
| Bot tokens | Cloudflare Workers secrets; never git |
| Local | `.env.ai`, `apps/bot/.dev.vars` — gitignored; **не** коммитить |
| Webhook | secret token validation on **POST** (`X-Telegram-Bot-Api-Secret-Token`) |
| Bot input | sanitize, length limits, format checks |
| Rate limit | ~100 req/min/user (KV) |
| Logging | structured security events (invalid input, rate limit, suspicious) |
| Site | static CDN (Yandex Object Storage); no runtime, read-only |
| Personal data (152-ФЗ) | Клички собак, титулы и результаты состязаний РКФ — публичные спортивные факты (ст. 1259 ГК РФ), не ПДн владельцев |
| Prefer yarn | npm на Windows даёт permission issues |

## Key files / cmds

```bash
yarn run security:scan
yarn audit
cd apps/bot; yarn audit
cd frontend; yarn audit
```

- Bot: `apps/bot/src/worker.ts`, handlers validation

## Pitfalls

- Не логировать токены в debug на проде.
- Не класть secrets в `docs/` или skills.
- Ротация токена — через Cloudflare dashboard, не в репо.

## See also

[08-bot](08-bot.md) · [09-ops-deploy](09-ops-deploy.md) · global skill `security-and-hardening`
