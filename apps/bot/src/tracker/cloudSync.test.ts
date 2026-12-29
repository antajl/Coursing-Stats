import { describe, it, expect, vi } from 'vitest';
import { hashRkfToken, pullCloudSyncIntoUser, pushUserToCloudSync } from './cloudSync';
import { createDefaultTrackerUser } from './storage';
import type { TrackerCompetitionEvent } from './competitions';

function createMemoryKV() {
  const store = new Map<string, string>();
  return {
    store,
    get: vi.fn(async (key: string) => store.get(key) ?? null),
    put: vi.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
    delete: vi.fn(async (key: string) => {
      store.delete(key);
    }),
  };
}

const SAMPLE_EVENTS: TrackerCompetitionEvent[] = [
  {
    id: 'ev_1',
    dateRaw: '10.05.2026',
    discipline: 'Курсинг',
    rank: 'САСТ',
    location: 'Москва',
    club: 'Клуб А',
    status: 'PENDING',
  },
];

describe('tracker cloudSync', () => {
  it('merges bot and cloud state on first link and pushes unified state', async () => {
    const kv = createMemoryKV();
    const token = 'test-token-123456';
    const hash = await hashRkfToken(token);

    await kv.put(
      `sync:${hash}`,
      JSON.stringify({
        receivedBarcodes: ['200'],
        subscribedCompetitions: ['ev_1'],
        updatedAt: '2026-05-01T10:00:00.000Z',
      }),
    );

    const user = createDefaultTrackerUser(1, 1);
    user.rkfToken = token;
    user.receivedBarcodes = ['100'];

    const changed = await pullCloudSyncIntoUser(kv as any, user, SAMPLE_EVENTS, { mergeOnFirstLink: true });
    expect(changed).toBe(true);
    expect(user.receivedBarcodes.sort()).toEqual(['100', '200']);
    expect(user.competitions.map((c) => c.id)).toEqual(['ev_1']);

    await pushUserToCloudSync(kv as any, user);
    const saved = JSON.parse(kv.store.get(`sync:${hash}`)!);
    expect(saved.receivedBarcodes.sort()).toEqual(['100', '200']);
    expect(saved.subscribedCompetitions).toEqual(['ev_1']);
  });

  it('pulls newer cloud updates and skips stale ones', async () => {
    const kv = createMemoryKV();
    const token = 'test-token-abcdef';
    const hash = await hashRkfToken(token);

    const user = createDefaultTrackerUser(2, 2);
    user.rkfToken = token;
    user.cloudSyncedAt = '2026-05-02T12:00:00.000Z';
    user.receivedBarcodes = ['old'];

    await kv.put(
      `sync:${hash}`,
      JSON.stringify({
        receivedBarcodes: ['stale'],
        subscribedCompetitions: [],
        updatedAt: '2026-05-01T12:00:00.000Z',
      }),
    );
    expect(await pullCloudSyncIntoUser(kv as any, user, SAMPLE_EVENTS)).toBe(false);
    expect(user.receivedBarcodes).toEqual(['old']);

    await kv.put(
      `sync:${hash}`,
      JSON.stringify({
        receivedBarcodes: ['new-from-ext'],
        subscribedCompetitions: ['ev_1'],
        updatedAt: '2026-05-03T12:00:00.000Z',
      }),
    );
    expect(await pullCloudSyncIntoUser(kv as any, user, SAMPLE_EVENTS)).toBe(true);
    expect(user.receivedBarcodes).toEqual(['new-from-ext']);
    expect(user.competitions.map((c) => c.id)).toEqual(['ev_1']);
  });
});
