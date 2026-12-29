import { describe, it, expect, vi, afterEach } from 'vitest';
import { encryptTrackerSecret, decryptTrackerSecret } from './crypto';
import { detectStatusChanges } from './diffEngine';
import { getLiveTrackerCompetitions, getTrackerDisciplineCounts } from './competitions';
import { determineStatusGroup } from './rkfApi';
import { extractTicketId } from './handlers';
import { resolveEncryptedTicket } from './workerAuth';
import { runTrackerCron } from './poller';
import type { KVNamespace } from '../handlers/context';

function createMemoryKv(initial: Record<string, string> = {}): KVNamespace & { store: Map<string, string> } {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    store,
    get: async (key: string, type?: 'text' | 'json') => {
      const val = store.get(key) ?? null;
      if (val === null) return null;
      return type === 'json' ? JSON.parse(val) : val;
    },
    put: async (key: string, value: string) => {
      store.set(key, value);
    },
    delete: async (key: string) => {
      store.delete(key);
    },
    list: async (opts?: { prefix?: string }) => {
      const prefix = opts?.prefix || '';
      const keys = Array.from(store.keys())
        .filter((k) => k.startsWith(prefix))
        .map((name) => ({ name }));
      return { keys, list_complete: true };
    },
  };
}

describe('bot tracker module', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('encrypts and decrypts RKF tokens with AES-GCM', async () => {
    const token = 'eyJhbGciOiJIUzI1NiJ9.example-payload-data.signature123456';
    const key = 'test-secret-encryption-key-for-unit-tests';
    const encrypted = await encryptTrackerSecret(token, key);
    expect(encrypted.startsWith('enc:v1:')).toBe(true);
    expect(encrypted).not.toContain(token);
    const decrypted = await decryptTrackerSecret(encrypted, key);
    expect(decrypted).toBe(token);
  });

  it('returns plain legacy tokens cleanly on decrypt fallback', async () => {
    const legacy = 'plain-legacy-token-123';
    expect(await decryptTrackerSecret(legacy, 'any-key')).toBe(legacy);
  });

  it('extracts ticket IDs across bind_tk_, tk_, ext_, and bind_ prefixes', () => {
    expect(extractTicketId('bind_tk_abc123')).toBe('abc123');
    expect(extractTicketId('tk_abc123')).toBe('abc123');
    expect(extractTicketId('ext_abc123')).toBe('abc123');
    expect(extractTicketId('bind_abc123')).toBe('abc123');
    expect(extractTicketId('dog_123')).toBeNull();
    expect(extractTicketId('')).toBeNull();
  });

  it('resolves encrypted tickets from both trk:ticket and pair:ticket keys', async () => {
    const key = 'test-enc-key';
    const enc = await encryptTrackerSecret('rkf-secret-token', key);
    const kv = createMemoryKv({
      'trk:ticket:aaa111': JSON.stringify({ token: enc }),
      'pair:ticket:tk_bbb222': enc,
    });

    expect(await resolveEncryptedTicket(kv, 'aaa111', key)).toBe('rkf-secret-token');
    expect(kv.store.has('trk:ticket:aaa111')).toBe(false);

    expect(await resolveEncryptedTicket(kv, 'tk_bbb222', key)).toBe('rkf-secret-token');
    expect(kv.store.has('pair:ticket:tk_bbb222')).toBe(false);
  });

  it('classifies RKF application status groups accurately', () => {
    expect(determineStatusGroup('Передано в производственный департамент')).toBe('active');
    expect(determineStatusGroup('Изготовлен')).toBe('ready');
    expect(determineStatusGroup('Выдан')).toBe('ready');
    expect(determineStatusGroup('Готово к выдаче')).toBe('ready');
    expect(determineStatusGroup('Отклонена')).toBe('rejected');
  });

  it('detects status transitions and ignores received barcodes', () => {
    const changes = detectStatusChanges(
      {
        '1001': { status: 'На проверке', statusGroup: 'active', lastUpdated: '2026-01-01' },
        '1002': { status: 'На проверке', statusGroup: 'active', lastUpdated: '2026-01-01' },
      },
      [
        {
          barcode: '1001',
          dogName: 'Alpha',
          documentName: 'Чемпион РФ',
          pedigreeNumber: 'RKF 1',
          currentStatus: 'Готово к выдаче',
          lastUpdated: '2026-01-02',
          statusGroup: 'ready',
          isReceived: false,
          history: [],
        },
        {
          barcode: '1002',
          dogName: 'Beta',
          documentName: 'ЮЧР',
          pedigreeNumber: 'RKF 2',
          currentStatus: 'Готово к выдаче',
          lastUpdated: '2026-01-02',
          statusGroup: 'ready',
          isReceived: true,
          history: [],
        },
      ],
      ['1002'],
    );
    expect(changes).toHaveLength(1);
    expect(changes[0].barcode).toBe('1001');
    expect(changes[0].isImportant).toBe(true);
  });

  it('loads synced 2026 competitions snapshot and prefers live KV calendar', async () => {
    const counts = getTrackerDisciplineCounts();
    expect(counts.total).toBeGreaterThan(20);

    const kv = createMemoryKv({
      'calendar:2026:v1': JSON.stringify({
        events: [
          {
            id: 'ev_live_1',
            dateRaw: '03-04.10.2026',
            discipline: 'Курсинг борзых',
            rank: 'ЧРКФ',
            location: 'д. Михайловское',
            club: 'Клуб',
            status: 'APPROVED',
          },
        ],
      }),
    });
    const live = await getLiveTrackerCompetitions(kv);
    expect(live).toHaveLength(1);
    expect(live[0].id).toBe('ev_live_1');

    const fallback = await getLiveTrackerCompetitions(createMemoryKv());
    expect(fallback.length).toBe(counts.total);
  });

  it('sends competition status change alerts in runTrackerCron and updates lastStatus', async () => {
    const sentMessages: Array<{ chat_id: number; text: string }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.body) sentMessages.push(JSON.parse(String(init.body)));
        return { ok: true, json: async () => ({ ok: true }) } as Response;
      }),
    );

    const kv = createMemoryKv({
      'calendar:2026:v1': JSON.stringify({
        events: [
          {
            id: 'ev_15cgms',
            dateRaw: '03-04.10.2026',
            discipline: 'Курсинг борзых',
            rank: 'ЧРКФ',
            location: 'д. Михайловское',
            club: 'Радонежье',
            status: 'APPROVED',
          },
        ],
      }),
      'trk:user:42': JSON.stringify({
        userId: 42,
        chatId: 42,
        receivedBarcodes: [],
        cachedApps: {},
        competitions: [
          {
            id: 'ev_15cgms',
            query: 'д. Михайловское',
            title: 'Курсинг борзых (ЧРКФ)',
            city: 'д. Михайловское',
            date: '03-04.10.2026',
            lastStatus: 'DELAYED',
            createdAt: '2026-11-23T00:00:00Z',
          },
        ],
        createdAt: '2026-11-23T00:00:00Z',
      }),
    });

    await runTrackerCron({
      BOT_TOKEN: '123:test',
      TRACKER_KV: kv,
      CACHE: kv,
      TOKEN_ENC_KEY: 'test-key',
    });

    expect(sentMessages).toHaveLength(1);
    expect(sentMessages[0].chat_id).toBe(42);
    expect(sentMessages[0].text).toContain('Утверждено');
    expect(sentMessages[0].text).toContain('Задерживается');

    const updated = JSON.parse(kv.store.get('trk:user:42') || '{}');
    expect(updated.competitions[0].lastStatus).toBe('APPROVED');
  });
});
