import { Composer } from 'grammy';
import { CoursingStatsAPI } from '../../api';
import { getNavigationButtons, getCalendarKeyboard, getCalendar2027Keyboard, getCalendarChangelogKeyboard } from '../../keyboards';
import { Competition } from '../../types';
import {
  filterUpcomingEvents,
  filterByEventType,
  sortEventsByDate,
  formatCalendarText,
  formatCalendar2027Text,
  formatCalendarChangelogText,
} from './filters';
import { safeEditOrReply } from '../commands';
import type { KVNamespace } from '../context';

function selectCalendarEvents(events: Competition[], today: Date): Competition[] {
  const upcoming = sortEventsByDate(filterUpcomingEvents(events, today));
  if (upcoming.length > 0) return upcoming;
  return [...events].sort((a, b) => {
    const dateA = new Date(a.date_start || a.date || '1970-01-01').getTime();
    const dateB = new Date(b.date_start || b.date || '1970-01-01').getTime();
    return dateB - dateA;
  });
}

async function resolveCalendarForCurrentYear(
  api: CoursingStatsAPI,
  isShows: boolean,
): Promise<{ events: Competition[]; year: number }> {
  const currentYear = new Date().getFullYear();
  for (const year of [currentYear, currentYear - 1]) {
    const events = isShows
      ? await api.getShowsCalendar(String(year))
      : await api.getCalendar(String(year));
    if (events.length > 0) return { events, year };
  }
  return { events: [], year: currentYear };
}

const NO_PREVIEW = { link_preview_options: { is_disabled: true } };

export async function renderCompetitionCalendar(
  ctx: any,
  api: CoursingStatsAPI,
  cache: KVNamespace | undefined,
  filter: 'all' | 'coursing' | 'racing' = 'all',
  offset: number = 0,
): Promise<void> {
  await safeEditOrReply(ctx, '<b>Загрузка календаря...</b>', {
    parse_mode: 'HTML',
    ...NO_PREVIEW,
    reply_markup: getNavigationButtons('competitions_menu', 'competitions_menu'),
  }, cache);

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeoutPromise = new Promise((_, reject) => {
      timeoutId = setTimeout(() => reject(new Error('Timeout')), 10000);
    });
    const { events, year } = (await Promise.race([
      resolveCalendarForCurrentYear(api, false),
      timeoutPromise,
    ])) as { events: Competition[]; year: number };

    if (events.length === 0) {
      await safeEditOrReply(ctx, 'Не удалось загрузить календарь.', {
        ...NO_PREVIEW,
        reply_markup: getNavigationButtons('competitions_menu', 'competitions_menu'),
      }, cache);
      return;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const filtered = filterByEventType(events, filter);
    const selected = selectCalendarEvents(filtered, today);
    const text = formatCalendarText(selected, year, filter, offset);

    await safeEditOrReply(ctx, text, {
      parse_mode: 'HTML',
      ...NO_PREVIEW,
      reply_markup: getCalendarKeyboard(offset, false, filter, selected.length, year),
    }, cache);
  } catch (error) {
    console.error(`[calendar:${filter}] Error loading calendar:`, error);
    await safeEditOrReply(ctx, 'Ошибка при загрузке календаря. Попробуйте позже.', {
      ...NO_PREVIEW,
      reply_markup: getNavigationButtons('competitions_menu', 'competitions_menu'),
    }, cache);
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  }
}

export function createCalendar(api: CoursingStatsAPI, cache?: KVNamespace) {
  const calendar = new Composer();

  async function renderShowsCalendar(ctx: any, offset: number = 0) {
    await safeEditOrReply(ctx, '<b>Загрузка календаря выставок...</b>', {
      parse_mode: 'HTML',
      ...NO_PREVIEW,
      reply_markup: getNavigationButtons('shows_menu', 'main_menu'),
    }, cache);

    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeoutPromise = new Promise((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error('Timeout')), 10000);
      });
      const { events, year } = (await Promise.race([
        resolveCalendarForCurrentYear(api, true),
        timeoutPromise,
      ])) as { events: Competition[]; year: number };

      if (events.length === 0) {
        await safeEditOrReply(ctx, 'Не удалось загрузить календарь выставок.', {
          ...NO_PREVIEW,
          reply_markup: getNavigationButtons('shows_menu', 'main_menu'),
        }, cache);
        return;
      }

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const selected = selectCalendarEvents(events, today);
      const text = formatCalendarText(selected, year, 'shows', offset);

      await safeEditOrReply(ctx, text, {
        parse_mode: 'HTML',
        ...NO_PREVIEW,
        reply_markup: getCalendarKeyboard(offset, true, 'shows', selected.length, year),
      }, cache);
    } catch (error) {
      console.error('[shows_calendar] Error:', error);
      await safeEditOrReply(ctx, 'Ошибка при загрузке календаря выставок.', {
        ...NO_PREVIEW,
        reply_markup: getNavigationButtons('shows_menu', 'main_menu'),
      }, cache);
    } finally {
      if (timeoutId !== undefined) clearTimeout(timeoutId);
    }
  }

  calendar.callbackQuery('calendar', (ctx) => renderCompetitionCalendar(ctx, api, cache, 'all', 0));
  calendar.callbackQuery('calendar_2027', (ctx) => renderCalendar2027View(ctx, 'all', 0));
  calendar.callbackQuery('filter_all', (ctx) => renderCompetitionCalendar(ctx, api, cache, 'all', 0));
  calendar.callbackQuery('filter_coursing', (ctx) => renderCompetitionCalendar(ctx, api, cache, 'coursing', 0));
  calendar.callbackQuery('filter_racing', (ctx) => renderCompetitionCalendar(ctx, api, cache, 'racing', 0));
  calendar.callbackQuery(/^cal_page_(\d+)_(all|coursing|racing)$/, (ctx) =>
    renderCompetitionCalendar(
      ctx,
      api,
      cache,
      (ctx.match?.[2] || 'all') as 'all' | 'coursing' | 'racing',
      parseInt(ctx.match?.[1] || '0', 10),
    ),
  );
  calendar.callbackQuery(/^filter_(shows)$/, (ctx) => renderShowsCalendar(ctx, 0));
  calendar.callbackQuery(/^shows_calendar(?:_(\d+))?$/, (ctx) =>
    renderShowsCalendar(ctx, parseInt(ctx.match![1] || '0', 10)),
  );
  calendar.callbackQuery(/^calendar_(?!2027$)(\d+)$/, (ctx) =>
    renderCompetitionCalendar(ctx, api, cache, 'all', parseInt(ctx.match![1], 10)),
  );

  async function renderCalendar2027View(
    ctx: any,
    filter: 'all' | 'coursing' | 'racing' = 'all',
    offset: number = 0,
  ) {
    const userId = ctx.from?.id;
    let isSubscribed = false;
    if (userId && cache) {
      try {
        const sub = await cache.get(`sub:cal:2027:${userId}`);
        isSubscribed = sub === '1';
      } catch {
        isSubscribed = false;
      }
    }

    try {
      const allEvents = await api.getCalendar('2027');
      if (allEvents.length === 0) {
        await safeEditOrReply(ctx, 'Не удалось загрузить план состязаний 2027.', {
          reply_markup: getNavigationButtons('competitions_menu', 'competitions_menu'),
        }, cache);
        return;
      }

      let filteredEvents = allEvents;
      if (filter === 'coursing') {
        filteredEvents = allEvents.filter((e) => e.event_type === 'coursing' || e.title?.toLowerCase().includes('курсинг'));
      } else if (filter === 'racing') {
        filteredEvents = allEvents.filter((e) => e.event_type === 'racing' || e.title?.toLowerCase().includes('бега'));
      }

      const text = formatCalendar2027Text(filteredEvents, offset, isSubscribed, filter);
      await safeEditOrReply(ctx, text, {
        parse_mode: 'HTML',
        ...NO_PREVIEW,
        reply_markup: getCalendar2027Keyboard(isSubscribed, offset, filteredEvents.length, filter),
      }, cache);
    } catch (error) {
      console.error('[calendar_2027] Error:', error);
      await safeEditOrReply(ctx, 'Ошибка при загрузке состязаний 2027.', {
        reply_markup: getNavigationButtons('competitions_menu', 'competitions_menu'),
      }, cache);
    }
  }

  calendar.callbackQuery(/^filter_2027_(all|coursing|racing)$/, (ctx) =>
    renderCalendar2027View(ctx, (ctx.match?.[1] || 'all') as 'all' | 'coursing' | 'racing', 0),
  );
  calendar.callbackQuery(/^cal_2027_page_(\d+)_(all|coursing|racing)$/, (ctx) =>
    renderCalendar2027View(
      ctx,
      (ctx.match?.[2] || 'all') as 'all' | 'coursing' | 'racing',
      parseInt(ctx.match?.[1] || '0', 10),
    ),
  );

  calendar.callbackQuery(/^cal_sub_toggle_2027(?:_(\d+)_(all|coursing|racing))?$/, async (ctx) => {
    const offset = parseInt(ctx.match?.[1] || '0', 10);
    const filter = (ctx.match?.[2] || 'all') as 'all' | 'coursing' | 'racing';
    const userId = ctx.from?.id;
    if (!userId) {
      await ctx.answerCallbackQuery({ text: 'Ошибка авторизации' });
      return;
    }
    if (!cache) {
      await ctx.answerCallbackQuery({ text: 'Хранилище временно недоступно' });
      return;
    }

    try {
      const subKey = `sub:cal:2027:${userId}`;
      const currentSub = await cache.get(subKey);
      const isNowSubscribed = !currentSub || currentSub === '0';
      await cache.put(subKey, isNowSubscribed ? '1' : '0');

      const subscribersKey = 'subscribers:cal:2027';
      let subscriberIds: number[] = [];
      try {
        const existing = await cache.get(subscribersKey);
        if (existing) subscriberIds = JSON.parse(existing) as number[];
      } catch {
        subscriberIds = [];
      }

      if (isNowSubscribed) {
        if (!subscriberIds.includes(userId)) subscriberIds.push(userId);
      } else {
        subscriberIds = subscriberIds.filter((id) => id !== userId);
      }
      await cache.put(subscribersKey, JSON.stringify(subscriberIds));

      await ctx.answerCallbackQuery({
        text: isNowSubscribed
          ? 'Вы подписались на обновления календаря 2027'
          : 'Вы отписались от обновлений календаря 2027',
        show_alert: false,
      });

      await renderCalendar2027View(ctx, filter, offset);
    } catch (error) {
      console.error('[cal_sub_toggle_2027] Error:', error);
      await ctx.answerCallbackQuery({ text: 'Произошла ошибка при обновлении подписки' });
    }
  });

  calendar.callbackQuery('cal_changelog_2027', async (ctx) => {
    try {
      const changelog = await api.getCalendarChangelog('2027');
      const text = formatCalendarChangelogText(changelog);
      await safeEditOrReply(ctx, text, {
        parse_mode: 'HTML',
        reply_markup: getCalendarChangelogKeyboard(),
      }, cache);
    } catch (error) {
      console.error('[cal_changelog_2027] Error:', error);
      await safeEditOrReply(ctx, 'Ошибка при загрузке истории изменений.', {
        reply_markup: getCalendarChangelogKeyboard(),
      }, cache);
    }
  });

  return calendar;
}
