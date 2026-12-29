import { Composer } from 'grammy';
import { CoursingStatsAPI } from '../../api';
import { getNavigationButtons, getFavoritesKeyboard } from '../../keyboards';
import { safeEditOrReply } from '../utils/safeEditOrReply';
import { escapeHtml } from '../utils/helpers';
import type { KVNamespace } from '../context';

export async function renderFavorites(
  ctx: any,
  api: CoursingStatsAPI,
  cache?: KVNamespace,
): Promise<void> {
  const userId = ctx.from?.id?.toString();
  if (!userId) return;

  if (!cache) {
    await safeEditOrReply(ctx, 'Функция избранного временно недоступна.', {
      reply_markup: getNavigationButtons('main_menu', 'main_menu'),
    }, cache);
    return;
  }

  const favoritesData = await cache.get(`favorites:${userId}`);
  const dogIds = favoritesData ? (JSON.parse(favoritesData) as number[]) : [];
  if (dogIds.length === 0) {
    await safeEditOrReply(
      ctx,
      'У вас пока нет избранных собак.\n\nОткройте профиль любой собаки и нажмите «В избранное».',
      { reply_markup: getNavigationButtons('main_menu', 'main_menu') },
      cache,
    );
    return;
  }

  await safeEditOrReply(ctx, '<b>Загрузка избранных собак...</b>', { parse_mode: 'HTML' }, cache);

  try {
    const dogs = await Promise.all(dogIds.slice(0, 20).map((id) => api.getDogById(id.toString())));
    const validDogs = dogs.filter((d): d is NonNullable<typeof d> => d !== null);

    if (validDogs.length === 0) {
      await safeEditOrReply(ctx, 'Не удалось загрузить данные избранных собак.', {
        reply_markup: getNavigationButtons('main_menu', 'main_menu'),
      }, cache);
      return;
    }

    let text = `<b>⭐ Избранные собаки (${validDogs.length})</b>\n\n`;
    const listDogs = validDogs.map((dogData) => dogData.dog);
    listDogs.forEach((dog, index) => {
      const name = dog.name_ru || dog.name_lat || 'Без клички';
      const breed = dog.breed || 'Порода не указана';
      text += `${index + 1}. <b>${escapeHtml(name)}</b> · <i>${escapeHtml(breed)}</i>\n`;
    });
    text += '\nВыберите собаку, чтобы открыть карточку:';

    await safeEditOrReply(ctx, text, {
      parse_mode: 'HTML',
      reply_markup: getFavoritesKeyboard(listDogs),
    }, cache);
  } catch {
    await safeEditOrReply(ctx, 'Ошибка при загрузке избранных собак.', {
      reply_markup: getNavigationButtons('main_menu', 'main_menu'),
    }, cache);
  }
}

export function createFavorites(api: CoursingStatsAPI, cache?: KVNamespace) {
  const favorites = new Composer();
  favorites.callbackQuery('favorites', (ctx) => renderFavorites(ctx, api, cache));
  return favorites;
}
