import { Composer } from 'grammy';
import type { CoursingStatsAPI } from '../../api';
import type { KVNamespace } from '../context';
import {
  getNavigationButtons,
  getCompetitionsMenu,
  getShowsMenu,
  getGuideMenu,
  getDoninoKeyboard,
  getDogSelectionKeyboard,
} from '../../keyboards';
import { validateDogId } from '../utils/validators';
import { buildDogCardPresentation, handleDogIdSearch } from '../utils/presentDogCard';
import { formatDoninoTopChatText } from '../../inlineQuery';
import { sendHomeScreen, WELCOME_TEXT } from '../utils/menuScreen';
import { safeEditOrReply } from '../utils/safeEditOrReply';
import { escapeHtml } from '../utils/helpers';
import { renderLatestRatings } from '../ratings';
import { renderCompetitionCalendar } from '../calendar';
import { renderFavorites } from '../favorites';

const DONINO_HINT =
  '\n\n<i>Поиск по породе или кличке в любом чате: <code>@coursing_stats_bot донино салюки</code></i>';

export function setupCommandHandlers(composer: Composer<any>, api: CoursingStatsAPI, cache?: KVNamespace) {
  composer.command('start', async (ctx) => {
    const text = ctx.message?.text;
    if (!text) return;
    const args = text.replace('/start', '').trim();
    if (args && args.startsWith('dog_')) {
      const dogId = args.replace('dog_', '');
      if (!validateDogId(dogId)) {
        await safeEditOrReply(ctx, 'Неверный формат ссылки. Откройте меню для поиска собаки.', {
          reply_markup: getNavigationButtons('main_menu', 'main_menu'),
        }, cache);
        return;
      }
      await handleDogIdSearch(ctx, dogId, api, cache);
      return;
    }

    if (args === 'donino') {
      const records = await api.getSpeedRecords();
      const doninoText = formatDoninoTopChatText(records.speed, records.coursing, { only: 'speed' }) + DONINO_HINT;
      await safeEditOrReply(ctx, doninoText, {
        parse_mode: 'HTML',
        link_preview_options: { is_disabled: true },
        reply_markup: getDoninoKeyboard('speed'),
      }, cache);
      return;
    }

    await sendHomeScreen(ctx, cache, WELCOME_TEXT, { forceNew: true });
  });

  composer.command(['help', 'guide'], async (ctx) => {
    await safeEditOrReply(ctx, '<b>📚 Справка</b>\n\nВыберите раздел:', {
      parse_mode: 'HTML',
      reply_markup: getGuideMenu(),
    }, cache);
  });

  composer.command('search', async (ctx) => {
    await safeEditOrReply(ctx, 'Введите кличку собаки (можно частично):', {
      parse_mode: 'HTML',
      reply_markup: getNavigationButtons('main_menu', 'main_menu'),
    }, cache);
  });

  composer.command('ratings', async (ctx) => {
    await renderLatestRatings(ctx, api, cache);
  });

  composer.command(['calendar', 'archive'], async (ctx) => {
    await renderCompetitionCalendar(ctx, api, cache, 'all', 0);
  });

  composer.command('donino', async (ctx) => {
    const records = await api.getSpeedRecords();
    const doninoText = formatDoninoTopChatText(records.speed, records.coursing, { only: 'speed' }) + DONINO_HINT;
    await safeEditOrReply(ctx, doninoText, {
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
      reply_markup: getDoninoKeyboard('speed'),
    }, cache);
  });

  composer.command(['favorites', 'mystats'], async (ctx) => {
    await renderFavorites(ctx, api, cache);
  });

  composer.command('competitions', async (ctx) => {
    await safeEditOrReply(ctx, '<b>🏆 Соревнования</b>\n\nВыберите действие:', {
      parse_mode: 'HTML',
      reply_markup: getCompetitionsMenu(),
    }, cache);
  });

  composer.command('shows', async (ctx) => {
    await safeEditOrReply(ctx, '<b>🏅 Выставки</b>\n\nВыберите действие:', {
      parse_mode: 'HTML',
      reply_markup: getShowsMenu(),
    }, cache);
  });

  composer.command('breed', async (ctx) => {
    const text = ctx.message?.text || '';
    const breedQuery = text.replace(/^\/breed/, '').trim();

    if (!breedQuery || breedQuery.length < 2) {
      await safeEditOrReply(
        ctx,
        'Укажите породу после команды.\n\nПримеры:\n<code>/breed салюки</code>\n<code>/breed уиппет</code>',
        { parse_mode: 'HTML', reply_markup: getNavigationButtons('main_menu', 'main_menu') },
        cache,
      );
      return;
    }

    const chatId = ctx.chat?.id;
    if (chatId) {
      await ctx.api.sendChatAction(chatId, 'typing').catch(() => {});
    }

    let dogs = await api.searchDogsByName('', breedQuery, 10);
    if (!dogs || dogs.length === 0) {
      dogs = await api.searchDogsByName(breedQuery, undefined, 10);
    }

    if (!dogs || dogs.length === 0) {
      await safeEditOrReply(
        ctx,
        `Собаки породы «${escapeHtml(breedQuery)}» не найдены.`,
        { parse_mode: 'HTML', reply_markup: getNavigationButtons('main_menu', 'main_menu') },
        cache,
      );
      return;
    }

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

    let respText = `<b>Собаки породы «${escapeHtml(breedQuery)}» (${dogs.length}):</b>\n\n`;
    dogs.forEach((d, idx) => {
      const name = escapeHtml(d.name_ru || d.name_lat || 'Без клички');
      respText += `${idx + 1}. <b>${name}</b> · <i>${escapeHtml(d.breed)}</i>\n`;
    });
    respText += '\nВыберите собаку:';

    await safeEditOrReply(ctx, respText, {
      parse_mode: 'HTML',
      reply_markup: getDogSelectionKeyboard(dogs),
    }, cache);
  });
}
