import { Rating, RatingItem } from '../../types';
import { escapeHtml, getDisplayName, plural } from '../utils/helpers';
import { formatShowTitlesInline } from '../utils/showBadges';

export function getRankBadge(globalIndex: number): string {
  if (globalIndex === 0) return '🥇';
  if (globalIndex === 1) return '🥈';
  if (globalIndex === 2) return '🥉';
  return `${globalIndex + 1}.`;
}

function rangeLabel(offset: number, count: number): string {
  if (offset === 0) return `Топ-${count}`;
  return `Места ${offset + 1}–${offset + count}`;
}

export function formatRacingRatings(ratingList: Rating[], yearLabel: string, offset: number = 0): string {
  let text = `<b>${rangeLabel(offset, ratingList.length)} по скорости · Бега борзых (${escapeHtml(yearLabel)})</b>\n\n`;
  text += `<i>Рейтинг по лучшей скорости (км/ч), отдельно от медалей и очков CS</i>\n\n`;
  ratingList.forEach((rating, index) => {
    const badge = getRankBadge(offset + index);
    const name = escapeHtml(getDisplayName(rating));
    const breed = rating.breed ? ` · <i>${escapeHtml(rating.breed)}</i>` : '';
    const best = rating.best_speed != null ? rating.best_speed.toFixed(2) : '—';
    const avg = rating.avg_speed != null ? rating.avg_speed.toFixed(2) : '—';
    const startsText =
      rating.total_starts != null
        ? `${rating.total_starts} ${plural(rating.total_starts, 'забег', 'забега', 'забегов')}`
        : '—';

    text += `${badge} <b>${name}</b>${breed}\n`;
    text += `<code>Лучшая: ${best} км/ч · ср. ${avg} · ${startsText}</code>\n\n`;
  });
  return text;
}

export function formatEloRatings(ratingList: Rating[], yearLabel: string, offset: number = 0): string {
  let text = `<b>${rangeLabel(offset, ratingList.length)} Elo-рейтинг · Курсинг (${escapeHtml(yearLabel)})</b>\n\n`;
  text += `<i>Динамический рейтинг силы соперников (Elo-v2), отдельно от медалей и CS</i>\n\n`;
  ratingList.forEach((rating, index) => {
    const badge = getRankBadge(offset + index);
    const name = escapeHtml(getDisplayName(rating));
    const breed = rating.breed ? ` · <i>${escapeHtml(rating.breed)}</i>` : '';
    const elo = rating.elo_rating ?? '—';
    const racesVal = rating.elo_races ?? rating.total_starts;
    const racesText =
      racesVal != null ? `${racesVal} ${plural(racesVal, 'забег', 'забега', 'забегов')}` : '—';

    text += `${badge} <b>${name}</b>${breed}\n`;
    text += `<code>Рейтинг: ${elo} Elo · ${racesText}</code>\n\n`;
  });
  return text;
}

export function formatCoursingRatings(
  ratingList: Rating[],
  category: string,
  yearLabel: string,
  offset: number = 0,
): string {
  if (category === 'elo') {
    return formatEloRatings(ratingList, yearLabel, offset);
  }
  const catLabel = category === 'score' ? 'по очкам' : 'по медалям';
  let text = `<b>${rangeLabel(offset, ratingList.length)} ${catLabel} · Курсинг (${escapeHtml(yearLabel)})</b>\n\n`;
  if (category === 'score') {
    text += `<i>Индекс — усреднённая оценка судей за все участия</i>\n\n`;
  }
  ratingList.forEach((rating, index) => {
    const badge = getRankBadge(offset + index);
    const name = escapeHtml(getDisplayName(rating));
    const breed = rating.breed ? ` · <i>${escapeHtml(rating.breed)}</i>` : '';
    const startsText =
      rating.total_starts != null
        ? `${rating.total_starts} ${plural(rating.total_starts, 'участие', 'участия', 'участий')}`
        : '—';

    text += `${badge} <b>${name}</b>${breed}\n`;
    if (category === 'score') {
      const score = rating.rating_score ?? rating.score ?? rating.total_score ?? '—';
      const best = rating.best_score ?? '—';
      const avg = rating.avg_judge_score ?? '—';
      text += `<code>Индекс: ${score} · ср. ${avg} · макс. ${best} · ${startsText}</code>\n\n`;
    } else {
      const gold = rating.gold || 0;
      const silver = rating.silver || 0;
      const bronze = rating.bronze || 0;
      text += `<code>🥇 ${gold}  🥈 ${silver}  🥉 ${bronze} · ${startsText}</code>\n\n`;
    }
  });
  return text;
}

export function formatShowsRatings(shows: RatingItem[], yearLabel: string, offset: number = 0): string {
  let text = `<b>${rangeLabel(offset, shows.length)} выставок РКФ (${escapeHtml(yearLabel)})</b>\n\n`;
  shows.forEach((dog, index) => {
    const badge = getRankBadge(offset + index);
    const name = escapeHtml(dog.name_lat || dog.name_ru || dog.name || 'Без клички');
    const showCount = dog.show_count || dog.total_shows || dog.competition_count || 0;
    const countLabel = `${showCount} ${plural(showCount, 'выставка', 'выставки', 'выставок')}`;
    const titleText = formatShowTitlesInline(dog.titles, 6);
    text += `${badge} <b>${name}</b>\n`;
    text += `   ${countLabel} · ${escapeHtml(titleText)}\n\n`;
  });
  return text;
}
