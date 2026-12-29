import { Composer } from 'grammy';
import { CoursingStatsAPI } from '../../api';
import { getNavigationButtons, getJudgesKeyboard } from '../../keyboards';
import { safeEditOrReply } from '../utils/safeEditOrReply';
import { escapeHtml } from '../utils/helpers';
import { RatingItem } from '../../types';
import type { KVNamespace } from '../context';

export function createJudges(api: CoursingStatsAPI, cache?: KVNamespace) {
  const judges = new Composer();

  async function renderCompetitionJudges(ctx: any, backTarget: string) {
    await safeEditOrReply(ctx, '<b>Загрузка рейтинга судей...</b>', { parse_mode: 'HTML' }, cache);
    const judgesList = await api.getJudgesSummary();

    if (!judgesList || judgesList.length === 0) {
      await safeEditOrReply(ctx, 'Не удалось загрузить рейтинг судей', {
        reply_markup: getNavigationButtons(backTarget, 'main_menu'),
      }, cache);
      return;
    }

    let text = '<b>Топ-10 судей соревнований</b>\n\n';
    judgesList.slice(0, 10).forEach((judge: any, index: number) => {
      const name = judge.name || judge.judge_name || judge.name_ru || judge.name_lat || 'N/A';
      const evs = judge.unique_events || judge.rings || judge.total_rings || 0;
      const dogs = judge.unique_dogs ? ` (${judge.unique_dogs} собак)` : '';
      text += `${index + 1}. <b>${escapeHtml(name)}</b> — ${evs} соревнований${dogs}\n`;
    });

    await safeEditOrReply(ctx, text, {
      parse_mode: 'HTML',
      reply_markup: getJudgesKeyboard('competition'),
    }, cache);
  }

  judges.callbackQuery('judges', (ctx) => renderCompetitionJudges(ctx, 'main_menu'));
  judges.callbackQuery('judges_competition', (ctx) => renderCompetitionJudges(ctx, 'judges'));

  judges.callbackQuery('judges_show', async (ctx) => {
    await safeEditOrReply(ctx, '<b>Загрузка рейтинга судей выставок...</b>', { parse_mode: 'HTML' }, cache);
    const judgesList = await api.getShowJudges();

    if (!judgesList || judgesList.length === 0) {
      await safeEditOrReply(ctx, 'Не удалось загрузить рейтинг судей выставок', {
        reply_markup: getNavigationButtons('judges', 'main_menu'),
      }, cache);
      return;
    }

    let text = '<b>Топ-10 судей выставок</b>\n\n';
    judgesList.slice(0, 10).forEach((judge: RatingItem, index: number) => {
      const name = judge.judge_name || judge.name_lat || judge.name_ru || judge.name || 'N/A';
      const rings = judge.rings || judge.total_rings || judge.ring_count || 0;
      text += `${index + 1}. ${escapeHtml(name)} - ${rings} рингов\n`;
    });

    await safeEditOrReply(ctx, text, {
      parse_mode: 'HTML',
      reply_markup: getJudgesKeyboard('shows'),
    }, cache);
  });

  return judges;
}
