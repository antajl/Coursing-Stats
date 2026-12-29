import { getInlineDogCardKeyboard } from './keyboards';
import { formatDogCard, type ShowDogCardSummary } from './handlers/utils/dogCard';
import { formatShowAward } from './handlers/utils/showBadges';
import type { DogData } from './types';
import {
  DONINO_INLINE_KEYWORDS,
  DONINO_SPEED_KEYWORDS,
  DONINO_RACING_KEYWORDS,
  type DoninoDiscipline,
  type DoninoDogHit,
  parseDoninoDiscipline,
  parseDoninoInlineQuery,
  isDoninoInlineQuery,
  collectDoninoBreeds,
  matchDoninoBreeds,
  matchExactDoninoBreeds,
  getSpeedKmh,
  buildDoninoSpeedTimeline,
  buildDoninoCoursingTimeline,
  bestDoninoSpeedRecords,
  bestDoninoCoursingRecords,
  findDoninoDogsByName,
  formatDoninoDate,
  formatDoninoSex,
  doninoMarkup,
  doninoDogMarkup,
  buildDoninoNotFoundResult,
  buildDoninoBreedNotFoundResult,
  buildInlineDoninoDogResults,
  buildInlineDoninoResults,
  formatDoninoTopChatText,
  formatDoninoDogChatText,
} from './inlineDonino';

export {
  DONINO_INLINE_KEYWORDS,
  DONINO_SPEED_KEYWORDS,
  DONINO_RACING_KEYWORDS,
  type DoninoDiscipline,
  type DoninoDogHit,
  parseDoninoDiscipline,
  parseDoninoInlineQuery,
  isDoninoInlineQuery,
  collectDoninoBreeds,
  matchDoninoBreeds,
  matchExactDoninoBreeds,
  getSpeedKmh,
  buildDoninoSpeedTimeline,
  buildDoninoCoursingTimeline,
  bestDoninoSpeedRecords,
  bestDoninoCoursingRecords,
  findDoninoDogsByName,
  formatDoninoDate,
  formatDoninoSex,
  doninoMarkup,
  doninoDogMarkup,
  buildDoninoNotFoundResult,
  buildDoninoBreedNotFoundResult,
  buildInlineDoninoDogResults,
  buildInlineDoninoResults,
  formatDoninoTopChatText,
  formatDoninoDogChatText,
};

export function buildInlineDogResult(
  dogData: DogData,
  options: { shows?: ShowDogCardSummary | null; isFavorite?: boolean } = {},
) {
  const dog = dogData.dog;
  const name = dog.name_lat || dog.name_ru || 'Без клички';
  const breed = dog.breed || 'Порода не указана';
  const c = dog.coursing_stats;
  const r = dog.racing_stats;
  const shows = options.shows;

  const descriptionParts: string[] = [];

  const cMedals: string[] = [];
  if (c.gold > 0) cMedals.push(`🥇${c.gold}`);
  if (c.silver > 0) cMedals.push(`🥈${c.silver}`);
  if (c.bronze > 0) cMedals.push(`🥉${c.bronze}`);
  if ((c.total_starts ?? 0) > 0 || cMedals.length > 0) {
    descriptionParts.push(
      `Курсинг: ${c.total_starts ?? 0}${cMedals.length > 0 ? ` (${cMedals.join(' ')})` : ''}`,
    );
  }

  const rMedals: string[] = [];
  if (r.gold > 0) rMedals.push(`🥇${r.gold}`);
  if (r.silver > 0) rMedals.push(`🥈${r.silver}`);
  if (r.bronze > 0) rMedals.push(`🥉${r.bronze}`);
  if (r.best_speed != null) {
    descriptionParts.push(
      `Бега: ${r.best_speed} км/ч${rMedals.length > 0 ? ` (${rMedals.join(' ')})` : ''}`,
    );
  } else if ((r.total_starts ?? 0) > 0 || rMedals.length > 0) {
    descriptionParts.push(
      `Бега: ${r.total_starts ?? 0}${rMedals.length > 0 ? ` (${rMedals.join(' ')})` : ''}`,
    );
  }

  if (shows && shows.total_shows > 0) {
    descriptionParts.push(
      shows.best_award
        ? `Выставки: ${formatShowAward(shows.best_award)}`
        : `Выставок: ${shows.total_shows}`,
    );
  }

  return {
    type: 'article' as const,
    id: dog.id.toString(),
    title: `${name} (${breed})`,
    description: descriptionParts.join(' · ') || 'Нет участий',
    input_message_content: {
      message_text: formatDogCard(dogData, { shows }),
      parse_mode: 'HTML' as const,
      link_preview_options: { is_disabled: true },
    },
    reply_markup: getInlineDogCardKeyboard(dog.id.toString(), {
      isFavorite: options.isFavorite,
    }),
  };
}
