import { InlineKeyboard } from 'grammy';
import { unicodeIcons } from './icons';
import { Dog } from './types';

function shortDogLabel(raw: string | undefined, fallback: string, maxLen = 30): string {
  const clean = (raw || fallback).trim();
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 1)}…` : clean;
}

export function getDogSelectionKeyboard(dogs: Dog[], mode: 'search' | 'compare' = 'search'): InlineKeyboard {
  const keyboard = new InlineKeyboard();

  dogs.forEach((dog, index) => {
    const callback = mode === 'compare' ? `compare_select_${dog.id}` : `dog:${dog.id}`;
    const name = shortDogLabel(dog.name_ru || dog.name_lat, `Собака ${dog.id}`, 30);
    keyboard.text(`${index + 1}. ${name}`, callback).row();
  });

  const cancelCallback = mode === 'compare' ? 'compare_cancel' : 'cancel_search';
  keyboard.text(`${unicodeIcons.cancel} Отмена`, cancelCallback);
  return keyboard;
}

export function getDoninoKeyboard(currentType: 'speed' | 'coursing'): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  keyboard
    .text(currentType === 'speed' ? '✅ Курсинг (км/ч)' : 'Курсинг (км/ч)', 'donino_speed')
    .text(currentType === 'coursing' ? '✅ Рейсинг 350 м' : 'Рейсинг 350 м', 'donino_coursing')
    .row()
    .url('🌐 Рекорды на сайте', 'https://coursing-stats.ru/speed-records/')
    .url('↗ Курсинг Донино', 'https://runningdog.ru/')
    .row()
    .text(`${unicodeIcons.back} Назад`, 'main_menu');
  return keyboard;
}

export function getJudgesKeyboard(
  currentType: 'competition' | 'shows',
  offset: number = 0,
  total: number = 0,
): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  const currentYear = new Date().getFullYear();

  if (currentType === 'competition') {
    keyboard.text('🏅 Судьи выставок', 'judges_show');
  } else {
    keyboard.text('🏆 Судьи соревнований', 'judges_competition');
  }

  if (total > 10) {
    keyboard.row();
    const prefix = currentType === 'competition' ? 'judges_competition' : 'judges_show';
    if (offset > 0) {
      keyboard.text('« Пред.', `${prefix}_${Math.max(0, offset - 10)}`);
    }
    if (offset + 10 < total) {
      keyboard.text('След. »', `${prefix}_${offset + 10}`);
    }
  }

  keyboard.row();
  if (currentType === 'competition') {
    keyboard.url('🌐 На сайте', `https://coursing-stats.ru/competitions/judges/${currentYear}/`);
  } else {
    keyboard.url('🌐 На сайте', `https://coursing-stats.ru/shows/judges/${currentYear}/`);
  }

  keyboard.row();
  keyboard.text(`${unicodeIcons.back} Назад`, currentType === 'shows' ? 'shows_menu' : 'competitions_menu');
  return keyboard;
}

export function getRatingKeyboard(
  discipline: string,
  category: string,
  year: string,
  offset: string | number = 0,
  options: { hasMore?: boolean; pageSize?: number } = {},
): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  const currentYear = new Date().getFullYear();
  const years = [currentYear - 2, currentYear - 1, currentYear].map(String);
  const pageSize = options.pageSize ?? (discipline === 'shows' ? 10 : 5);
  const hasMore = options.hasMore ?? true;
  const currentOffset = Number(offset) || 0;

  if (discipline === 'coursing') {
    keyboard.text('Бега борзых', 'rating_racing').text('Выставки', 'rating_shows').row();
    keyboard
      .text(category === 'placement' ? '✅ Медали' : 'Медали', `rating_coursing_placement_${year}`)
      .text(category === 'score' ? '✅ Очки CS' : 'Очки CS', `rating_coursing_score_${year}`)
      .text(category === 'elo' ? '✅ Elo' : 'Elo', `rating_coursing_elo_${year}`)
      .row();
    for (const y of years) {
      keyboard.text(year === y ? `✅ ${y}` : y, `rating_coursing_${category}_${y}`);
    }
    keyboard.text(year === 'all' ? '✅ Все' : 'Все', `rating_coursing_${category}_all`).row();
    keyboard.text('📅 Архив годов…', `rating_coursing_${category}_years`);
  } else if (discipline === 'racing') {
    keyboard.text('Курсинг', 'rating_coursing').text('Выставки', 'rating_shows').row();
    for (const y of years) {
      keyboard.text(year === y ? `✅ ${y}` : y, `rating_racing_placement_${y}`);
    }
    keyboard.text(year === 'all' ? '✅ Все' : 'Все', 'rating_racing_placement_all').row();
    keyboard.text('📅 Архив годов…', 'rating_racing_placement_years');
  } else {
    keyboard.text('Курсинг', 'rating_coursing').text('Бега борзых', 'rating_racing').row();
    for (const y of years) {
      keyboard.text(year === y ? `✅ ${y}` : y, `rating_shows_${y}`);
    }
    keyboard.row().text('📅 Архив годов…', 'rating_shows_years');
  }

  const showPrev = currentOffset > 0;
  if (showPrev || hasMore) {
    keyboard.row();
    if (showPrev) {
      const prevOffset = Math.max(0, currentOffset - pageSize);
      const prevCb =
        discipline === 'shows'
          ? `rating_shows_${year}_${prevOffset}`
          : `rating_${discipline}_${category}_${year}_${prevOffset}`;
      keyboard.text('« Назад', prevCb);
    }
    if (hasMore) {
      const nextCb =
        discipline === 'shows'
          ? `rating_shows_${year}_${currentOffset + pageSize}`
          : `rating_${discipline}_${category}_${year}_${currentOffset + pageSize}`;
      keyboard.text(`Ещё ${pageSize} »`, nextCb);
    }
  }

  keyboard.row();
  if (discipline === 'shows') {
    const urlYear = year === 'all' ? String(currentYear) : year;
    keyboard.url('🌐 На сайте', `https://coursing-stats.ru/shows/ranking/${urlYear}/`);
  } else {
    const url =
      year === 'all'
        ? 'https://coursing-stats.ru/competitions/ranking/'
        : `https://coursing-stats.ru/competitions/ranking/${year}/`;
    keyboard.url('🌐 На сайте', url);
  }

  keyboard.row();
  keyboard.text(`${unicodeIcons.back} Назад`, discipline === 'shows' ? 'shows_menu' : 'competitions_menu');
  return keyboard;
}

export function getCalendarKeyboard(
  offset: string | number = 0,
  isShows: boolean = false,
  currentFilter: string = 'all',
  total?: number,
  year?: number,
): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  const curOffset = Number(offset) || 0;
  const targetYear = year ?? new Date().getFullYear();

  if (isShows) {
    keyboard.text('Архив соревнований', 'calendar').row();
  } else {
    keyboard
      .text(currentFilter === 'all' ? '✅ Все' : 'Все', 'filter_all')
      .text(currentFilter === 'coursing' ? '✅ Курсинг' : 'Курсинг', 'filter_coursing')
      .text(currentFilter === 'racing' ? '✅ Бега борзых' : 'Бега борзых', 'filter_racing')
      .row();
  }

  const showPrev = curOffset > 0;
  const showNext = total === undefined || curOffset + 10 < total;
  if (showPrev || showNext) {
    if (showPrev) {
      const prevOff = Math.max(0, curOffset - 10);
      keyboard.text('« Назад', isShows ? `shows_calendar_${prevOff}` : `cal_page_${prevOff}_${currentFilter}`);
    }
    if (showNext) {
      const nextOff = curOffset + 10;
      keyboard.text('Ещё 10 »', isShows ? `shows_calendar_${nextOff}` : `cal_page_${nextOff}_${currentFilter}`);
    }
  }

  if (!isShows) {
    keyboard.row().text('📅 Сезон 2027', 'calendar_2027');
  }

  keyboard.row();
  keyboard.url(
    '🌐 На сайте',
    isShows
      ? `https://coursing-stats.ru/shows/archive/${targetYear}/`
      : `https://coursing-stats.ru/competitions/archive/${targetYear}/`,
  );

  keyboard.row();
  keyboard.text(`${unicodeIcons.back} Назад`, isShows ? 'shows_menu' : 'competitions_menu');
  return keyboard;
}

export function getCalendar2027Keyboard(
  isSubscribed: boolean = false,
  offset: number = 0,
  total: number = 42,
  currentFilter: 'all' | 'coursing' | 'racing' = 'all',
): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  keyboard
    .text(currentFilter === 'all' ? '✅ Все' : 'Все', 'filter_2027_all')
    .text(currentFilter === 'coursing' ? '✅ Курсинг' : 'Курсинг', 'filter_2027_coursing')
    .text(currentFilter === 'racing' ? '✅ Бега' : 'Бега', 'filter_2027_racing')
    .row();

  const currentOffset = Number(offset) || 0;
  if (currentOffset === 0 && total > 10) {
    keyboard.text('Следующие 10 »', `cal_2027_page_10_${currentFilter}`).row();
  } else if (currentOffset > 0) {
    const prevOffset = Math.max(0, currentOffset - 10);
    const nextOffset = currentOffset + 10;
    keyboard.text('« Предыдущие 10', `cal_2027_page_${prevOffset}_${currentFilter}`);
    if (nextOffset < total) {
      keyboard.text('Следующие 10 »', `cal_2027_page_${nextOffset}_${currentFilter}`);
    }
    keyboard.row();
  }

  const subText = isSubscribed ? '🔕 Отписаться' : '🔔 Подписаться';
  keyboard
    .text(subText, `cal_sub_toggle_2027_${currentOffset}_${currentFilter}`)
    .text('📋 Изменения', 'cal_changelog_2027')
    .row()
    .url('🌐 На сайте', 'https://coursing-stats.ru/competitions/archive/2027/')
    .text(`${unicodeIcons.back} Назад`, 'competitions_menu');
  return keyboard;
}

export function getCalendarChangelogKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .url('🌐 На сайте', 'https://coursing-stats.ru/competitions/archive/2027/')
    .row()
    .text(`${unicodeIcons.back} К плану 2027`, 'calendar_2027');
}

export function getFavoritesKeyboard(
  dogs: Array<{ id: number; name_lat?: string; name_ru?: string }>,
): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  dogs.forEach((dog, index) => {
    const label = `${index + 1}. ${shortDogLabel(dog.name_ru || dog.name_lat, `Собака ${dog.id}`, 24)}`;
    keyboard.text(label, `dog:${dog.id}`).row();
  });
  keyboard.text(`${unicodeIcons.back} Назад`, 'main_menu');
  return keyboard;
}

export function getDogCardKeyboard(
  dogId: string,
  backCallback: string = 'main_menu',
  options: { isFavorite?: boolean; dogName?: string } = {},
): InlineKeyboard {
  const favText = options.isFavorite ? '⭐ В избранном' : '☆ В избранное';
  const favCb = options.isFavorite ? `remove_favorite:${dogId}` : `add_favorite:${dogId}`;

  return new InlineKeyboard()
    .text(favText, favCb)
    .text('⚖️ Сравнить', `compare_start_${dogId}`)
    .row()
    .url('🌐 Профиль на сайте', `https://coursing-stats.ru/dog/${dogId}/`)
    .row()
    .text(`${unicodeIcons.back} Назад`, backCallback);
}

export function getInlineDogCardKeyboard(
  dogId: string,
  options: { isFavorite?: boolean } = {},
): InlineKeyboard {
  const favText = options.isFavorite ? '⭐ В избранном' : '☆ В избранное';
  const favCb = options.isFavorite ? `remove_favorite:${dogId}` : `add_favorite:${dogId}`;

  return new InlineKeyboard()
    .text(favText, favCb)
    .url('🌐 Профиль на сайте', `https://coursing-stats.ru/dog/${dogId}/`);
}
