import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleTrackerHttpRequest } from './workerAuth';
import { privacyPageResponse } from './privacyPage';
import type { TrackerWorkerEnv } from './types';

function createMemoryKv() {
  const store = new Map<string, string>();
  return {
    store,
    get: async (k: string) => store.get(k) ?? null,
    put: async (k: string, v: string) => { store.set(k, v); },
    delete: async (k: string) => { store.delete(k); },
    list: async () => ({ keys: [], list_complete: true, cursor: '' }),
  };
}

function makeEnv(kv = createMemoryKv()): TrackerWorkerEnv {
  return {
    BOT_TOKEN: '123:test',
    TOKEN_ENC_KEY: 'test-secret-enc-key',
    CACHE: kv as any,
    TRACKER_KV: kv as any,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('tracker unified workerAuth HTTP API', () => {
  it('serves /api/competitions with wildcard CORS and metadata', async () => {
    const req = new Request('https://coursing-stats-bot.antajltube.workers.dev/api/competitions', {
      headers: { Origin: 'https://coursing-stats.ru' },
    });
    const res = await handleTrackerHttpRequest(req, makeEnv());
    expect(res?.status).toBe(200);
    expect(res?.headers.get('Access-Control-Allow-Origin')).toBe('*');
    const json = (await res!.json()) as { ok: boolean; count: number; events: unknown[]; season: string };
    expect(json.ok).toBe(true);
    expect(json.season).toBe('2026');
    expect(json.count).toBeGreaterThan(0);
    expect(json.events.length).toBe(json.count);
  });

  it('allows Chrome Web Store extension origin on /api/sync preflight', async () => {
    const extOrigin = 'chrome-extension://aogffckhjlajjplpoehclmijjjnacjjl';
    const req = new Request('https://coursing-stats-bot.antajltube.workers.dev/api/sync', {
      method: 'OPTIONS',
      headers: { Origin: extOrigin },
    });
    const res = await handleTrackerHttpRequest(req, makeEnv());
    expect(res?.status).toBe(200);
    expect(res?.headers.get('Access-Control-Allow-Origin')).toBe(extOrigin);
    expect(res?.headers.get('Access-Control-Allow-Methods')).toContain('PUT');
    expect(res?.headers.get('Access-Control-Allow-Headers')).toContain('Authorization');
  });

  it('roundtrips Bearer PUT and GET /api/sync using shared sync:<sha256> key', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ result: [] }), { status: 200 })));
    const kv = createMemoryKv();
    const env = makeEnv(kv);

    const putReq = new Request('https://coursing-stats-bot.antajltube.workers.dev/api/sync', {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer valid_rkf_session_token_123',
        'Content-Type': 'application/json',
        Origin: 'https://coursing-stats.ru',
      },
      body: JSON.stringify({
        receivedBarcodes: ['123456'],
        subscribedCompetitions: ['ev_abc'],
      }),
    });
    const putRes = await handleTrackerHttpRequest(putReq, env);
    expect(putRes?.status).toBe(200);
    expect(Array.from(kv.store.keys()).some((k) => k.startsWith('sync:'))).toBe(true);

    const getReq = new Request('https://coursing-stats-bot.antajltube.workers.dev/api/sync', {
      method: 'GET',
      headers: { Authorization: 'Bearer valid_rkf_session_token_123' },
    });
    const getRes = await handleTrackerHttpRequest(getReq, env);
    expect(getRes?.status).toBe(200);
    const data = (await getRes!.json()) as { ok: boolean; receivedBarcodes: string[]; subscribedCompetitions: string[] };
    expect(data.ok).toBe(true);
    expect(data.receivedBarcodes).toEqual(['123456']);
    expect(data.subscribedCompetitions).toEqual(['ev_abc']);
  });

  it('serves Chrome Web Store privacy policy HTML with 200', async () => {
    const res = privacyPageResponse();
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('Политика конфиденциальности');
    expect(html).toContain('coursing_stats_bot');
  });
});
