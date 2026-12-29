import { describe, it, expect } from 'vitest';
import worker from '../src/worker.js';
import type { Env } from '../src/types.js';

const CWS_ORIGIN = 'chrome-extension://aogffckhjlajjplpoehclmijjjnacjjl';
const UNPACKED_ORIGIN = 'chrome-extension://unpackedlocaldevid12345678901234';

function createMockEnv(): Env {
  const mockKv = {
    get: async () => null,
    put: async () => {},
    delete: async () => {},
    list: async () => ({ keys: [], list_complete: true, cacheStatus: null }),
  } as unknown as KVNamespace;

  return {
    KV_STORAGE: mockKv,
    BOT_TOKEN: '123456:test',
    ALLOWED_EXTENSION_ORIGINS: CWS_ORIGIN,
  };
}

describe('Tracker Worker CORS policy', () => {
  it('allows public GET /api/competitions from unpacked extension origin', async () => {
    const req = new Request('https://coursing-stats-tracker-bot.antajltube.workers.dev/api/competitions', {
      method: 'GET',
      headers: { Origin: UNPACKED_ORIGIN },
    });
    const res = await worker.fetch(req, createMockEnv());
    expect(res.status).toBe(200);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');

    const payload = (await res.json()) as { ok: boolean; events: unknown[] };
    expect(payload.ok).toBe(true);
    expect(payload.events.length).toBe(72);
  });

  it('allows public OPTIONS /api/competitions from unpacked extension origin', async () => {
    const req = new Request('https://coursing-stats-tracker-bot.antajltube.workers.dev/api/competitions', {
      method: 'OPTIONS',
      headers: { Origin: UNPACKED_ORIGIN },
    });
    const res = await worker.fetch(req, createMockEnv());
    expect(res.status).toBe(200);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });

  it('keeps OPTIONS /api/auth/ticket strictly restricted for unpacked origin', async () => {
    const req = new Request('https://coursing-stats-tracker-bot.antajltube.workers.dev/api/auth/ticket', {
      method: 'OPTIONS',
      headers: { Origin: UNPACKED_ORIGIN },
    });
    const res = await worker.fetch(req, createMockEnv());
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://coursing-stats.ru');
  });

  it('echoes allowed CWS origin on OPTIONS /api/auth/ticket', async () => {
    const req = new Request('https://coursing-stats-tracker-bot.antajltube.workers.dev/api/auth/ticket', {
      method: 'OPTIONS',
      headers: { Origin: CWS_ORIGIN },
    });
    const res = await worker.fetch(req, createMockEnv());
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(CWS_ORIGIN);
  });
});
