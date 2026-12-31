import { Composer } from 'grammy';
import { CoursingStatsAPI } from '../../api';
import { getNavigationButtons, getDogCardKeyboard, getInlineDogCardKeyboard } from '../../keyboards';
import { validateDogId } from '../utils/validators';
import { buildDogCardPresentation } from '../utils/presentDogCard';
import { safeEditOrReply } from '../commands';
import type { KVNamespace } from '../context';

function extractBackCallback(ctx: any): string {
  const rows = ctx.callbackQuery?.message?.reply_markup?.inline_keyboard;
  if (!Array.isArray(rows)) return 'main_menu';
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;
    for (const btn of row) {
      if (btn && typeof btn.callback_data === 'string' && typeof btn.text === 'string' && btn.text.includes('Назад')) {
        return btn.callback_data;
      }
    }
  }
  return 'main_menu';
}

/**
 * Обработчики профилей собак
 */
export function createDogs(api: CoursingStatsAPI, cache?: KVNamespace) {
  const dogs = new Composer();

  dogs.callbackQuery(/^dog:(\d+)$/, async (ctx) => {
    const dogId = ctx.match![1];

    if (!validateDogId(dogId)) {
      await safeEditOrReply(
        ctx,
        'Неверный ID собаки.\n\nПожалуйста, выберите собаку из списка.',
        { reply_markup: getNavigationButtons('main_menu', 'main_menu') },
        cache,
      );
      return;
    }

    try {
      const dogData = await api.getDogById(dogId);

      if (!dogData) {
        await safeEditOrReply(
          ctx,
          'Собака не найдена.',
          { reply_markup: getNavigationButtons('main_menu', 'main_menu') },
          cache,
        );
        return;
      }

      const back = ctx.callbackQuery.message?.text?.includes('Избранные')
        ? 'favorites'
        : 'main_menu';
      const card = await buildDogCardPresentation(api, dogData, {
        cache,
        userId: ctx.from?.id?.toString(),
        backCallback: back,
      });

      await safeEditOrReply(ctx, card.text, {
        parse_mode: 'HTML',
        link_preview_options: { is_disabled: true },
        reply_markup: card.reply_markup,
      }, cache);
    } catch (error) {
      await safeEditOrReply(
        ctx,
        'Ошибка при загрузке профиля собаки.',
        { reply_markup: getNavigationButtons('main_menu', 'main_menu') },
        cache,
      );
    }
  });

  dogs.callbackQuery(/^add_favorite:(\d+)$/, async (ctx) => {
    const dogId = ctx.match![1];
    const userId = ctx.from?.id.toString();

    if (!userId || !cache) {
      await ctx.answerCallbackQuery('Ошибка при добавлении в избранное');
      return;
    }

    if (!validateDogId(dogId)) {
      await ctx.answerCallbackQuery('Неверный ID собаки');
      return;
    }

    const favoritesKey = `favorites:${userId}`;
    const favoritesData = await cache.get(favoritesKey);
    let dogIds: number[] = [];
    if (favoritesData) {
      try {
        const parsed = JSON.parse(favoritesData);
        if (Array.isArray(parsed)) dogIds = parsed.filter((n): n is number => typeof n === 'number' && Number.isFinite(n));
      } catch {
        dogIds = [];
      }
    }

    const parsedId = parseInt(dogId, 10);
    if (!dogIds.includes(parsedId)) {
      if (dogIds.length >= 20) {
        await ctx.answerCallbackQuery('Максимум 20 собак в избранном');
        return;
      }
      dogIds.push(parsedId);
      await cache.put(favoritesKey, JSON.stringify(dogIds), { expirationTtl: 60 * 60 * 24 * 30 });
      await ctx.answerCallbackQuery('Добавлено в избранное');
    } else {
      await ctx.answerCallbackQuery('Уже в избранном');
    }

    const isInlineMessage = Boolean(ctx.callbackQuery?.inline_message_id);
    const backCallback = extractBackCallback(ctx);
    try {
      await ctx.editMessageReplyMarkup({
        reply_markup: isInlineMessage
          ? getInlineDogCardKeyboard(dogId, { isFavorite: true })
          : getDogCardKeyboard(dogId, backCallback, { isFavorite: true }),
      });
    } catch {
      // Message may be too old / not editable — ignore
    }
  });

  dogs.callbackQuery(/^remove_favorite:(\d+)$/, async (ctx) => {
    const dogId = ctx.match![1];
    const userId = ctx.from?.id.toString();

    if (!userId || !cache) {
      await ctx.answerCallbackQuery('Ошибка при удалении из избранного');
      return;
    }

    if (!validateDogId(dogId)) {
      await ctx.answerCallbackQuery('Неверный ID собаки');
      return;
    }

    const favoritesKey = `favorites:${userId}`;
    const favoritesData = await cache.get(favoritesKey);
    let dogIds: number[] = [];
    if (favoritesData) {
      try {
        const parsed = JSON.parse(favoritesData);
        if (Array.isArray(parsed)) dogIds = parsed.filter((n): n is number => typeof n === 'number' && Number.isFinite(n));
      } catch {
        dogIds = [];
      }
    }

    const index = dogIds.indexOf(parseInt(dogId, 10));
    if (index > -1) {
      dogIds.splice(index, 1);
      await cache.put(favoritesKey, JSON.stringify(dogIds), { expirationTtl: 60 * 60 * 24 * 30 });
      await ctx.answerCallbackQuery('Удалено из избранного');
    } else {
      await ctx.answerCallbackQuery('Не в избранном');
    }

    const isInlineMessage = Boolean(ctx.callbackQuery?.inline_message_id);
    const backCallback = extractBackCallback(ctx);
    try {
      await ctx.editMessageReplyMarkup({
        reply_markup: isInlineMessage
          ? getInlineDogCardKeyboard(dogId, { isFavorite: false })
          : getDogCardKeyboard(dogId, backCallback, { isFavorite: false }),
      });
    } catch {
      // Message may be too old / not editable — ignore
    }
  });

  return dogs;
}
