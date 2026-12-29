import { Composer } from 'grammy';
import { CoursingStatsAPI } from '../../api';
import { getNavigationButtons, getFavoritesKeyboard } from '../../keyboards';
import { safeEditOrReply } from '../utils/safeEditOrReply';
import { escapeHtml } from '../utils/helpers';
import type { KVNamespace } from '../context';

export function createFavorites(api: CoursingStatsAPI, cache?: KVNamespace) {
  const favorites = new Composer();

  favorites.callbackQuery('favorites', async (ctx) => {
    const userId = ctx.from?.id.toString();
    if (!userId) return;

    if (!cache) {
      await safeEditOrReply(ctx, 'Функция избранного временно недоступна.', {
        reply_markup: getNavigationButtons('main_menu', 'main_menu'),
      }, cache);
      return;
    }

    const favoritesData = await cache.get(`favorites:${userId}`);
    if (!favoritesData) {
      await safeEditOrReply(
        ctx,
        'У вас пока нет избранных собак.\n\nДля добавления используйте кнопку «В избранное» в профиле собаки.',
        { reply_markup: getNavigationButtons('main_menu', 'main_menu') },
        cache,
      );
      return;
    }

    const dogIds = JSON.parse(favoritesData) as number[];
    if (dogIds.length === 0) {
      await safeEditOrReply(
        ctx,
        'У вас пока нет избранных собак.\n\nДля добавления используйте кнопку «В избранное» в профиле собаки.',
        { reply_markup: getNavigationButtons('main_menu', 'main_menu') },
        cache,
      );
      return;
    }

    await safeEditOrReply(ctx, '<b>Загрузка избранных собак...</b>', { parse_mode: 'HTML' }, cache);

    try {
      const dogs = await Promise.all(dogIds.map((id) => api.getDogById(id.toString())));
      const validDogs = dogs.filter((d): d is NonNullable<typeof d> => d !== null);

      if (validDogs.length === 0) {
        await safeEditOrReply(ctx, 'Не удалось загрузить данные избранных собак.', {
          reply_markup: getNavigationButtons('main_menu', 'main_menu'),
        }, cache);
        return;
      }

      let text = `<b>Избранные собаки (${validDogs.length})</b>\n\n`;
      const listDogs = validDogs.map((dogData) => dogData.dog);
      listDogs.forEach((dog, index) => {
        const name = dog.name_lat || dog.name_ru || 'N/A';
        const breed = dog.breed || 'N/A';
        text += `${index + 1}. ${escapeHtml(name)} (${escapeHtml(breed)})\n`;
      });
      text += '\nНажмите номер, чтобы открыть карточку:';

      await safeEditOrReply(ctx, text, {
        parse_mode: 'HTML',
        reply_markup: getFavoritesKeyboard(listDogs),
      }, cache);
    } catch {
      await safeEditOrReply(ctx, 'Ошибка при загрузке избранных собак.', {
        reply_markup: getNavigationButtons('main_menu', 'main_menu'),
      }, cache);
    }
  });

  return favorites;
}
