// Cloudflare Workers entry point for RKF Tracker Bot
import type { Update } from 'grammy/types';
import type { Env } from './types.js';
import { createBot } from './bot.js';
import { runBackgroundPolling } from './services/poller.js';
import { getLiveCompetitions } from './services/calendar-sync.js';
import { handleAuthLogin, handleAuthTicket, handleApplicationsList, handleSyncState } from './worker-auth.js';
import { setTokenEncryptionSecret } from './storage/index.js';
import { privacyPageResponse } from './privacy-page.js';
import { checkIpRateLimit, constantTimeEqual } from './worker-utils.js';

let cachedBot: ReturnType<typeof createBot> | null = null;

const PUBLIC_COMPETITIONS_CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept',
};

function buildCorsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin') || '';
  const extraOrigins = (env.ALLOWED_EXTENSION_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const isAllowed =
    origin === 'https://coursing-stats.ru' ||
    /^https:\/\/([a-z0-9-]+\.)?coursing-stats\.ru$/i.test(origin) ||
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin) ||
    extraOrigins.includes(origin);

  return {
    'Access-Control-Allow-Origin': isAllowed ? origin : 'https://coursing-stats.ru',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Vary': 'Origin',
  };
}

function isAdminAuthorized(request: Request, env: Env): boolean {
  const secret = env.ADMIN_SECRET?.trim();
  if (!secret) return false;
  const authHeader = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '').trim() || '';
  const headerSecret = request.headers.get('X-Admin-Secret')?.trim() || '';
  return (authHeader.length > 0 && constantTimeEqual(authHeader, secret)) ||
    (headerSecret.length > 0 && constantTimeEqual(headerSecret, secret));
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const rawToken = env.BOT_TOKEN || env.TELEGRAM_BOT_TOKEN;
    const token = rawToken ? rawToken.trim() : '';
    const corsHeaders = buildCorsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      const preflightHeaders =
        url.pathname === '/api/competitions' ? PUBLIC_COMPETITIONS_CORS : corsHeaders;
      return new Response(null, { headers: preflightHeaders });
    }

    // Public privacy policy (Chrome Web Store requirement) — must return 200 without JS
    if (url.pathname === '/privacy' || url.pathname === '/privacy/') {
      return privacyPageResponse();
    }

    if (url.pathname === '/api/competitions' && request.method === 'GET') {
      const data = await getLiveCompetitions(env.KV_STORAGE);
      return new Response(
        JSON.stringify({
          ok: true,
          season: '2026',
          updatedAt: data.updatedAt,
          source: data.source,
          count: data.events.length,
          events: data.events,
        }),
        {
          status: 200,
          headers: {
            ...PUBLIC_COMPETITIONS_CORS,
            'content-type': 'application/json',
            'cache-control': 'public, max-age=300',
          },
        },
      );
    }

    if (!token) {
      return new Response('BOT_TOKEN is not configured', { status: 500 });
    }
    setTokenEncryptionSecret(env.TOKEN_ENC_KEY || token);

    // Auth API endpoints for WebApp and Extension
    if (url.pathname === '/api/auth/login' && request.method === 'POST') {
      const allowed = await checkIpRateLimit(request, 'trk-login', 10, 60, env.KV_STORAGE);
      if (!allowed) {
        return new Response(JSON.stringify({ ok: false, error: 'Слишком много попыток. Подождите минуту.' }), {
          status: 429,
          headers: { 'content-type': 'application/json', ...corsHeaders },
        });
      }
      return handleAuthLogin(request, env, corsHeaders);
    }

    if (url.pathname === '/api/auth/ticket' && request.method === 'POST') {
      const allowed = await checkIpRateLimit(request, 'trk-ticket', 15, 60, env.KV_STORAGE);
      if (!allowed) {
        return new Response(JSON.stringify({ ok: false, error: 'Слишком много запросов. Подождите минуту.' }), {
          status: 429,
          headers: { 'content-type': 'application/json', ...corsHeaders },
        });
      }
      return handleAuthTicket(request, env, corsHeaders);
    }

    if (url.pathname === '/api/applications' && request.method === 'GET') {
      return handleApplicationsList(request, corsHeaders);
    }

    if (url.pathname === '/api/sync' && (request.method === 'GET' || request.method === 'PUT')) {
      return handleSyncState(request, env, corsHeaders);
    }

    if (url.pathname === '/health') {
      const botId = token.split(':')[0] || 'none';
      return new Response(JSON.stringify({ status: 'ok', worker: 'coursing-stats-tracker-bot', bot_id: botId }), {
        status: 200,
        headers: { 'content-type': 'application/json' }
      });
    }

    // Admin-only diagnostic & webhook endpoints
    if (url.pathname === '/get-me' || url.pathname === '/webhook-info' || url.pathname === '/set-webhook') {
      if (!isAdminAuthorized(request, env)) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: { 'content-type': 'application/json' }
        });
      }

      if (url.pathname === '/get-me') {
        const meRes = await fetch(`https://api.telegram.org/bot${token}/getMe`);
        const meData = await meRes.text();
        return new Response(meData, {
          status: meRes.status,
          headers: { 'content-type': 'application/json' }
        });
      }

      if (url.pathname === '/webhook-info') {
        const infoRes = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`);
        const infoData = await infoRes.json();
        return new Response(JSON.stringify(infoData), {
          status: 200,
          headers: { 'content-type': 'application/json' }
        });
      }

      // /set-webhook
      const webhookUrl = `${url.origin}/webhook`;
      const webhookPayload: Record<string, unknown> = {
        url: webhookUrl,
        allowed_updates: ['message', 'callback_query'],
        drop_pending_updates: true
      };
      if (env.WEBHOOK_SECRET?.trim()) {
        webhookPayload.secret_token = env.WEBHOOK_SECRET.trim();
      }
      const whRes = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(webhookPayload)
      });
      const whData: any = await whRes.json();

      try {
        await fetch(`https://api.telegram.org/bot${token}/setMyCommands`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            commands: [
              { command: 'start', description: 'Главное меню' },
              { command: 'status', description: 'Статус мониторинга' },
              { command: 'apps', description: 'Список заявок и документов' },
              { command: 'ready', description: 'Готовые к выдаче дипломы' },
              { command: 'competitions', description: 'Отслеживание состязаний' },
              { command: 'track', description: 'Подписаться на состязание' },
              { command: 'auth', description: 'Привязать токен rkf.online' },
              { command: 'logout', description: 'Сбросить авторизацию' },
              { command: 'help', description: 'Справка и инструкция' }
            ]
          })
        });
      } catch (cmdErr) {
        console.error('[set-webhook] Failed to set bot commands:', cmdErr);
      }

      try {
        const webAppUrl = env.WEBAPP_URL || 'https://coursing-stats.ru/tracker/';
        await fetch(`https://api.telegram.org/bot${token}/setChatMenuButton`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            menu_button: {
              type: 'web_app',
              text: 'Кабинет',
              web_app: { url: webAppUrl }
            }
          })
        });
      } catch (menuErr) {
        console.error('[set-webhook] Failed to set menu button:', menuErr);
      }

      return new Response(JSON.stringify(whData), {
        status: whRes.ok ? 200 : 500,
        headers: { 'content-type': 'application/json' }
      });
    }

    // Telegram webhook handler
    if (request.method === 'POST' && (url.pathname === '/webhook' || url.pathname === '/')) {
      const expectedSecret = env.WEBHOOK_SECRET?.trim();
      if (!expectedSecret) {
        return new Response('WEBHOOK_SECRET is not configured', { status: 500 });
      }
      const incomingSecret = request.headers.get('X-Telegram-Bot-Api-Secret-Token') || '';
      if (!incomingSecret || !constantTimeEqual(incomingSecret, expectedSecret)) {
        return new Response('Forbidden', { status: 403 });
      }

      try {
        const update: Update = await request.json();

        if (!cachedBot) {
          cachedBot = createBot(token, env);
          cachedBot.catch((err) => {
            console.error('[bot.catch]', `Update ${err.ctx?.update?.update_id}:`, err.message || String(err.error));
          });
        }

        await cachedBot.handleUpdate(update);
        return new Response('OK', { status: 200 });
      } catch (err: any) {
        console.error('[Webhook error]', err?.message || String(err));
        return new Response(JSON.stringify({ ok: false }), {
          status: 500,
          headers: { 'content-type': 'application/json' }
        });
      }
    }

    return new Response('RKF Tracker Bot Worker is running', { status: 200 });
  },

  // Cloudflare Cron Trigger (Runs periodically)
  async scheduled(_event: any, env: Env): Promise<void> {
    console.log('[Cron] Starting scheduled RKF tracking cycle...');
    try {
      const stats = await runBackgroundPolling(env);
      console.log(`[Cron] Cycle complete. Checked users: ${stats.checkedUsers}, Alerts sent: ${stats.alertsSent}`);
    } catch (err) {
      console.error('[Cron] Poller cycle failure:', err);
    }
  }
};
