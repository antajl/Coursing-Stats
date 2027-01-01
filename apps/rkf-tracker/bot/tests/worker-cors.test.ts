import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from '../src/worker.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Tracker compatibility proxy worker', () => {
  it('answers /health locally with proxy status', async () => {
    const req = new Request('https://coursing-stats-tracker-bot.antajltube.workers.dev/health');
    const res = await worker.fetch(req, { UPSTREAM_ORIGIN: 'https://coursing-stats-bot.antajltube.workers.dev' });
    expect(res.status).toBe(200);
    const data = (await res.json()) as { status: string; mode: string; upstream: string };
    expect(data.status).toBe('ok');
    expect(data.mode).toBe('proxy');
    expect(data.upstream).toBe('https://coursing-stats-bot.antajltube.workers.dev');
  });

  it('forwards /api/* and /privacy requests to coursing-stats-bot', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('ok', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const apiReq = new Request('https://coursing-stats-tracker-bot.antajltube.workers.dev/api/competitions?foo=1', {
      headers: { Origin: 'chrome-extension://aogffckhjlajjplpoehclmijjjnacjjl' },
    });
    const apiRes = await worker.fetch(apiReq, { UPSTREAM_ORIGIN: 'https://coursing-stats-bot.antajltube.workers.dev' });
    expect(apiRes.status).toBe(200);
    const forwardedApi = fetchMock.mock.calls[0][0] as Request;
    expect(forwardedApi.url).toBe('https://coursing-stats-bot.antajltube.workers.dev/api/competitions?foo=1');
    expect(forwardedApi.headers.get('Origin')).toBe('chrome-extension://aogffckhjlajjplpoehclmijjjnacjjl');

    const privReq = new Request('https://coursing-stats-tracker-bot.antajltube.workers.dev/privacy');
    const privRes = await worker.fetch(privReq);
    expect(privRes.status).toBe(200);
    const forwardedPriv = fetchMock.mock.calls[1][0] as Request;
    expect(forwardedPriv.url).toBe('https://coursing-stats-bot.antajltube.workers.dev/privacy');
  });
});
