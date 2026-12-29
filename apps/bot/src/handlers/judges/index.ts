import { Composer } from 'grammy';
import { CoursingStatsAPI } from '../../api';
import { getNavigationButtons, getJudgesKeyboard } from '../../keyboards';
import { safeEditOrReply } from '../utils/safeEditOrReply';
import { escapeHtml, plural } from '../utils/helpers';
import type { KVNamespace } from '../context';

const JUDGES_PAGE_SIZE = 10;

export function createJudges(api: CoursingStatsAPI, cache?: KVNamespace) {
  const judges = new Composer();

  async function renderCompetitionJudges(ctx: any, offset: number = 0) {
    await safeEditOrReply(ctx, '<b>Загрузка рейтинга судей...</b>', { parse_mode: 'HTML' }, cache);
    const judgesList = await api.getJudgesSummary();

    if (!judgesList || judgesList.length === 0) {
      await safeEditOrReply(ctx, 'Не удалось загрузить рейтинг судей.', {
        reply_markup: getNavigationButtons('competitions_menu', 'main_menu'),
      }, cache);
      return;
    }

    const slice = judgesList.slice(offset, offset + JUDGES_PAGE_SIZE);
    const header =
      offset === 0
        ? '<b>⚖️ Топ-10 судей соревнований</b>\n\n'
        : `<b>⚖️ Судьи соревнований (${offset + 1}–${offset + slice.length} из ${judgesList.length})</b>\n\n`;

    let text = header;
    slice.forEach((judge: any, index: number) => {
      const name = judge.name || judge.judge_name || judge.name_ru || judge.name_lat || 'Без имени';
      const evs = Number(judge.unique_events || judge.rings || judge.total_rings || 0);
      const evLabel = `${evs} ${plural(evs, 'состязание', 'состязания', 'состязаний')}`;
      const avgPart =
        typeof judge.avg_score === 'number' && Number.isFinite(judge.avg_score)
          ? ` · ср. ${judge.avg_score.toFixed(1)}/20`
          : '';
      const dogsPart = judge.unique_dogs
        ? ` · ${judge.unique_dogs} ${plural(judge.unique_dogs, 'собака', 'собаки', 'собак')}`
        : '';
      text += `${offset + index + 1}. <b>${escapeHtml(name)}</b>\n   <code>${evLabel}${avgPart}${dogsPart}</code>\n\n`;
    });

    await safeEditOrReply(ctx, text, {
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
      reply_markup: getJudgesKeyboard('competition', offset, judgesList.length),
    }, cache);
  }

  async function renderShowJudges(ctx: any, offset: number = 0) {
    await safeEditOrReply(ctx, '<b>Загрузка рейтинга судей выставок...</b>', { parse_mode: 'HTML' }, cache);
    const judgesList = await api.getShowJudges();

    if (!judgesList || judgesList.length === 0) {
      await safeEditOrReply(ctx, 'Не удалось загрузить рейтинг судей выставок.', {
        reply_markup: getNavigationButtons('shows_menu', 'main_menu'),
      }, cache);
      return;
    }

    const slice = judgesList.slice(offset, offset + JUDGES_PAGE_SIZE);
    const header =
      offset === 0
        ? '<b>⚖️ Топ-10 судей выставок</b>\n\n'
        : `<b>⚖️ Судьи выставок (${offset + 1}–${offset + slice.length} из ${judgesList.length})</b>\n\n`;

    let text = header;
    slice.forEach((judge: any, index: number) => {
      const name = judge.display_name || judge.judge_name || judge.name_lat || judge.name_ru || judge.name || 'Без имени';
      const rings = Number(judge.total_judged || judge.rings || judge.total_rings || judge.ring_count || 0);
      const ringsLabel = `${rings} ${plural(rings, 'ринг', 'ринга', 'рингов')}`;
      const excPart =
        typeof judge.excellent_rate === 'number' && Number.isFinite(judge.excellent_rate)
          ? ` · ${(judge.excellent_rate * 100).toFixed(1)}% «Отл.»`
          : '';
      const dogsPart = judge.total_dogs
        ? ` · ${judge.total_dogs} ${plural(judge.total_dogs, 'собака', 'собаки', 'собак')}`
        : '';
      text += `${offset + index + 1}. <b>${escapeHtml(name)}</b>\n   <code>${ringsLabel}${excPart}${dogsPart}</code>\n\n`;
    });

    await safeEditOrReply(ctx, text, {
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
      reply_markup: getJudgesKeyboard('shows', offset, judgesList.length),
    }, cache);
  }

  judges.callbackQuery('judges', (ctx) => renderCompetitionJudges(ctx, 0));
  judges.callbackQuery('judges_competition', (ctx) => renderCompetitionJudges(ctx, 0));
  judges.callbackQuery(/^judges_competition_(\d+)$/, (ctx) =>
    renderCompetitionJudges(ctx, parseInt(ctx.match![1], 10) || 0),
  );
  judges.callbackQuery('judges_show', (ctx) => renderShowJudges(ctx, 0));
  judges.callbackQuery(/^judges_show_(\d+)$/, (ctx) =>
    renderShowJudges(ctx, parseInt(ctx.match![1], 10) || 0),
  );

  return judges;
}
