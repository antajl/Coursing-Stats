import { Composer } from 'grammy';
import { CoursingStatsAPI } from '../../api';
import { getRatingKeyboard, getNavigationButtons, getYearsMenu } from '../../keyboards';
import { getDisplayName } from '../utils/helpers';
import { validateYear } from '../utils/validators';
import { safeEditOrReply } from '../utils/safeEditOrReply';
import { Rating, RatingItem } from '../../types';
import type { KVNamespace } from '../context';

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

function getRankBadge(index: number): string {
  if (index === 0) return '🥇';
  if (index === 1) return '🥈';
  if (index === 2) return '🥉';
  return `${index + 1}.`;
}

function formatRacingRatings(ratingList: Rating[], yearLabel: string): string {
  let text = `<b>Топ-${ratingList.length} скорость · Бега борзых (${yearLabel})</b>\n\n`;
  text += `<i>Рейтинг по лучшей скорости (км/ч), отдельно от медалей и очков CS</i>\n\n`;
  ratingList.forEach((rating, index) => {
    const badge = getRankBadge(index);
    const name = getDisplayName(rating);
    const breed = rating.breed ? `<i>${rating.breed}</i>` : '';
    const best = rating.best_speed != null ? rating.best_speed.toFixed(2) : '-';
    const avg = rating.avg_speed != null ? rating.avg_speed.toFixed(2) : '-';
    const starts = rating.total_starts ?? '-';

    text += `${badge} <b>${name}</b> ${breed ? `· ${breed}` : ''}\n`;
    text += `<code>Лучшая: ${best} км/ч · ср. ${avg} · ${starts} ст.</code>\n\n`;
  });
  return text;
}

function formatEloRatings(ratingList: Rating[], yearLabel: string): string {
  let text = `<b>Топ-${ratingList.length} Elo-рейтинг · Курсинг (${yearLabel})</b>\n\n`;
  text += `<i>Динамический рейтинг силы соперников (Elo-v2), отдельно от медалей и CS</i>\n\n`;
  ratingList.forEach((rating, index) => {
    const badge = getRankBadge(index);
    const name = getDisplayName(rating);
    const breed = rating.breed ? `<i>${rating.breed}</i>` : '';
    const elo = rating.elo_rating ?? '-';
    const races = rating.elo_races ?? rating.total_starts ?? '-';

    text += `${badge} <b>${name}</b> ${breed ? `· ${breed}` : ''}\n`;
    text += `<code>Рейтинг: ${elo} Elo · Забегов: ${races}</code>\n\n`;
  });
  return text;
}

function formatCoursingRatings(ratingList: Rating[], category: string, yearLabel: string): string {
  if (category === 'elo') {
    return formatEloRatings(ratingList, yearLabel);
  }
  let text = `<b>Топ-${ratingList.length} ${category === 'score' ? 'по очкам' : 'по медалям'} · Курсинг (${yearLabel})</b>\n\n`;
  if (category === 'score') {
    text += `<i>Индекс — усреднённая оценка судей за все участия</i>\n\n`;
  }
  ratingList.forEach((rating, index) => {
    const badge = getRankBadge(index);
    const name = getDisplayName(rating);
    const breed = rating.breed ? `<i>${rating.breed}</i>` : '';
    const starts = rating.total_starts ?? '-';

    text += `${badge} <b>${name}</b> ${breed ? `· ${breed}` : ''}\n`;
    if (category === 'score') {
      const score = rating.rating_score || rating.score || rating.total_score || '-';
      const best = rating.best_score || '-';
      const avg = rating.avg_judge_score || '-';
      text += `<code>Индекс: ${score} · ср. ${avg} · макс ${best} · ${starts} ст.</code>\n\n`;
    } else {
      const gold = rating.gold || 0;
      const silver = rating.silver || 0;
      const bronze = rating.bronze || 0;
      text += `<code>🥇 ${gold}  🥈 ${silver}  🥉 ${bronze} · Стартов: ${starts}</code>\n\n`;
    }
  });
  return text;
}

function formatShowTitles(titles: unknown): string {
  if (!titles) return 'Нет титулов';
  if (Array.isArray(titles)) {
    if (titles.length === 0) return 'Нет титулов';
    return titles.map((t: any) => (typeof t === 'string' ? t : t?.title || String(t))).join(', ');
  }
  if (typeof titles === 'object') {
    const entries = Object.entries(titles as Record<string, unknown>);
    if (entries.length === 0) return 'Нет титулов';
    return entries
      .map(([key, count]) => {
        const n = Number(count);
        return Number.isFinite(n) && n > 1 ? `${key}×${n}` : key;
      })
      .join(', ');
  }
  return 'Нет титулов';
}

/**
 * Обработчики рейтингов собак
 * @param api - клиент API Coursing Stats
 * @param cache - опциональное KV хранилище для кэширования
 * @returns экземпляр Composer с обработчиками рейтингов
 */
export function createRatings(api: CoursingStatsAPI, cache?: KVNamespace) {
  const ratings = new Composer();

  const reply = (ctx: any, text: string, opts: any = {}) => safeEditOrReply(ctx, text, opts, cache);

  // Ratings main menu
  ratings.callbackQuery('ratings', async (ctx) => {
    await reply(ctx, '<b>Загрузка рейтинга...</b>', { parse_mode: 'HTML' });

    let { list: ratingList, year } = await resolveLatestRatings(api, 'coursing', 'placement', 10);

    if (ratingList.length === 0) {
      await reply(ctx, 'Не удалось загрузить рейтинг', { reply_markup: getNavigationButtons('main_menu', 'main_menu') });
      return;
    }

    ratingList.sort((a, b) => (b.gold || 0) - (a.gold || 0));
    ratingList = ratingList.slice(0, 5);

    await reply(ctx, formatCoursingRatings(ratingList, 'placement', year), {
      parse_mode: 'HTML',
      reply_markup: getRatingKeyboard('coursing', 'placement', year, '0')
    });
  });

  // Discipline switchers
  ratings.callbackQuery(/^rating_(coursing|racing|shows)$/, async (ctx) => {
    const discipline = ctx.match![1];
    await reply(ctx, '<b>Загрузка рейтинга...</b>', { parse_mode: 'HTML' });

    if (discipline === 'shows') {
      const { list: shows, year } = await resolveLatestShows(api);

      if (!shows || shows.length === 0) {
        await reply(ctx, 'Не удалось загрузить рейтинг выставок', { reply_markup: getNavigationButtons('ratings', 'main_menu') });
        return;
      }

      let text = `<b>Топ-10 выставок (${year})</b>\n\n`;

      shows.slice(0, 10).forEach((dog: RatingItem, index: number) => {
        const name = dog.name_lat || dog.name_ru || dog.name || 'N/A';
        const showCount = dog.show_count || dog.total_shows || dog.competition_count || 0;
        const titleText = formatShowTitles(dog.titles);
        text += `${index + 1}. ${name}\n   Выставок: ${showCount} | Титулы: ${titleText}\n\n`;
      });

      await reply(ctx, text, {
        parse_mode: 'HTML',
        reply_markup: getRatingKeyboard('shows', 'placement', year, '0')
      });
    } else if (discipline === 'racing') {
      let { list: ratingList, year } = await resolveLatestRatings(api, 'racing', 'placement', 10);
      if (ratingList.length === 0) {
        await reply(ctx, 'Не удалось загрузить рейтинг бегов', { reply_markup: getNavigationButtons('ratings', 'main_menu') });
        return;
      }
      ratingList.sort((a, b) => (b.best_speed || 0) - (a.best_speed || 0));
      ratingList = ratingList.slice(0, 5);
      await reply(ctx, formatRacingRatings(ratingList, year), {
        parse_mode: 'HTML',
        reply_markup: getRatingKeyboard('racing', 'placement', year, '0')
      });
    } else {
      let { list: ratingList, year } = await resolveLatestRatings(api, 'coursing', 'placement', 10);

      if (ratingList.length === 0) {
        await reply(ctx, 'Не удалось загрузить рейтинг', { reply_markup: getNavigationButtons('ratings', 'main_menu') });
        return;
      }

      ratingList.sort((a, b) => (b.gold || 0) - (a.gold || 0));
      ratingList = ratingList.slice(0, 5);

      await reply(ctx, formatCoursingRatings(ratingList, 'placement', year), {
        parse_mode: 'HTML',
        reply_markup: getRatingKeyboard('coursing', 'placement', year, '0')
      });
    }
  });

  // Category switchers (coursing only — racing has speed index only)
  ratings.callbackQuery(/^rating_(coursing)_(score|placement|elo)$/, async (ctx) => {
    const discipline = ctx.match![1];
    const category = ctx.match![2];
    const categoryTitle = category === 'score' ? 'По очкам' : category === 'elo' ? 'Elo-рейтинг' : 'По местам';
    await reply(ctx, 
      `<b>Рейтинги - ${categoryTitle}</b>\n\nВыберите год:`,
      { parse_mode: 'HTML', reply_markup: getYearsMenu(`rating_${discipline}_${category}`) }
    );
  });

  ratings.callbackQuery(/^rating_(coursing|racing)_(score|placement|elo)_years$/, async (ctx) => {
    const discipline = ctx.match![1];
    const category = ctx.match![2];
    const title = discipline === 'racing'
      ? 'Рейтинги - Бега борзых (скорость)'
      : `Рейтинги - ${category === 'score' ? 'По очкам' : category === 'elo' ? 'Elo-рейтинг' : 'По местам'}`;
    await reply(ctx, 
      `<b>${title}</b>\n\nВыберите год:`,
      { parse_mode: 'HTML', reply_markup: getYearsMenu(`rating_${discipline}_${category}`, true) }
    );
  });

  ratings.callbackQuery(/^rating_shows_years$/, async (ctx) => {
    await reply(ctx, 
      '<b>Рейтинги выставок</b>\n\nВыберите год:',
      { parse_mode: 'HTML', reply_markup: getYearsMenu('rating_shows') }
    );
  });

  ratings.callbackQuery(/^rating_shows_(\d{4})$/, async (ctx) => {
    const year = ctx.match![1];

    if (!validateYear(year)) {
      await reply(ctx, 
        'Неверный год.\n\nВыберите год из доступных вариантов.',
        { reply_markup: getNavigationButtons('ratings', 'main_menu') }
      );
      return;
    }

    await reply(ctx, '<b>Загрузка выставок...</b>', { parse_mode: 'HTML' });

    try {
      const shows = await api.getShows(year);

      if (!shows || shows.length === 0) {
        await reply(ctx, 
          `Не удалось загрузить данные по выставкам за ${year} год`,
          { reply_markup: getNavigationButtons('ratings', 'main_menu') }
        );
        return;
      }

      let text = `<b>Топ-10 выставок (${year})</b>\n\n`;

      shows.slice(0, 10).forEach((dog: RatingItem, index: number) => {
        const name = dog.name_lat || dog.name_ru || dog.name || 'N/A';
        const showCount = dog.show_count || dog.total_shows || dog.competition_count || 0;
        const titleText = formatShowTitles(dog.titles);
        text += `${index + 1}. ${name}\n   Выставок: ${showCount} | Титулы: ${titleText}\n\n`;
      });

      await reply(ctx, text, {
        parse_mode: 'HTML',
        reply_markup: getRatingKeyboard('shows', 'placement', year, '0')
      });
    } catch (error) {
      await reply(ctx, 
        'Произошла ошибка при загрузке выставок',
        { reply_markup: getNavigationButtons('ratings', 'main_menu') }
      );
    }
  });

  ratings.callbackQuery(/^rating_(coursing|racing)_(score|placement|elo)_(\d{4})$/, async (ctx) => {
    const discipline = ctx.match![1];
    const category = ctx.match![2];
    const year = ctx.match![3];

    if (!validateYear(year)) {
      await reply(ctx, 
        'Неверный год.\n\nВыберите год из доступных вариантов.',
        { reply_markup: getNavigationButtons('ratings', 'main_menu') }
      );
      return;
    }

    await reply(ctx, '<b>Загрузка рейтинга...</b>', { parse_mode: 'HTML' });

    let ratingList = await api.getTopRatings(discipline, category, year, 10);

    if (ratingList.length === 0) {
      await reply(ctx, 
        'Не удалось загрузить рейтинг',
        { reply_markup: getNavigationButtons('ratings', 'main_menu') }
      );
      return;
    }

    if (discipline === 'racing') {
      ratingList.sort((a, b) => (b.best_speed || 0) - (a.best_speed || 0));
      ratingList = ratingList.slice(0, 5);
      await reply(ctx, formatRacingRatings(ratingList, year), {
        parse_mode: 'HTML',
        reply_markup: getRatingKeyboard('racing', 'placement', year, '0')
      });
      return;
    }

    if (category === 'elo') {
      ratingList.sort((a, b) => (b.elo_rating || 0) - (a.elo_rating || 0));
    } else if (category === 'score') {
      ratingList.sort((a, b) => (b.rating_score || 0) - (a.rating_score || 0));
    } else {
      ratingList.sort((a, b) => (b.gold || 0) - (a.gold || 0));
    }
    ratingList = ratingList.slice(0, 5);

    await reply(ctx, formatCoursingRatings(ratingList, category, year), {
      parse_mode: 'HTML',
      reply_markup: getRatingKeyboard(discipline, category, year, '0')
    });
  });

  ratings.callbackQuery(/^rating_(coursing|racing)_(score|placement|elo)_all$/, async (ctx) => {
    const discipline = ctx.match![1];
    const category = ctx.match![2];

    await reply(ctx, '<b>Загрузка рейтинга...</b>', { parse_mode: 'HTML' });

    let ratingList = await api.getTopRatings(discipline, category, 'all', 10);

    if (ratingList.length === 0) {
      await reply(ctx, 
        'Не удалось загрузить рейтинг',
        { reply_markup: getNavigationButtons('ratings', 'main_menu') }
      );
      return;
    }

    if (discipline === 'racing') {
      ratingList.sort((a, b) => (b.best_speed || 0) - (a.best_speed || 0));
      ratingList = ratingList.slice(0, 5);
      await reply(ctx, formatRacingRatings(ratingList, 'Все года'), {
        parse_mode: 'HTML',
        reply_markup: getRatingKeyboard('racing', 'placement', 'all', '0')
      });
      return;
    }

    if (category === 'elo') {
      ratingList.sort((a, b) => (b.elo_rating || 0) - (a.elo_rating || 0));
    } else if (category === 'score') {
      ratingList.sort((a, b) => (b.rating_score || 0) - (a.rating_score || 0));
    } else {
      ratingList.sort((a, b) => (b.gold || 0) - (a.gold || 0));
    }
    ratingList = ratingList.slice(0, 5);

    await reply(ctx, formatCoursingRatings(ratingList, category, 'Все года'), {
      parse_mode: 'HTML',
      reply_markup: getRatingKeyboard(discipline, category, 'all', '0')
    });
  });

  // Pagination handlers
  ratings.callbackQuery(/^rating_(coursing|racing)_(score|placement|elo)_(\d{4})_(\d+)$/, async (ctx) => {
    const discipline = ctx.match![1];
    const category = ctx.match![2];
    const year = ctx.match![3];
    const offset = ctx.match![4];
    const offsetNum = parseInt(offset, 10);

    await reply(ctx, '<b>Загрузка рейтинга...</b>', { parse_mode: 'HTML' });

    let ratingList = await api.getTopRatings(discipline, category, year, 10 + offsetNum);

    if (ratingList.length === 0) {
      await reply(ctx, 
        'Не удалось загрузить рейтинг',
        { reply_markup: getNavigationButtons('ratings', 'main_menu') }
      );
      return;
    }

    if (discipline === 'racing') {
      ratingList.sort((a, b) => (b.best_speed || 0) - (a.best_speed || 0));
      ratingList = ratingList.slice(offsetNum, offsetNum + 5);
      await reply(ctx, formatRacingRatings(ratingList, year), {
        parse_mode: 'HTML',
        reply_markup: getRatingKeyboard('racing', 'placement', year, offset)
      });
      return;
    }

    if (category === 'elo') {
      ratingList.sort((a, b) => (b.elo_rating || 0) - (a.elo_rating || 0));
    } else if (category === 'score') {
      ratingList.sort((a, b) => (b.rating_score || 0) - (a.rating_score || 0));
    } else {
      ratingList.sort((a, b) => (b.gold || 0) - (a.gold || 0));
    }
    ratingList = ratingList.slice(offsetNum, offsetNum + 5);

    await reply(ctx, formatCoursingRatings(ratingList, category, year), {
      parse_mode: 'HTML',
      reply_markup: getRatingKeyboard(discipline, category, year, offset)
    });
  });

  ratings.callbackQuery(/^rating_(coursing|racing)_(score|placement|elo)_all_(\d+)$/, async (ctx) => {
    const discipline = ctx.match![1];
    const category = ctx.match![2];
    const offset = ctx.match![3];
    const offsetNum = parseInt(offset, 10);

    await reply(ctx, '<b>Загрузка рейтинга...</b>', { parse_mode: 'HTML' });

    let ratingList = await api.getTopRatings(discipline, category, 'all', 10 + offsetNum);

    if (ratingList.length === 0) {
      await reply(ctx, 
        'Не удалось загрузить рейтинг',
        { reply_markup: getNavigationButtons('ratings', 'main_menu') }
      );
      return;
    }

    if (discipline === 'racing') {
      ratingList.sort((a, b) => (b.best_speed || 0) - (a.best_speed || 0));
      ratingList = ratingList.slice(offsetNum, offsetNum + 5);
      await reply(ctx, formatRacingRatings(ratingList, 'Все года'), {
        parse_mode: 'HTML',
        reply_markup: getRatingKeyboard('racing', 'placement', 'all', offset)
      });
      return;
    }

    if (category === 'elo') {
      ratingList.sort((a, b) => (b.elo_rating || 0) - (a.elo_rating || 0));
    } else if (category === 'score') {
      ratingList.sort((a, b) => (b.rating_score || 0) - (a.rating_score || 0));
    } else {
      ratingList.sort((a, b) => (b.gold || 0) - (a.gold || 0));
    }
    ratingList = ratingList.slice(offsetNum, offsetNum + 5);

    await reply(ctx, formatCoursingRatings(ratingList, category, 'Все года'), {
      parse_mode: 'HTML',
      reply_markup: getRatingKeyboard(discipline, category, 'all', offset)
    });
  });

  return ratings;
}
