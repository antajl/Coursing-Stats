import type { TrackerWorkerEnv } from './types';
import type { KVNamespace as BotKVNamespace } from '../handlers/context';
import { getTrackerUser, saveTrackerUser, createDefaultTrackerUser } from './storage';
import { fetchRkfApplications, validateRkfToken } from './rkfApi';
import { decryptTrackerSecret, encryptTrackerSecret } from './crypto';
import { getLiveTrackerCompetitionsMeta } from './competitions';
import { hashRkfToken, pushUserToCloudSync } from './cloudSync';

const PUBLIC_COMPETITIONS_CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept',
  'Content-Type': 'application/json',
};

const ALLOWED_CORS_ORIGINS = new Set([
  'https://coursing-stats.ru',
  'https://www.coursing-stats.ru',
  'chrome-extension://aogffckhjlajjplpoehclmijjjnacjjl',
  'http://localhost:5173',
  'http://localhost:4173',
  'http://localhost:4200',
  'http://127.0.0.1:4200',
]);

function resolveCorsHeaders(request: Request, env: TrackerWorkerEnv): Record<string, string> {
  const origin = request.headers.get('Origin') || '';
  const extra = (env.ALLOWED_EXTENSION_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const allowed = ALLOWED_CORS_ORIGINS.has(origin) || extra.includes(origin);
  return {
    'Access-Control-Allow-Origin': allowed ? origin : 'https://coursing-stats.ru',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Telegram-Init-Data',
    'Content-Type': 'application/json',
    Vary: 'Origin',
  };
}

function jsonResp(payload: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(payload), { status, headers });
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!;
  return diff === 0;
}

export async function verifyTelegramWebAppUserId(initData: string, botToken: string): Promise<number | null> {
  if (!initData || !botToken) return null;
  const params = new URLSearchParams(initData);
  const hashHex = params.get('hash');
  if (!hashHex || !/^[0-9a-f]{64}$/i.test(hashHex)) return null;
  const authDate = Number(params.get('auth_date') || 0);
  if (!authDate || Math.abs(Math.floor(Date.now() / 1000) - authDate) > 86400) return null;

  const entries: string[] = [];
  params.forEach((value, key) => { if (key !== 'hash') entries.push(`${key}=${value}`); });
  entries.sort();

  const enc = new TextEncoder();
  const webAppKey = await crypto.subtle.importKey('raw', enc.encode('WebAppData'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const secretBytes = await crypto.subtle.sign('HMAC', webAppKey, enc.encode(botToken));
  const hmacKey = await crypto.subtle.importKey('raw', secretBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', hmacKey, enc.encode(entries.join('\n'))));
  const expected = new Uint8Array(hashHex.match(/.{2}/g)!.map((h) => parseInt(h, 16)));
  if (!constantTimeEqual(sig, expected)) return null;
  try {
    const u = JSON.parse(params.get('user') || '{}');
    return typeof u.id === 'number' && u.id > 0 ? u.id : null;
  } catch {
    return null;
  }
}

export async function resolveEncryptedTicket(
  kv: BotKVNamespace,
  ticketId: string,
  encSecret?: string,
): Promise<string | undefined> {
  const cleanId = ticketId.replace(/^tk_/, '');
  const raw = await kv.get(`trk:ticket:${cleanId}`);
  if (raw) {
    await kv.delete(`trk:ticket:${cleanId}`);
    try {
      const parsed = JSON.parse(raw) as { token?: string };
      return parsed.token ? await decryptTrackerSecret(parsed.token, encSecret) : undefined;
    } catch {
      return undefined;
    }
  }
  const pairRaw = await kv.get(`pair:ticket:tk_${cleanId}`);
  if (pairRaw) {
    await kv.delete(`pair:ticket:tk_${cleanId}`);
    return decryptTrackerSecret(pairRaw, encSecret);
  }
  return undefined;
}

const authRateBuckets = new Map<string, { count: number; resetAt: number }>();

async function checkAuthIpRateLimit(request: Request, bucket: string, limit: number, kv?: BotKVNamespace): Promise<boolean> {
  const ip = request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() || 'unknown';
  const now = Date.now();
  const key = `${bucket}:${ip}`;
  if (authRateBuckets.size > 2000) {
    for (const [k, v] of authRateBuckets.entries()) if (now > v.resetAt) authRateBuckets.delete(k);
  }
  const mem = authRateBuckets.get(key);
  if (mem && now <= mem.resetAt && mem.count >= limit) return false;
  if (kv) {
    try {
      const windowKey = `rl:${bucket}:${ip}:${Math.floor(now / 60000)}`;
      const count = (parseInt((await kv.get(windowKey)) || '0', 10) || 0) + 1;
      await kv.put(windowKey, String(count), { expirationTtl: 120 });
      authRateBuckets.set(key, { count, resetAt: now + 60000 });
      return count <= limit;
    } catch {
      // Fallback to in-memory limiter
    }
  }
  if (!mem || now > mem.resetAt) {
    authRateBuckets.set(key, { count: 1, resetAt: now + 60000 });
    return true;
  }
  mem.count++;
  return mem.count <= limit;
}

function extractBearerToken(request: Request): string {
  const auth = request.headers.get('Authorization') || '';
  return auth.replace(/^Bearer\s+/i, '').trim();
}

export async function handleTrackerHttpRequest(
  request: Request,
  env: TrackerWorkerEnv,
  botUsername = env.BOT_USERNAME || 'coursing_stats_bot',
): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/api/')) return null;

  const isCompetitions = url.pathname === '/api/competitions';
  const cors = isCompetitions ? PUBLIC_COMPETITIONS_CORS : resolveCorsHeaders(request, env);
  if (request.method === 'OPTIONS') return new Response(null, { headers: cors });

  const kv = env.TRACKER_KV || env.CACHE;

  if (isCompetitions && request.method === 'GET') {
    const data = await getLiveTrackerCompetitionsMeta(kv);
    return jsonResp(
      { ok: true, season: '2026', updatedAt: data.updatedAt, source: data.source, count: data.events.length, events: data.events },
      200,
      { ...cors, 'Cache-Control': 'public, max-age=300' },
    );
  }

  if (url.pathname === '/api/auth/ticket' && request.method === 'POST') {
    if (!(await checkAuthIpRateLimit(request, 'bot-trk-ticket', 15, kv))) {
      return jsonResp({ ok: false, error: 'Too many requests' }, 429, cors);
    }
    try {
      const body = (await request.json()) as { apikey?: string };
      const token = String(body.apikey || '').replace(/^["']|["']$/g, '').replace(/^Bearer\s+/i, '').trim();
      if (!token || token.length < 10) return jsonResp({ ok: false, error: 'Missing apikey' }, 400, cors);
      if (!env.TOKEN_ENC_KEY) return jsonResp({ ok: false, error: 'Server encryption is not configured' }, 500, cors);
      if (!(await validateRkfToken(token))) return jsonResp({ ok: false, error: 'Invalid or expired RKF session' }, 401, cors);

      const ticketId = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
      const encrypted = await encryptTrackerSecret(token, env.TOKEN_ENC_KEY);
      await kv.put(`trk:ticket:${ticketId}`, JSON.stringify({ token: encrypted, createdAt: Date.now() }), { expirationTtl: 600 });
      const ticket = `tk_${ticketId}`;
      return jsonResp({ ok: true, ticket, botUrl: `https://t.me/${botUsername}?start=bind_${ticket}` }, 200, cors);
    } catch {
      return jsonResp({ ok: false, error: 'Bad request' }, 400, cors);
    }
  }

  if (url.pathname === '/api/auth/login' && request.method === 'POST') {
    if (!(await checkAuthIpRateLimit(request, 'bot-trk-login', 10, kv))) {
      return jsonResp({ ok: false, error: 'Too many requests' }, 429, cors);
    }
    try {
      if (!env.TOKEN_ENC_KEY) return jsonResp({ ok: false, error: 'Server encryption is not configured' }, 500, cors);
      const body = (await request.json()) as { email?: string; password?: string };
      if (!body.email || !body.password) return jsonResp({ ok: false, error: 'Email and password required' }, 400, cors);

      const res = await fetch('https://rkf.online/api/Authentication', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Origin: 'https://rkf.online',
          Referer: 'https://rkf.online/login',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
        body: JSON.stringify({ email: body.email.trim(), password: body.password, is_remember_me: true }),
      });
      const json = (await res.json().catch(() => ({}))) as any;
      const token = json?.result?.apikey || json?.apikey || json?.token || json?.access_token || json?.result?.token;
      if (!res.ok || !token) {
        return jsonResp({ ok: false, error: 'Неверный логин или пароль rkf.online' }, res.status >= 500 ? 502 : 401, cors);
      }
      const apikey = String(token);
      const ticketId = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
      const encrypted = await encryptTrackerSecret(apikey, env.TOKEN_ENC_KEY);
      await kv.put(`trk:ticket:${ticketId}`, JSON.stringify({ token: encrypted, createdAt: Date.now() }), { expirationTtl: 600 });
      return jsonResp({ ok: true, apikey, botUrl: `https://t.me/${botUsername}?start=bind_tk_${ticketId}` }, 200, cors);
    } catch {
      return jsonResp({ ok: false, error: 'Auth failed' }, 500, cors);
    }
  }

  // Bearer token auth (Web cabin /tracker/ & Chrome extension)
  const bearerToken = extractBearerToken(request);
  if (bearerToken) {
    if (bearerToken.length < 10) return jsonResp({ ok: false, error: 'Требуется авторизация' }, 401, cors);

    if (url.pathname === '/api/applications' && request.method === 'GET') {
      try {
        const applications = await fetchRkfApplications(bearerToken, []);
        return jsonResp({ ok: true, applications }, 200, cors);
      } catch (err: any) {
        if (err?.message === 'AUTH_EXPIRED') return jsonResp({ ok: false, error: 'AUTH_EXPIRED' }, 401, cors);
        console.error('[api/applications]', err?.message || String(err));
        return jsonResp({ ok: false, error: 'Ошибка загрузки заявок РКФ' }, 502, cors);
      }
    }

    if (url.pathname === '/api/sync' && (request.method === 'GET' || request.method === 'PUT')) {
      if (!(await validateRkfToken(bearerToken))) return jsonResp({ ok: false, error: 'AUTH_EXPIRED' }, 401, cors);
      const key = `sync:${await hashRkfToken(bearerToken)}`;
      if (request.method === 'GET') {
        const raw = await kv.get(key);
        let parsed: Record<string, unknown> = { receivedBarcodes: [], subscribedCompetitions: [] };
        if (raw) { try { parsed = JSON.parse(raw); } catch { /* ignore */ } }
        return jsonResp({ ok: true, ...parsed }, 200, cors);
      }
      const body = (await request.json().catch(() => ({}))) as { receivedBarcodes?: unknown[]; subscribedCompetitions?: unknown[] };
      const payload = {
        receivedBarcodes: Array.isArray(body.receivedBarcodes) ? body.receivedBarcodes.map(String).slice(0, 500) : [],
        subscribedCompetitions: Array.isArray(body.subscribedCompetitions) ? body.subscribedCompetitions.map(String).slice(0, 200) : [],
        updatedAt: new Date().toISOString(),
      };
      await kv.put(key, JSON.stringify(payload));
      return jsonResp({ ok: true, ...payload }, 200, cors);
    }
  }

  // Telegram WebApp initData auth fallback
  const initData = request.headers.get('X-Telegram-Init-Data') || '';
  const verifiedUserId = await verifyTelegramWebAppUserId(initData, env.BOT_TOKEN);
  if (!verifiedUserId) return jsonResp({ ok: false, error: 'Unauthorized WebApp request' }, 401, cors);

  if (url.pathname === '/api/applications' && request.method === 'GET') {
    const user = await getTrackerUser(kv, verifiedUserId, env.TOKEN_ENC_KEY);
    if (!user || !user.rkfToken) return jsonResp({ ok: false, linked: false, applications: [] }, 200, cors);
    try {
      const apps = await fetchRkfApplications(user.rkfToken, user.receivedBarcodes || []);
      return jsonResp({ ok: true, linked: true, applications: apps }, 200, cors);
    } catch (err: any) {
      console.error('[api/applications]', err?.message || String(err));
      return jsonResp({ ok: false, linked: false, error: 'API error' }, 502, cors);
    }
  }

  if (url.pathname === '/api/sync' && request.method === 'POST') {
    const body = (await request.json().catch(() => ({}))) as { receivedBarcodes?: string[] };
    const user = (await getTrackerUser(kv, verifiedUserId, env.TOKEN_ENC_KEY)) || createDefaultTrackerUser(verifiedUserId, verifiedUserId);
    if (Array.isArray(body.receivedBarcodes)) {
      user.receivedBarcodes = body.receivedBarcodes.slice(0, 500).map(String);
      await pushUserToCloudSync(kv, user);
      await saveTrackerUser(kv, user, env.TOKEN_ENC_KEY);
    }
    return jsonResp({ ok: true, receivedBarcodes: user.receivedBarcodes }, 200, cors);
  }

  return jsonResp({ ok: false, error: 'Not found' }, 404, cors);
}
