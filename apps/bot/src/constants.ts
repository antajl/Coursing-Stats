/**
 * Все callback_data, которые обрабатывают handlers.
 * Контракт-тест keyboards ↔ handlers сверяется с этим списком.
 */
export const HANDLER_CALLBACK_PATTERNS: RegExp[] = [
  /^main_menu$/,
  /^search_dog$/,
  /^about$/,
  /^competitions_menu$/,
  /^shows_menu$/,
  /^guide_menu$/,
  /^back$/,
  /^cancel_search$/,
  /^ratings$/,
  /^rating_(coursing|racing|shows)$/,
  /^rating_(coursing)_(score|placement|elo)$/,
  /^rating_(coursing|racing)_(score|placement|elo)_years$/,
  /^rating_shows_years$/,
  /^rating_shows_\d{4}$/,
  /^rating_shows_\d{4}_\d+$/,
  /^rating_(coursing|racing)_(score|placement|elo)_\d{4}$/,
  /^rating_(coursing|racing)_(score|placement|elo)_all$/,
  /^rating_(coursing|racing)_(score|placement|elo)_\d{4}_\d+$/,
  /^rating_(coursing|racing)_(score|placement|elo)_all_\d+$/,
  /^calendar$/,
  /^calendar_2027$/,
  /^filter_2027_(all|coursing|racing)$/,
  /^cal_2027_page_\d+_(all|coursing|racing)$/,
  /^cal_page_\d+_(all|coursing|racing)$/,
  /^cal_sub_toggle_2027(?:_\d+_(all|coursing|racing))?$/,
  /^cal_changelog_2027$/,
  /^filter_all$/,
  /^filter_coursing$/,
  /^filter_racing$/,
  /^filter_shows$/,
  /^shows_calendar(?:_\d+)?$/,
  /^calendar_\d+$/,
  /^favorites$/,
  /^donino_records$/,
  /^donino_speed$/,
  /^donino_coursing$/,
  /^dog:\d+$/,
  /^add_favorite:\d+$/,
  /^remove_favorite:\d+$/,
  /^compare_start_\d+$/,
  /^compare_select_\d+$/,
  /^compare_cancel$/,
  /^guide_titles$/,
  /^guide_shows$/,
  /^guide_donino$/,
  /^guide_protocol$/,
  /^guide_rating$/,
  /^guide_site$/,
  /^judges$/,
  /^judges_competition(?:_\d+)?$/,
  /^judges_show(?:_\d+)?$/,
  /^tracker_menu$/,
  /^trk_/,
];

export function matchesHandlerCallback(callbackData: string): boolean {
  return HANDLER_CALLBACK_PATTERNS.some((pattern) => pattern.test(callbackData));
}

/** Deep link в личку бота: /start dog_{id} */
export function botStartLink(startParam: string, botUsername = 'coursing_stats_bot'): string {
  return `https://t.me/${botUsername}?start=${encodeURIComponent(startParam)}`;
}

export const BOT_USERNAME = 'coursing_stats_bot';

/** Баннеры меню: webp на Pages `/bot/*` (см. public/bot + frontend sync). */
const BOT_PHOTO_VERSION = '3';
const botPhoto = (path: string) =>
  `https://coursing-stats.ru/bot/${path}?v=${BOT_PHOTO_VERSION}`;

export const BOT_PHOTOS = {
  home: botPhoto('banner.webp'),
  competitions: botPhoto('banners/competitions.webp'),
  shows: botPhoto('banners/shows.webp'),
  guide: botPhoto('banners/guide.webp'),
  donino: botPhoto('banners/donino.webp'),
} as const;
