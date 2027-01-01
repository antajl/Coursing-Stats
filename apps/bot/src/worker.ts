import { Bot } from 'grammy';
import type { Update } from '@grammyjs/types';
import { setupHandlers } from './handlers/index';
import { CoursingStatsAPI } from './api';
import { handleTrackerHttpRequest } from './tracker/workerAuth';
import { runTrackerCron } from './tracker/poller';
import { privacyPageResponse } from './tracker/privacyPage';

// Global bot instance to avoid recreation on each request
let globalBot: Bot | null = null;
let globalApi: CoursingStatsAPI | null = null;

export interface Env {
  BOT_TOKEN: string;
  SITE_URL: string;
  WEBHOOK_SECRET: string;
  CACHE: KVNamespace;
  TRACKER_KV?: KVNamespace;
  TOKEN_ENC_KEY?: string;
  ALLOWED_EXTENSION_ORIGINS?: string;
}

// Rate limiting configuration
const RATE_LIMIT_REQUESTS = 100; // requests per minute
const RATE_LIMIT_WINDOW = 60; // seconds

interface RateLimitBucket {
  count: number;
  resetAt: number;
}
const inMemoryRateLimits = new Map<string, RateLimitBucket>();

async function checkRateLimit(userId: string, cache?: KVNamespace): Promise<{ allowed: boolean; remaining: number }> {
  const now = Date.now();

  // Fast in-memory check to reduce KV calls
  if (inMemoryRateLimits.size > 5000) {
    for (const [id, b] of inMemoryRateLimits.entries()) {
      if (now > b.resetAt) inMemoryRateLimits.delete(id);
    }
  }

  const memBucket = inMemoryRateLimits.get(userId);
  if (memBucket && now <= memBucket.resetAt && memBucket.count >= RATE_LIMIT_REQUESTS) {
    return { allowed: false, remaining: 0 };
  }

  if (cache) {
    try {
      const windowKey = `rl:${userId}:${Math.floor(now / 60000)}`;
      const currentCountStr = await cache.get(windowKey);
      const count = (currentCountStr ? parseInt(currentCountStr, 10) : 0) + 1;
      await cache.put(windowKey, String(count), { expirationTtl: 120 });

      // Sync memory
      inMemoryRateLimits.set(userId, { count, resetAt: now + RATE_LIMIT_WINDOW * 1000 });

      if (count > RATE_LIMIT_REQUESTS) {
        return { allowed: false, remaining: 0 };
      }
      return { allowed: true, remaining: Math.max(0, RATE_LIMIT_REQUESTS - count) };
    } catch {
      // Fallback to in-memory on KV error
    }
  }

  if (!memBucket || now > memBucket.resetAt) {
    inMemoryRateLimits.set(userId, { count: 1, resetAt: now + RATE_LIMIT_WINDOW * 1000 });
    return { allowed: true, remaining: RATE_LIMIT_REQUESTS - 1 };
  }

  memBucket.count++;
  if (memBucket.count > RATE_LIMIT_REQUESTS) {
    return { allowed: false, remaining: 0 };
  }

  return { allowed: true, remaining: RATE_LIMIT_REQUESTS - memBucket.count };
}

function constantTimeEqualStr(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) diff |= ab[i]! ^ bb[i]!;
  return diff === 0;
}

function isValidWebhookSecret(request: Request, env: Env): boolean {
  const expected = env.WEBHOOK_SECRET?.trim() || '';
  const header = request.headers.get('X-Telegram-Bot-Api-Secret-Token') || '';
  return Boolean(expected) && Boolean(header) && constantTimeEqualStr(header, expected);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      const url = new URL(request.url);

      if (url.pathname === '/privacy' || url.pathname === '/privacy/') {
        return privacyPageResponse();
      }

      const trackerResponse = await handleTrackerHttpRequest(request, env);
      if (trackerResponse) {
        return trackerResponse;
      }

      // Health check: CDN reachable + KV readable (avoid burning KV write quota)
      if (url.pathname === '/health') {
        const siteUrl = (env.SITE_URL || 'https://coursing-stats.ru').replace(/\/$/, '');
        const checks: { cdn: boolean; kv: boolean; error?: string } = { cdn: false, kv: false };

        try {
          const cdnRes = await fetch(`${siteUrl}/data/v1/manifest.json`, {
            method: 'HEAD',
            headers: { Accept: 'application/json' },
          });
          checks.cdn = cdnRes.ok;
          void cdnRes.body?.cancel();
        } catch (e) {
          console.error('[health] CDN check failed:', e instanceof Error ? e.message : String(e));
          checks.error = 'cdn fetch failed';
        }

        try {
          await env.CACHE.get('health:probe');
          checks.kv = true;
        } catch (e) {
          console.error('[health] KV check failed:', e instanceof Error ? e.message : String(e));
          checks.error = 'kv failed';
        }

        const ok = checks.cdn && checks.kv;
        return new Response(JSON.stringify({ ok, ...checks }), {
          status: ok ? 200 : 503,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      // Set webhook endpoint (header secret only, never query-string)
      if (url.pathname === '/set-webhook') {
        const expected = env.WEBHOOK_SECRET?.trim();
        if (!expected) {
          return new Response('WEBHOOK_SECRET is not configured', { status: 500 });
        }
        const bearer = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '').trim() || '';
        const headerSecret = request.headers.get('X-Admin-Secret')?.trim() || '';
        const provided = headerSecret || bearer;
        if (!provided || !constantTimeEqualStr(provided, expected)) {
          return new Response('Invalid secret', { status: 403 });
        }

        const webhookUrl = `${url.origin}/webhook`;
        const response = await fetch(
          `https://api.telegram.org/bot${env.BOT_TOKEN}/setWebhook`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              url: webhookUrl,
              secret_token: env.WEBHOOK_SECRET,
              allowed_updates: [
                'message',
                'edited_message',
                'callback_query',
                'inline_query',
                'chosen_inline_result',
              ],
            }),
          }
        );
        const result = await response.json() as { ok: boolean; description?: string };

        if (result.ok) {
          // Register Telegram bot commands menu
          try {
            await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/setMyCommands`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                commands: [
                  { command: 'start', description: 'Главное меню' },
                  { command: 'search', description: 'Поиск собаки по кличке' },
                  { command: 'breed', description: 'Поиск собак по породе' },
                  { command: 'ratings', description: 'Рейтинги и топы' },
                  { command: 'archive', description: 'Архив соревнований и выставок' },
                  { command: 'donino', description: 'Рекорды Донино' },
                  { command: 'apps', description: 'Мои заявки и трекер РКФ' },
                  { command: 'favorites', description: 'Избранные собаки' },
                  { command: 'help', description: 'Справка и правила' },
                ],
              }),
            });
          } catch (cmdErr) {
            console.error('[set-webhook] Failed to set commands:', cmdErr);
          }

          return new Response('Webhook and commands set successfully', { status: 200 });
        }
        console.error('[set-webhook] Telegram API error:', result.description);
        return new Response('Failed to set webhook', { status: 500 });
      }

      // Handle webhook
      if (request.method === 'POST' && (url.pathname === '/webhook' || url.pathname === '/')) {
        if (!isValidWebhookSecret(request, env)) {
          return new Response('Unauthorized', { status: 401 });
        }

        const contentLength = Number(request.headers.get('content-length') || 0);
        if (contentLength > 1_048_576) {
          return new Response('Payload Too Large', { status: 413 });
        }

        const body = await request.text();
        if (body.length > 1_048_576) {
          return new Response('Payload Too Large', { status: 413 });
        }

        // Initialize bot and API instances lazily only for webhook traffic
        if (!globalBot || !globalApi) {
          const api = new CoursingStatsAPI(env.CACHE, env.SITE_URL);
          const bot = new Bot(env.BOT_TOKEN);

          bot.catch((err) => {
            console.error(`[bot.catch] Error in update ${err.ctx.update.update_id}:`, err.error);
          });

          await bot.init();
          setupHandlers(bot, api, env.CACHE, env.TOKEN_ENC_KEY, env.TRACKER_KV || env.CACHE);
          globalApi = api;
          globalBot = bot;
        }

        try {
          const update = JSON.parse(body) as Update;

          const userId =
            update.message?.from?.id ||
            update.edited_message?.from?.id ||
            update.callback_query?.from?.id ||
            update.inline_query?.from?.id ||
            update.chosen_inline_result?.from?.id;
          if (userId) {
            const rateLimitResult = await checkRateLimit(userId.toString(), env.CACHE);
            if (!rateLimitResult.allowed) {
              // Always ACK Telegram (avoid retry storm); notify user when possible
              try {
                if (update.callback_query?.id) {
                  await globalBot.api.answerCallbackQuery(update.callback_query.id, {
                    text: 'Слишком много запросов. Подождите минуту.',
                    show_alert: true,
                  });
                } else if (update.message?.chat?.id) {
                  await globalBot.api.sendMessage(
                    update.message.chat.id,
                    'Слишком много запросов. Подождите минуту и попробуйте снова.'
                  );
                }
              } catch {
                // ignore notify failures
              }
              return new Response('OK', { status: 200 });
            }
          }

          await globalBot.handleUpdate(update);
        } catch (error) {
          console.error('Error handling update:', error instanceof Error ? error.message : 'Unknown error');
        }

        return new Response('OK', { status: 200 });
      }

      return new Response('Not found', { status: 404 });
    } catch (error) {
      console.error('[worker] Unhandled error:', error instanceof Error ? error.message : String(error));
      return new Response('Internal Server Error', { status: 500 });
    }
  },

  async scheduled(_event: any, env: Env, ctx: any): Promise<void> {
    ctx.waitUntil(runTrackerCron(env));
  },
};
