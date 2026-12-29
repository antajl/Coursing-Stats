import { Composer } from 'grammy';
import { CoursingStatsAPI } from '../../api';
import { getRatingKeyboard, getNavigationButtons, getYearsMenu } from '../../keyboards';
import { validateYear } from '../utils/validators';
import { safeEditOrReply } from '../utils/safeEditOrReply';
import { Rating, RatingItem } from '../../types';
import { formatCoursingRatings, formatRacingRatings, formatShowsRatings } from './formatters';
import type { KVNamespace } from '../context';

const COMP_PAGE_SIZE = 5;
const SHOWS_PAGE_SIZE = 10;
const NO_PREVIEW = { link_preview_options: { is_disabled: true } };

async function resolveLatestRatings(
  api: CoursingStatsAPI,
  discipline: string,
  category: string,
  limit: number,
): Promise<{ list: Rating[]; year: string }> {
  const currentYear = new Date().getFullYear();
  for (const year of [currentYear, currentYear - 1]) {
    const list = await api.getTopRatings(discipline, category, String(year), limit);
    if (list.length > 0) return { list, year: String(year) };
  }
  return { list: [], year: String(currentYear) };
}

async function resolveLatestShows(
  api: CoursingStatsAPI,
): Promise<{ list: RatingItem[]; year: string }> {
  const currentYear = new Date().getFullYear();
  for (const year of [currentYear, currentYear - 1]) {
    const list = await api.getShows(String(year));
    if (list && list.length > 0) return { list, year: String(year) };
  }
  return { list: [], year: String(currentYear) };
}

function renderDisciplinePage(
  discipline: string,
  category: string,
  year: string,
  yearLabel: string,
  rawList: Rating[],
  offset: number,
) {
  const slice = rawList.slice(offset, offset + COMP_PAGE_SIZE);
  const hasMore = rawList.length > offset + COMP_PAGE_SIZE;
  const text =
    discipline === 'racing'
      ? formatRacingRatings(slice, yearLabel, offset)
      : formatCoursingRatings(slice, category, yearLabel, offset);
  const keyboard = getRatingKeyboard(
    discipline,
    discipline === 'racing' ? 'placement' : category,
    year,
    offset,
    { hasMore, pageSize: COMP_PAGE_SIZE },
  );
  return { text, keyboard, isEmpty: slice.length === 0 };
}

export async function renderLatestRatings(
  ctx: any,
  api: CoursingStatsAPI,
  cache?: KVNamespace,
): Promise<void> {
  const reply = (text: string, opts: any = {}) =>
    safeEditOrReply(ctx, text, { ...NO_PREVIEW, ...opts }, cache);

  const { list, year } = await resolveLatestRatings(api, 'coursing', 'placement', COMP_PAGE_SIZE + 1);
  if (list.length === 0) {
    await reply('Не удалось загрузить рейтинг.', {
      reply_markup: getNavigationButtons('competitions_menu', 'main_menu'),
    });
    return;
  }
  const page = renderDisciplinePage('coursing', 'placement', year, year, list, 0);
  await reply(page.text, { parse_mode: 'HTML', reply_markup: page.keyboard });
}

export function createRatings(api: CoursingStatsAPI, cache?: KVNamespace) {
  const ratings = new Composer();
  const reply = (ctx: any, text: string, opts: any = {}) =>
    safeEditOrReply(ctx, text, { ...NO_PREVIEW, ...opts }, cache);

  async function showShowsPage(ctx: any, year: string, offset: number) {
    const shows = await api.getShows(year);
    if (!shows || shows.length === 0) {
      await reply(ctx, `Нет данных по выставкам за ${year} год.`, {
        reply_markup: getNavigationButtons('shows_menu', 'main_menu'),
      });
      return;
    }
    const slice = shows.slice(offset, offset + SHOWS_PAGE_SIZE);
    if (slice.length === 0) {
      await reply(ctx, 'На этой странице записей больше нет.', {
        reply_markup: getRatingKeyboard('shows', 'placement', year, Math.max(0, offset - SHOWS_PAGE_SIZE), {
          hasMore: false,
          pageSize: SHOWS_PAGE_SIZE,
        }),
      });
      return;
    }
    const hasMore = shows.length > offset + SHOWS_PAGE_SIZE;
    await reply(ctx, formatShowsRatings(slice, year, offset), {
      parse_mode: 'HTML',
      reply_markup: getRatingKeyboard('shows', 'placement', year, offset, {
        hasMore,
        pageSize: SHOWS_PAGE_SIZE,
      }),
    });
  }

  async function showCompetitionPage(
    ctx: any,
    discipline: string,
    category: string,
    year: string,
    offset: number,
  ) {
    const yearLabel = year === 'all' ? 'Все года' : year;
    const rawList = await api.getTopRatings(discipline, category, year, offset + COMP_PAGE_SIZE + 1);
    if (rawList.length === 0) {
      await reply(ctx, 'Не удалось загрузить рейтинг.', {
        reply_markup: getNavigationButtons('competitions_menu', 'main_menu'),
      });
      return;
    }
    const page = renderDisciplinePage(discipline, category, year, yearLabel, rawList, offset);
    if (page.isEmpty) {
      await reply(ctx, 'На этой странице записей больше нет.', {
        reply_markup: getRatingKeyboard(discipline, category, year, Math.max(0, offset - COMP_PAGE_SIZE), {
          hasMore: false,
          pageSize: COMP_PAGE_SIZE,
        }),
      });
      return;
    }
    await reply(ctx, page.text, { parse_mode: 'HTML', reply_markup: page.keyboard });
  }

  ratings.callbackQuery('ratings', async (ctx) => {
    await reply(ctx, '<b>Загрузка рейтинга...</b>', { parse_mode: 'HTML' });
    await renderLatestRatings(ctx, api, cache);
  });

  ratings.callbackQuery(/^rating_(coursing|racing|shows)$/, async (ctx) => {
    const discipline = ctx.match![1];
    await reply(ctx, '<b>Загрузка рейтинга...</b>', { parse_mode: 'HTML' });

    if (discipline === 'shows') {
      const { list: shows, year } = await resolveLatestShows(api);
      if (!shows || shows.length === 0) {
        await reply(ctx, 'Не удалось загрузить рейтинг выставок.', {
          reply_markup: getNavigationButtons('shows_menu', 'main_menu'),
        });
        return;
      }
      const slice = shows.slice(0, SHOWS_PAGE_SIZE);
      const hasMore = shows.length > SHOWS_PAGE_SIZE;
      await reply(ctx, formatShowsRatings(slice, year, 0), {
        parse_mode: 'HTML',
        reply_markup: getRatingKeyboard('shows', 'placement', year, 0, {
          hasMore,
          pageSize: SHOWS_PAGE_SIZE,
        }),
      });
      return;
    }

    const { list, year } = await resolveLatestRatings(api, discipline, 'placement', COMP_PAGE_SIZE + 1);
    if (list.length === 0) {
      await reply(ctx, 'Не удалось загрузить рейтинг.', {
        reply_markup: getNavigationButtons('competitions_menu', 'main_menu'),
      });
      return;
    }
    const page = renderDisciplinePage(discipline, 'placement', year, year, list, 0);
    await reply(ctx, page.text, { parse_mode: 'HTML', reply_markup: page.keyboard });
  });

  ratings.callbackQuery(/^rating_(coursing)_(score|placement|elo)$/, async (ctx) => {
    const discipline = ctx.match![1];
    const category = ctx.match![2];
    const categoryTitle = category === 'score' ? 'По очкам' : category === 'elo' ? 'Elo-рейтинг' : 'По медалям';
    await reply(ctx, `<b>Рейтинги · ${categoryTitle}</b>\n\nВыберите год:`, {
      parse_mode: 'HTML',
      reply_markup: getYearsMenu(`rating_${discipline}_${category}`),
    });
  });

  ratings.callbackQuery(/^rating_(coursing|racing)_(score|placement|elo)_years$/, async (ctx) => {
    const discipline = ctx.match![1];
    const category = ctx.match![2];
    const title =
      discipline === 'racing'
        ? 'Рейтинги · Бега борзых (скорость)'
        : `Рейтинги · ${category === 'score' ? 'По очкам' : category === 'elo' ? 'Elo-рейтинг' : 'По медалям'}`;
    await reply(ctx, `<b>${title}</b>\n\nВыберите год:`, {
      parse_mode: 'HTML',
      reply_markup: getYearsMenu(`rating_${discipline}_${category}`, true),
    });
  });

  ratings.callbackQuery(/^rating_shows_years$/, async (ctx) => {
    await reply(ctx, '<b>Рейтинги выставок</b>\n\nВыберите год:', {
      parse_mode: 'HTML',
      reply_markup: getYearsMenu('rating_shows'),
    });
  });

  ratings.callbackQuery(/^rating_shows_(\d{4})_(\d+)$/, async (ctx) => {
    const year = ctx.match![1];
    const offset = parseInt(ctx.match![2], 10) || 0;
    if (!validateYear(year)) {
      await reply(ctx, 'Неверный год.\n\nВыберите год из списка.', {
        reply_markup: getNavigationButtons('shows_menu', 'main_menu'),
      });
      return;
    }
    await reply(ctx, '<b>Загрузка выставок...</b>', { parse_mode: 'HTML' });
    await showShowsPage(ctx, year, offset);
  });

  ratings.callbackQuery(/^rating_shows_(\d{4})$/, async (ctx) => {
    const year = ctx.match![1];
    if (!validateYear(year)) {
      await reply(ctx, 'Неверный год.\n\nВыберите год из списка.', {
        reply_markup: getNavigationButtons('shows_menu', 'main_menu'),
      });
      return;
    }
    await reply(ctx, '<b>Загрузка выставок...</b>', { parse_mode: 'HTML' });
    await showShowsPage(ctx, year, 0);
  });

  ratings.callbackQuery(/^rating_(coursing|racing)_(score|placement|elo)_(\d{4})$/, async (ctx) => {
    const [, discipline, category, year] = ctx.match!;
    if (!validateYear(year)) {
      await reply(ctx, 'Неверный год.\n\nВыберите год из списка.', {
        reply_markup: getNavigationButtons('competitions_menu', 'main_menu'),
      });
      return;
    }
    await reply(ctx, '<b>Загрузка рейтинга...</b>', { parse_mode: 'HTML' });
    await showCompetitionPage(ctx, discipline, category, year, 0);
  });

  ratings.callbackQuery(/^rating_(coursing|racing)_(score|placement|elo)_all$/, async (ctx) => {
    const [, discipline, category] = ctx.match!;
    await reply(ctx, '<b>Загрузка рейтинга...</b>', { parse_mode: 'HTML' });
    await showCompetitionPage(ctx, discipline, category, 'all', 0);
  });

  ratings.callbackQuery(/^rating_(coursing|racing)_(score|placement|elo)_(\d{4})_(\d+)$/, async (ctx) => {
    const [, discipline, category, year, offset] = ctx.match!;
    await reply(ctx, '<b>Загрузка рейтинга...</b>', { parse_mode: 'HTML' });
    await showCompetitionPage(ctx, discipline, category, year, parseInt(offset, 10) || 0);
  });

  ratings.callbackQuery(/^rating_(coursing|racing)_(score|placement|elo)_all_(\d+)$/, async (ctx) => {
    const [, discipline, category, offset] = ctx.match!;
    await reply(ctx, '<b>Загрузка рейтинга...</b>', { parse_mode: 'HTML' });
    await showCompetitionPage(ctx, discipline, category, 'all', parseInt(offset, 10) || 0);
  });

  return ratings;
}
