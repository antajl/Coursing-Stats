import { Composer, InlineKeyboard } from 'grammy';
import { CoursingStatsAPI } from '../api';
import { getNavigationButtons, getDogSelectionKeyboard } from '../keyboards';
import { sanitizeInput, validateDogId, validateSearchQuery } from './utils/validators';
import { escapeHtml, getDisplayName } from './utils/helpers';
import { buildDogCardPresentation, handleDogIdSearch } from './utils/presentDogCard';
import {
  buildInlineDoninoDogResults,
  doninoMarkup,
  findDoninoDogsByName,
  formatDoninoDogChatText,
} from '../inlineQuery';
import { createCompareStateHandlers } from './middleware';
import { safeEditOrReply } from './commands';
import { Dog } from '../types';
import type { KVNamespace } from './context';

function appendBackRow(markup: InlineKeyboard, backCallback = 'main_menu'): InlineKeyboard {
  return markup.row().text('← Назад', backCallback);
}

async function handleDogNameSearch(ctx: any, dogName: string, api: CoursingStatsAPI, cache?: KVNamespace) {
  if (!validateSearchQuery(dogName)) {
    await safeEditOrReply(ctx, 'Введите не меньше 2 символов и не больше 100.', {
      reply_markup: getNavigationButtons('main_menu', 'main_menu'),
    }, cache);
    return;
  }

  const chatId = ctx.chat?.id;
  if (chatId) {
    await ctx.api.sendChatAction(chatId, 'typing').catch(() => {});
  }

  const dogs = await api.searchDogsByName(dogName, undefined, 5);

  if (dogs.length === 1) {
    const dogData = await api.getDogById(dogs[0].id.toString());
    if (dogData) {
      const card = await buildDogCardPresentation(api, dogData, {
        cache,
        userId: ctx.from?.id?.toString(),
        backCallback: 'main_menu',
      });
      await safeEditOrReply(ctx, card.text, {
        parse_mode: 'HTML',
        link_preview_options: { is_disabled: true },
        reply_markup: card.reply_markup,
      }, cache);
      return;
    }
  }

  if (dogs.length > 0) {
    let text = `<b>🔍 Поиск: ${escapeHtml(dogName)}</b>\nНайдено собак: ${dogs.length}\n\n`;
    dogs.forEach((dog: Dog, index: number) => {
      const name = escapeHtml(getDisplayName(dog));
      const breed = dog.breed ? ` · <i>${escapeHtml(dog.breed)}</i>` : '';
      text += `${index + 1}. <b>${name}</b>${breed}\n`;
    });

    if (dogs.length === 5) {
      text += '\n<i>Показаны первые 5 результатов. Уточните кличку, если нужной собаки нет в списке.</i>';
    }
    text += '\n\nВыберите собаку:';

    await safeEditOrReply(ctx, text, {
      parse_mode: 'HTML',
      reply_markup: getDogSelectionKeyboard(dogs),
    }, cache);
    return;
  }

  const records = await api.getSpeedRecords();
  const doninoHits = findDoninoDogsByName(dogName, records.speed, records.coursing, 3);

  if (doninoHits.length === 1) {
    const cards = buildInlineDoninoDogResults(doninoHits);
    const firstCard = cards[0];
    await safeEditOrReply(ctx, firstCard.input_message_content.message_text, {
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
      reply_markup: appendBackRow(firstCard.reply_markup, 'main_menu'),
    }, cache);
    return;
  }

  if (doninoHits.length > 1) {
    await safeEditOrReply(ctx, formatDoninoDogChatText(doninoHits), {
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
      reply_markup: appendBackRow(doninoMarkup(), 'main_menu'),
    }, cache);
    return;
  }

  const fuzzy = await api.fuzzySearchDogs(dogName, 2);
  if (fuzzy.length > 0) {
    const suggestions = fuzzy.slice(0, 5);
    let text = `Точных совпадений по запросу «${escapeHtml(dogName)}» нет.\n\n<b>Возможно, вы искали:</b>\n\n`;
    suggestions.forEach((dog: Dog, index: number) => {
      const name = escapeHtml(getDisplayName(dog));
      const breed = dog.breed ? ` · <i>${escapeHtml(dog.breed)}</i>` : '';
      text += `${index + 1}. <b>${name}</b>${breed}\n`;
    });
    await safeEditOrReply(ctx, text, {
      parse_mode: 'HTML',
      reply_markup: getDogSelectionKeyboard(suggestions),
    }, cache);
    return;
  }

  await safeEditOrReply(
    ctx,
    `По запросу «${escapeHtml(dogName)}» ничего не найдено.\n\nПопробуйте:\n• другое написание клички\n• ID собаки (число)\n• поиск по породе: <code>/breed салюки</code>\n• inline в любом чате: <code>@coursing_stats_bot донино</code>`,
    { parse_mode: 'HTML', reply_markup: getNavigationButtons('main_menu', 'main_menu') },
    cache,
  );
}

export function createSearch(api: CoursingStatsAPI, cache?: KVNamespace) {
  const search = new Composer();
  const { getCompareState } = createCompareStateHandlers(cache);

  search.on('message:text', async (ctx) => {
    if (ctx.message?.via_bot) return;
    const userId = ctx.from?.id?.toString();
    const text = sanitizeInput(ctx.message.text);

    if (text.startsWith('/')) {
      await safeEditOrReply(
        ctx,
        'Неизвестная команда.\n\nОткройте меню команд или напишите кличку собаки для поиска.',
        { reply_markup: getNavigationButtons('main_menu', 'main_menu') },
        cache,
      );
      return;
    }

    if (text.toLowerCase() === 'clear' || text.toLowerCase() === 'очистить') {
      if (userId && cache) {
        await cache.delete(`compare:${userId}`);
      }
      await safeEditOrReply(ctx, 'Режим сравнения сброшен.', {
        reply_markup: getNavigationButtons('main_menu', 'main_menu'),
      }, cache);
      return;
    }

    if (userId) {
      const firstDogId = await getCompareState(userId);
      if (firstDogId) {
        const query = text.trim();
        if (query.length < 2) {
          await safeEditOrReply(ctx, 'Введите не меньше 2 символов для поиска второй собаки.', {
            reply_markup: getNavigationButtons('main_menu', 'main_menu'),
          }, cache);
          return;
        }

        const chatId = ctx.chat?.id;
        if (chatId) {
          await ctx.api.sendChatAction(chatId, 'typing').catch(() => {});
        }

        try {
          const dogs = await api.searchDogsByName(query, undefined, 6);
          const candidates = dogs.filter((d) => d.id.toString() !== firstDogId).slice(0, 5);

          if (dogs.length === 0) {
            await safeEditOrReply(ctx, `Вторая собака по запросу «${escapeHtml(query)}» не найдена. Попробуйте другое написание.`, {
              reply_markup: getNavigationButtons('main_menu', 'main_menu'),
            }, cache);
            return;
          }

          if (candidates.length === 0) {
            await safeEditOrReply(ctx, 'Это та же самая собака. Введите кличку другой собаки для сравнения.', {
              reply_markup: getNavigationButtons('main_menu', 'main_menu'),
            }, cache);
            return;
          }

          let textResult = `<b>⚖️ Выберите вторую собаку (${candidates.length}):</b>\n\n`;
          candidates.forEach((dog: Dog, index: number) => {
            const name = escapeHtml(getDisplayName(dog));
            const breed = dog.breed ? ` · <i>${escapeHtml(dog.breed)}</i>` : '';
            textResult += `${index + 1}. <b>${name}</b>${breed}\n`;
          });

          await safeEditOrReply(ctx, textResult, {
            parse_mode: 'HTML',
            reply_markup: getDogSelectionKeyboard(candidates, 'compare'),
          }, cache);
        } catch {
          await safeEditOrReply(ctx, 'Ошибка при поиске. Попробуйте позже.', {
            reply_markup: getNavigationButtons('main_menu', 'main_menu'),
          }, cache);
        }
        return;
      }
    }

    if (/^\d+$/.test(text)) {
      if (!validateDogId(text)) {
        await safeEditOrReply(
          ctx,
          'Неверный формат ID собаки.\n\nID должен быть числом от 1 до 9999999999.',
          { reply_markup: getNavigationButtons('main_menu', 'main_menu') },
          cache,
        );
        return;
      }
      await handleDogIdSearch(ctx, text, api, cache);
      return;
    }

    if (!validateSearchQuery(text)) {
      await safeEditOrReply(
        ctx,
        'Введите не меньше 2 символов для поиска собаки.',
        { reply_markup: getNavigationButtons('main_menu', 'main_menu') },
        cache,
      );
      return;
    }

    await handleDogNameSearch(ctx, text, api, cache);
  });

  return search;
}
