import type { DogData } from '../../types';
import { escapeHtml } from './helpers';
import { formatShowAward, formatShowTitlesInline } from './showBadges';

/** Краткая сводка выставок (отдельный namespace show id). */
export type ShowDogCardSummary = {
  total_shows: number;
  best_award: string | null;
  /** Ключи наград с ненулевым счётчиком, в порядке престижа как на сайте. */
  title_keys: string[];
  /** Счётчики по ключу (для ×N если больше 1). */
  title_counts?: Record<string, number>;
};

export type FormatDogCardOptions = {
  shows?: ShowDogCardSummary | null;
};

function hasDisciplineActivity(stats: {
  total_starts: number;
  gold: number;
  silver: number;
  bronze: number;
}): boolean {
  return (
    (stats.total_starts ?? 0) > 0 ||
    (stats.gold ?? 0) > 0 ||
    (stats.silver ?? 0) > 0 ||
    (stats.bronze ?? 0) > 0
  );
}

function formatShowTitleLines(shows: ShowDogCardSummary): string[] {
  const counts = shows.title_counts ?? {};
  const hasCounts = Object.keys(counts).length > 0;
  const source = hasCounts ? counts : shows.title_keys;
  const formatted = formatShowTitlesInline(source);
  return formatted !== '—' ? [formatted] : [];
}

/**
 * Краткая карточка собаки (aggregates only — без списка участий).
 * Медали курсинга и бегов раздельно; чистая блочная вёрстка с blockquote.
 */
export function formatDogCard(dogData: DogData, options: FormatDogCardOptions = {}): string {
  const dog = dogData.dog;
  const name = escapeHtml((dog.name_lat || dog.name_ru || 'Без клички').trim());
  const breed = escapeHtml((dog.breed || 'Порода не указана').trim());
  const c = dog.coursing_stats;
  const r = dog.racing_stats;
  const shows = options.shows;

  const lines: string[] = [
    `<b>${name}</b>`,
    `<i>${breed}</i>`,
  ];

  let hasAnyBlock = false;

  if (hasDisciplineActivity(c) || c.best_score != null || c.best_judge_score != null) {
    hasAnyBlock = true;
    const bestScore = c.best_score != null ? String(c.best_score) : '—';
    const bestJudge = c.best_judge_score != null ? String(c.best_judge_score) : '—';

    let avgScoreStr: string | null = null;
    if (dogData.competitions && dogData.competitions.length > 0) {
      const coursingComps = dogData.competitions.filter(
        (comp: any) =>
          (comp.event_type === 'coursing' || comp.event_type === 'bzmp') &&
          typeof comp.total_score === 'number',
      );
      if (coursingComps.length > 0) {
        const sum = coursingComps.reduce((acc: number, cur: any) => acc + (cur.total_score as number), 0);
        avgScoreStr = String(Math.round((sum / coursingComps.length) * 10) / 10);
      }
    }
    if (!avgScoreStr && c.avg_judge_score != null) {
      avgScoreStr = String(c.avg_judge_score);
    }

    const scoreParts = ['Лучший балл: ' + bestScore];
    if (avgScoreStr) {
      scoreParts.push('Средний: ' + avgScoreStr);
    }

    const coursingBlock = [
      '<b>Курсинг</b>',
      '• Участий: ' + c.total_starts,
      '• ' + scoreParts.join(' · '),
      '• Лучшая оценка судьи: ' + bestJudge,
      '• Медали: 🥇 ' + c.gold + '  🥈 ' + c.silver + '  🥉 ' + c.bronze,
    ].join('\n');
    lines.push('', '<blockquote>' + coursingBlock + '</blockquote>');
  }

  if (hasDisciplineActivity(r) || r.best_speed != null) {
    hasAnyBlock = true;
    const bestSpeed = r.best_speed != null ? r.best_speed + ' км/ч' : '—';
    const avgSpeed = r.avg_speed != null ? r.avg_speed + ' км/ч' : null;

    const speedParts = ['Макс. скорость: ' + bestSpeed];
    if (avgSpeed) {
      speedParts.push('Средняя: ' + avgSpeed);
    }

    const racingBlock = [
      '<b>Бега борзых</b>',
      '• Участий: ' + r.total_starts,
      '• ' + speedParts.join(' · '),
      '• Медали: 🥇 ' + r.gold + '  🥈 ' + r.silver + '  🥉 ' + r.bronze,
    ].join('\n');
    lines.push('', '<blockquote>' + racingBlock + '</blockquote>');
  }

  if (shows && shows.total_shows > 0) {
    hasAnyBlock = true;
    const titleLines = formatShowTitleLines(shows).map((line) => escapeHtml(line));
    const showsBlock = [
      '<b>Выставки РКФ</b>',
      '• Участий: ' + shows.total_shows + ' · Высшая награда: ' + escapeHtml(formatShowAward(shows.best_award)),
      ...(titleLines.length > 0 ? ['• Титулы: ' + titleLines.join(', ')] : []),
    ].join('\n');
    const quoteTag = titleLines.length > 0 ? 'blockquote expandable' : 'blockquote';
    lines.push('', '<' + quoteTag + '>' + showsBlock + '</' + quoteTag.split(' ')[0] + '>');
  }

  if (dog.aggression_count && dog.aggression_count > 0) {
    hasAnyBlock = true;
    const count = dog.aggression_count;
    const isRepeat = count >= 2;
    const warningText = isRepeat
      ? `Повторная агрессия (рецидив: ${count})`
      : 'Дисквалификация за агрессию (1)';
    const safetyBlock = [
      '<b>Безопасность на трассе</b>',
      `• ⚠️ ${warningText}`,
    ].join('\n');
    lines.push('', '<blockquote>' + safetyBlock + '</blockquote>');
  }

  if (!hasAnyBlock) {
    lines.push('', '<i>В базе пока нет записей об участиях.</i>');
  }

  return lines.join('\n').trim();
}
