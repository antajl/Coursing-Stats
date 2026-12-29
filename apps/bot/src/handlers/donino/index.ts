import { Composer } from 'grammy';
import { CoursingStatsAPI } from '../../api';
import { getDoninoKeyboard } from '../../keyboards';
import { formatDoninoTopChatText } from '../../inlineQuery';
import type { KVNamespace } from '../context';
import { safeEditOrReply } from '../commands';

const DONINO_SEARCH_HINT =
  '\n\n<i>Поиск по породе или кличке в любом чате: <code>@coursing_stats_bot донино салюки</code></i>';

async function editDoninoList(ctx: any, text: string, kind: 'speed' | 'coursing', cache?: KVNamespace, reaction?: string) {
  const reply_markup = getDoninoKeyboard(kind);
  await safeEditOrReply(
    ctx,
    text,
    {
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
      reply_markup,
      ...(reaction ? { reaction } : {}),
    },
    cache,
  );
}

export function createDonino(api: CoursingStatsAPI, cache?: KVNamespace) {
  const donino = new Composer();

  donino.callbackQuery('donino_records', async (ctx) => {
    const records = await api.getSpeedRecords();
    const text = formatDoninoTopChatText(records.speed, records.coursing, { only: 'speed' }) + DONINO_SEARCH_HINT;
    await editDoninoList(ctx, text, 'speed', cache, '⏱');
  });

  donino.callbackQuery('donino_speed', async (ctx) => {
    const records = await api.getSpeedRecords();
    if (records.speed.length === 0) {
      await editDoninoList(ctx, 'Не удалось загрузить рекорды скорости.', 'speed', cache);
      return;
    }
    const text = formatDoninoTopChatText(records.speed, records.coursing, { only: 'speed' }) + DONINO_SEARCH_HINT;
    await editDoninoList(ctx, text, 'speed', cache);
  });

  donino.callbackQuery('donino_coursing', async (ctx) => {
    const records = await api.getSpeedRecords();
    if (records.coursing.length === 0) {
      await editDoninoList(ctx, 'Не удалось загрузить рекорды рейсинга 350 м.', 'coursing', cache);
      return;
    }
    const text = formatDoninoTopChatText(records.speed, records.coursing, { only: 'racing' }) + DONINO_SEARCH_HINT;
    await editDoninoList(ctx, text, 'coursing', cache);
  });

  return donino;
}
