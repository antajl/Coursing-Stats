import { Composer } from 'grammy';
import { CoursingStatsAPI } from '../../api';
import { getNavigationButtons, getCompareKeyboard } from '../../keyboards';
import { validateDogId } from '../utils/validators';
import { formatDogCard } from '../utils/dogCard';
import { createCompareStateHandlers } from '../middleware';
import { safeEditOrReply } from '../commands';
import type { KVNamespace } from '../context';

export function createComparison(api: CoursingStatsAPI, cache?: KVNamespace) {
  const comparison = new Composer();
  const { setCompareState, getCompareState, clearCompareState } = createCompareStateHandlers(cache);

  comparison.callbackQuery(/^compare_start_(\d+)$/, async (ctx) => {
    const dogId = ctx.match![1];
    const userId = ctx.from?.id?.toString();

    if (!validateDogId(dogId)) {
      await ctx.answerCallbackQuery('Неверный ID собаки');
      return;
    }

    if (userId) {
      await setCompareState(userId, dogId);
    }

    await ctx.answerCallbackQuery('Введите кличку второй собаки');
    await safeEditOrReply(
      ctx,
      '⚖️ <b>Режим сравнения</b>\n\nВведите кличку второй собаки:',
      { parse_mode: 'HTML', reply_markup: getCompareKeyboard(dogId) },
      cache,
    );
  });

  comparison.callbackQuery('compare_cancel', async (ctx) => {
    const userId = ctx.from?.id?.toString();

    if (userId) {
      await clearCompareState(userId);
    }

    await ctx.answerCallbackQuery('Сравнение отменено');
    await safeEditOrReply(ctx, 'Сравнение отменено.', {
      reply_markup: getNavigationButtons('main_menu', 'main_menu')
    }, cache);
  });

  comparison.callbackQuery(/^compare_select_(\d+)$/, async (ctx) => {
    const secondDogId = ctx.match![1];
    const userId = ctx.from?.id?.toString();

    if (!validateDogId(secondDogId)) {
      await ctx.answerCallbackQuery('Неверный ID собаки');
      return;
    }

    if (!userId) return;

    const firstDogId = await getCompareState(userId);
    if (!firstDogId) {
      await ctx.answerCallbackQuery('Режим сравнения не активен');
      return;
    }

    try {
      const dog1 = await api.getDogById(firstDogId);
      const dog2 = await api.getDogById(secondDogId);
      // Sequential loads keep peak Worker RAM low when dog-details shards are large (~3.8 MB each)
      const shows1 = await api.getShowSummaryForCompetitionDog(firstDogId);
      const shows2 = await api.getShowSummaryForCompetitionDog(secondDogId);

      if (!dog1 || !dog2) {
        await ctx.answerCallbackQuery('Не удалось загрузить данные собак');
        return;
      }

      let text =
        `<b>⚖️ Сравнение собак</b>\n\n` +
        `<b>1.</b> ${formatDogCard(dog1, { shows: shows1 })}\n\n` +
        `<b>2.</b> ${formatDogCard(dog2, { shows: shows2 })}`;
      if (text.length > 4096) {
        text = text.slice(0, 4090) + '…';
      }

      await safeEditOrReply(ctx, text, {
        parse_mode: 'HTML',
        link_preview_options: { is_disabled: true },
        reply_markup: getNavigationButtons('main_menu', 'main_menu')
      }, cache);

      await clearCompareState(userId);
    } catch (error) {
      await ctx.answerCallbackQuery('Ошибка при загрузке данных');
    }
  });

  return comparison;
}
