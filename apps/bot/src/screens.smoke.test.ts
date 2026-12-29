import { describe, it, expect, vi } from 'vitest';
import { Bot } from 'grammy';
import { setupHandlers } from './handlers/index';
import type { CoursingStatsAPI } from './api';
import { DogsApi } from './api/dogs';

function createMockApi(): CoursingStatsAPI {
  return {
    getCalendar: vi.fn(async (year: string) =>
      year === '2027'
        ? [{ id: 2027001, title: 'Чемпионат 2027', date_start: '2027-04-03', event_type: 'coursing' }]
        : [{ id: 2026001, title: 'Архив 2026', date_start: '2026-05-01', event_type: 'coursing' }],
    ),
    getGuide: vi.fn(async () => ({
      shows: {
        awards: [{ badge: 'BIS', name: 'Best in Show' }],
        titles: [{ badge: 'CHRKF', name: 'Чемпион РКФ' }],
      },
      sport: {
        criteria: [{ name: 'Маневренность', maxPoints: 20, summary: 'Работа на виражах' }],
      },
    })),
    getShowJudges: vi.fn(async () => [
      { display_name: 'Гаврилова Яна Адольфовна', total_judged: 1323, excellent_rate: 0.9559, total_dogs: 63397 },
    ]),
    getTopRatings: vi.fn(async () =>
      Array.from({ length: 12 }, (_, i) => ({
        id: i + 1,
        name_ru: `Собака ${i + 1}`,
        name_lat: `Dog ${i + 1}`,
        breed: 'Уиппет',
        gold: 5,
        silver: 1,
        bronze: 0,
        total_starts: 4,
      })),
    ),
    getShows: vi.fn(async () => []),
    getJudgesSummary: vi.fn(async () => []),
    getShowsCalendar: vi.fn(async () => []),
    getCalendarChangelog: vi.fn(async () => null),
    getSpeedRecords: vi.fn(async () => ({ speed: [], coursing: [] })),
    searchDogsByName: vi.fn(async () => []),
    fuzzySearchDogs: vi.fn(async () => []),
    getDogById: vi.fn(async () => null),
    getShowSummaryForCompetitionDog: vi.fn(async () => null),
  } as unknown as CoursingStatsAPI;
}

function createTestBot(api: CoursingStatsAPI) {
  const bot = new Bot('123456:TEST_TOKEN');
  bot.botInfo = {
    id: 8642945915,
    is_bot: true,
    first_name: 'CoursingStats',
    username: 'coursing_stats_bot',
    can_join_groups: true,
    can_read_all_group_messages: false,
    supports_inline_queries: true,
  } as any;

  const sentTexts: string[] = [];
  bot.api.config.use(async (_prev, method, payload: any) => {
    if (method === 'sendMessage' || method === 'editMessageText') {
      sentTexts.push(payload.text || '');
      return { ok: true, result: { message_id: 201, chat: { id: 1, type: 'private' }, date: 1, text: payload.text || '' } } as any;
    }
    return { ok: true, result: true } as any;
  });

  setupHandlers(bot, api);
  return { bot, sentTexts };
}

function cbUpdate(id: number, data: string): any {
  return {
    update_id: id,
    callback_query: {
      id: String(id),
      from: { id: 1, is_bot: false, first_name: 'Test' },
      chat_instance: '1',
      data,
      message: { message_id: 200, date: 1700000000, chat: { id: 1, type: 'private' }, text: '' },
    },
  };
}

describe('screen smoke regressions', () => {
  it('routes calendar_2027 to Plan 2027 instead of 2026 archive offset', async () => {
    const { bot, sentTexts } = createTestBot(createMockApi());
    await bot.handleUpdate(cbUpdate(1, 'calendar_2027'));
    const last = sentTexts[sentTexts.length - 1] || '';
    expect(last).toContain('План состязаний 2027');
    expect(last).toContain('Чемпионат 2027');
    expect(last).not.toContain('Архив соревнований 2026');
  });

  it('renders guide_shows using badge and name fields from guide.json', async () => {
    const { bot, sentTexts } = createTestBot(createMockApi());
    await bot.handleUpdate(cbUpdate(2, 'guide_shows'));
    const last = sentTexts[sentTexts.length - 1] || '';
    expect(last).toContain('<b>BIS</b> — Best in Show');
    expect(last).toContain('<b>CHRKF</b> — Чемпион РКФ');
    expect(last).not.toContain('<b></b>');
  });

  it('renders guide_protocol without leading dash when criteria has no key', async () => {
    const { bot, sentTexts } = createTestBot(createMockApi());
    await bot.handleUpdate(cbUpdate(3, 'guide_protocol'));
    const last = sentTexts[sentTexts.length - 1] || '';
    expect(last).toContain('<b>Маневренность (до 20 б.):</b>');
    expect(last).not.toContain('<b> — Маневренность');
  });

  it('renders judges_show with display_name, total_judged and excellent_rate', async () => {
    const { bot, sentTexts } = createTestBot(createMockApi());
    await bot.handleUpdate(cbUpdate(4, 'judges_show'));
    const last = sentTexts[sentTexts.length - 1] || '';
    expect(last).toContain('Гаврилова Яна Адольфовна');
    expect(last).toContain('1323 ринга');
    expect(last).toContain('95.6% «Отл.»');
  });

  it('uses global ranks on ratings page 2 without awarding top-3 medals', async () => {
    const { bot, sentTexts } = createTestBot(createMockApi());
    await bot.handleUpdate(cbUpdate(5, 'rating_coursing_placement_2026_5'));
    const last = sentTexts[sentTexts.length - 1] || '';
    expect(last).toContain('Места 6–10');
    expect(last).toContain('6. <b>Собака 6</b>');
    expect(last).not.toMatch(/^🥇 <b>Собака 6/m);
  });

  it('DogsApi filters breed case-insensitively and ranks exact matches before slicing', async () => {
    const client = {
      baseApiUrl: 'https://coursing-stats.ru/data/v1',
      cache: null,
      fetchJSON: vi.fn(async (url: string) => {
        if (url.includes('bot-search-compact.json')) {
          return {
            schema: 'coursing-stats/bot-search-compact-v1',
            popular: [
              { id: 1, name_lat: 'ALPHA REX', name_ru: 'АЛЬФА РЕКС', breed: 'Салюки', activity_score: 10 },
              { id: 2, name_lat: 'BETA REX', name_ru: 'БЕТА РЕКС', breed: 'Салюки', activity_score: 10 },
              { id: 3, name_lat: 'REX', name_ru: 'РЕКС', breed: 'САЛЮКИ', activity_score: 5 },
            ],
            name_prefix: {},
          };
        }
        return [];
      }),
    };
    const api = new DogsApi(client as any);
    const res = await api.searchDogsByName('рекс', 'салюки', 2);
    expect(res).toHaveLength(2);
    expect(res[0].id).toBe(3);
  });
});
