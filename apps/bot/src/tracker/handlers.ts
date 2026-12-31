import { Composer } from 'grammy';
import type { KVNamespace } from '../handlers/context';
import { safeEditOrReply } from '../handlers/utils/safeEditOrReply';
import { escapeHtml } from '../handlers/utils/helpers';
import { createDefaultTrackerUser, getTrackerUser, saveTrackerUser } from './storage';
import { decryptTrackerSecret, encryptTrackerSecret } from './crypto';
import { resolveEncryptedTicket } from './workerAuth';
import { pushUserToCloudSync } from './cloudSync';
import {
  findTrackerCompetitionById,
  getLiveTrackerCompetitions,
  getTrackerDisciplineCounts,
} from './competitions';
import {
  getTrackerAuthKeyboard,
  getTrackerCompsMenuKeyboard,
  getTrackerMainKeyboard,
  getTrackerRebindKeyboard,
  getTrackerSubsKeyboard,
} from './keyboards';
import { BOOKMARKLET_SNIPPET, getAuthPromptMessage, TRACKER_WEBAPP_URL } from './authViews';
import { createTrackerViews, extractTicketId, syncTokenToUser } from './views';

export { extractTicketId };

export function createTracker(
  trackerKv?: KVNamespace,
  encSecret?: string,
  uiCache?: KVNamespace,
): Composer<any> {
  const trk = new Composer<any>();
  const cache = trackerKv;
  const viewCache = uiCache || trackerKv;
  const { renderHub, renderSubs, renderApps, renderCompsPage } = createTrackerViews(cache, encSecret, viewCache);

  trk.command('start', async (ctx, next) => {
    const arg = (ctx.message?.text || '').replace('/start', '').trim();
    const ticketId = extractTicketId(arg);
    if (!ticketId) return next();
    const uid = ctx.from?.id;
    const chatId = ctx.chat?.id;
    if (!uid || !chatId || !cache) return;

    const token = await resolveEncryptedTicket(cache, ticketId, encSecret);
    if (!token) {
      await safeEditOrReply(ctx, 'Ссылка привязки устарела или уже использована. Создайте новую в веб-кабинете.', {}, viewCache);
      return;
    }

    const existing = await getTrackerUser(cache, uid, encSecret);
    if (existing?.rkfToken && existing.rkfToken !== token) {
      if (!encSecret) {
        await safeEditOrReply(ctx, 'Сервер временно не может выполнить смену профиля (не настроен ключ шифрования).', {}, viewCache);
        return;
      }
      const encryptedToken = await encryptTrackerSecret(token, encSecret);
      await cache.put(`trk:rebind:${uid}`, JSON.stringify({ token: encryptedToken }), { expirationTtl: 600 });
      await safeEditOrReply(ctx, 'К этому профилю Telegram уже привязан другой аккаунт rkf.online. Заменить?', {
        reply_markup: getTrackerRebindKeyboard(),
      }, viewCache);
      return;
    }

    const res = await syncTokenToUser(cache, uid, chatId, token, encSecret);
    if (!res.ok) {
      await safeEditOrReply(ctx, 'Не удалось проверить сессию rkf.online.', {}, viewCache);
      return;
    }
    await safeEditOrReply(
      ctx,
      `🏆 <b>Аккаунт rkf.online подключен</b>\n\n• Заявок: ${res.count}\n• Готово к выдаче: ${res.ready}`,
      { parse_mode: 'HTML', reply_markup: getTrackerMainKeyboard(true, TRACKER_WEBAPP_URL) },
      viewCache,
    );
  });

  trk.command(['tracker', 'apps'], (ctx) => renderApps(ctx, false, 0));
  trk.command('ready', (ctx) => renderApps(ctx, true, 0));
  trk.command('auth', async (ctx) => {
    const raw = (ctx.message?.text || '').replace(/^\/auth/, '').trim();
    const uid = ctx.from?.id;
    const chatId = ctx.chat?.id;
    if (raw && uid && chatId) {
      await ctx.deleteMessage().catch(() => {});
      if (ctx.chat?.type !== 'private') {
        await safeEditOrReply(
          ctx,
          'В целях безопасности отправьте /auth с токеном только в личные сообщения боту.',
          {},
          viewCache,
        );
        return;
      }
      const res = await syncTokenToUser(cache, uid, chatId, raw, encSecret);
      await safeEditOrReply(
        ctx,
        res.ok ? `✅ Аккаунт подключен. Заявок: ${res.count}.` : 'Неверный или просроченный токен РКФ.',
        { reply_markup: getTrackerMainKeyboard(res.ok, TRACKER_WEBAPP_URL) },
        viewCache,
      );
      return;
    }
    await safeEditOrReply(ctx, getAuthPromptMessage(), {
      parse_mode: 'HTML',
      reply_markup: getTrackerAuthKeyboard(TRACKER_WEBAPP_URL),
    }, viewCache);
  });

  trk.command('logout', async (ctx) => {
    const uid = ctx.from?.id;
    const chatId = ctx.chat?.id;
    if (!uid || !chatId) return;
    const user = (await getTrackerUser(cache, uid, encSecret)) || createDefaultTrackerUser(uid, chatId);
    user.rkfToken = undefined;
    user.cachedApps = {};
    await saveTrackerUser(cache, user, encSecret);
    await safeEditOrReply(ctx, 'Токен rkf.online удалён.', {
      reply_markup: getTrackerMainKeyboard(false, TRACKER_WEBAPP_URL),
    }, viewCache);
  });

  trk.command('untrack', async (ctx) => {
    const uid = ctx.from?.id;
    const id = (ctx.message?.text || '').replace('/untrack', '').trim();
    if (!uid || !id) return;
    const user = await getTrackerUser(cache, uid, encSecret);
    if (!user) return;
    user.competitions = (user.competitions || []).filter((c) => c.id !== id);
    await pushUserToCloudSync(cache, user);
    await saveTrackerUser(cache, user, encSecret);
    await safeEditOrReply(ctx, `Подписка на состязание ${escapeHtml(id)} отменена.`, {
      parse_mode: 'HTML',
      reply_markup: getTrackerSubsKeyboard(user.competitions),
    }, viewCache);
  });

  trk.callbackQuery('tracker_menu', renderHub);
  trk.callbackQuery('trk_apps', (ctx) => renderApps(ctx, false, 0));
  trk.callbackQuery('trk_ready', (ctx) => renderApps(ctx, true, 0));
  trk.callbackQuery('trk_auth', (ctx) =>
    safeEditOrReply(ctx, getAuthPromptMessage(), {
      parse_mode: 'HTML',
      reply_markup: getTrackerAuthKeyboard(TRACKER_WEBAPP_URL),
    }, viewCache),
  );
  trk.callbackQuery('trk_auth_ext', (ctx) =>
    safeEditOrReply(
      ctx,
      'Откройте rkf.online в браузере с установленным расширением Coursing-Stats и нажмите «Подключить Telegram». Токен привяжется в 1 клик без пароля.',
      { parse_mode: 'HTML', reply_markup: getTrackerAuthKeyboard(TRACKER_WEBAPP_URL) },
      viewCache,
    ),
  );
  trk.callbackQuery('trk_auth_bm', (ctx) =>
    safeEditOrReply(
      ctx,
      `Скопируйте код в адрес закладки браузера и нажмите её на странице rkf.online:\n\n<code>${BOOKMARKLET_SNIPPET}</code>`,
      { parse_mode: 'HTML', reply_markup: getTrackerAuthKeyboard(TRACKER_WEBAPP_URL) },
      viewCache,
    ),
  );
  trk.callbackQuery('trk_logout', async (ctx) => {
    const uid = ctx.from?.id;
    const chatId = ctx.chat?.id || uid;
    if (!uid || !chatId) return;
    const user = (await getTrackerUser(cache, uid, encSecret)) || createDefaultTrackerUser(uid, chatId);
    user.rkfToken = undefined;
    user.cachedApps = {};
    await saveTrackerUser(cache, user, encSecret);
    await renderHub(ctx);
  });
  trk.callbackQuery(/^trk_apps_p:(all|ready):(\d+)$/, (ctx) =>
    renderApps(ctx, ctx.match![1] === 'ready', parseInt(ctx.match![2], 10) || 0),
  );
  trk.callbackQuery(/^(trk_rec|trk_unrec):(\d+):(all|ready):(\d+)$/, async (ctx) => {
    const [, act, barcode, mode, pStr] = ctx.match!;
    const uid = ctx.from?.id;
    if (!uid) return;
    const user = await getTrackerUser(cache, uid, encSecret);
    if (!user) return;
    user.receivedBarcodes =
      act === 'trk_rec'
        ? Array.from(new Set([...(user.receivedBarcodes || []), barcode]))
        : (user.receivedBarcodes || []).filter((b) => b !== barcode);
    await pushUserToCloudSync(cache, user);
    await saveTrackerUser(cache, user, encSecret);
    await renderApps(ctx, mode === 'ready', parseInt(pStr, 10) || 0);
  });
  trk.callbackQuery('trk_comps', async (ctx) => {
    const liveEvents = await getLiveTrackerCompetitions(cache);
    const counts = getTrackerDisciplineCounts(liveEvents);
    await safeEditOrReply(
      ctx,
      `<b>📅 График состязаний РКФ 2026</b>\n\n` +
        `Всего: <b>${counts.total}</b>\n` +
        `• ✅ Утверждено: ${counts.approved}\n` +
        `• ⏳ На согласовании: ${counts.pending}\n` +
        `• ⚠️ Задерживается: ${counts.delayed}`,
      { parse_mode: 'HTML', reply_markup: getTrackerCompsMenuKeyboard() },
      viewCache,
    );
  });
  trk.callbackQuery('trk_subs', renderSubs);
  trk.callbackQuery(/^trk_unsub_sub:(.+)$/, async (ctx) => {
    const id = ctx.match![1];
    const uid = ctx.from?.id;
    if (!uid) return;
    const user = await getTrackerUser(cache, uid, encSecret);
    if (!user) return;
    user.competitions = (user.competitions || []).filter((c) => c.id !== id);
    await pushUserToCloudSync(cache, user);
    await saveTrackerUser(cache, user, encSecret);
    await ctx.answerCallbackQuery('Подписка отменена');
    await renderSubs(ctx);
  });
  trk.callbackQuery(/^trk_disc:([a-z]+)$/, (ctx) => renderCompsPage(ctx, ctx.match![1], 0));
  trk.callbackQuery(/^trk_comp_p:([a-z]+):(\d+)$/, (ctx) =>
    renderCompsPage(ctx, ctx.match![1], parseInt(ctx.match![2], 10) || 0),
  );
  trk.callbackQuery(/^(trk_sub|trk_unsub):([^:]+):([a-z]+):(\d+)$/, async (ctx) => {
    const [, act, id, disc, pStr] = ctx.match!;
    const uid = ctx.from?.id;
    const chatId = ctx.chat?.id || uid;
    if (!uid || !chatId) return;
    const user = (await getTrackerUser(cache, uid, encSecret)) || createDefaultTrackerUser(uid, chatId);
    if (act === 'trk_sub') {
      const liveEvents = await getLiveTrackerCompetitions(cache);
      const ev = findTrackerCompetitionById(id, liveEvents);
      if (ev && !user.competitions.some((c) => c.id === id)) {
        user.competitions.push({
          id: ev.id,
          query: ev.location,
          title: `${ev.discipline} (${ev.rank})`,
          city: ev.location,
          date: ev.dateRaw,
          lastStatus: ev.status,
          createdAt: new Date().toISOString(),
        });
      }
    } else {
      user.competitions = (user.competitions || []).filter((c) => c.id !== id);
    }
    await pushUserToCloudSync(cache, user);
    await saveTrackerUser(cache, user, encSecret);
    await renderCompsPage(ctx, disc, parseInt(pStr, 10) || 0);
  });
  trk.callbackQuery('trk_rebind_ok', async (ctx) => {
    const uid = ctx.from?.id;
    const chatId = ctx.chat?.id || uid;
    if (!uid || !chatId || !cache) return;
    const raw = await cache.get(`trk:rebind:${uid}`);
    await cache.delete(`trk:rebind:${uid}`);
    let storedToken: string | undefined;
    if (raw) {
      try {
        storedToken = (JSON.parse(raw) as { token?: string }).token;
      } catch {
        storedToken = undefined;
      }
    }
    const token = storedToken ? await decryptTrackerSecret(storedToken, encSecret) : undefined;
    if (!token) {
      await safeEditOrReply(ctx, 'Срок подтверждения истек.', {
        reply_markup: getTrackerMainKeyboard(false, TRACKER_WEBAPP_URL),
      }, viewCache);
      return;
    }
    const res = await syncTokenToUser(cache, uid, chatId, token, encSecret);
    await safeEditOrReply(
      ctx,
      res.ok ? `✅ Аккаунт обновлен. Заявок: ${res.count}.` : 'Не удалось проверить токен.',
      { parse_mode: 'HTML', reply_markup: getTrackerMainKeyboard(res.ok, TRACKER_WEBAPP_URL) },
      viewCache,
    );
  });
  trk.callbackQuery('trk_rebind_no', renderHub);

  return trk;
}
