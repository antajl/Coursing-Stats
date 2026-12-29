import type { KVNamespace } from '../handlers/context';
import { safeEditOrReply } from '../handlers/utils/safeEditOrReply';
import { escapeHtml } from '../handlers/utils/helpers';
import { fetchRkfApplications, validateRkfToken } from './rkfApi';
import { createDefaultTrackerUser, getTrackerUser, saveTrackerUser } from './storage';
import { pullCloudSyncIntoUser, pushUserToCloudSync } from './cloudSync';
import {
  buildTrackerSubscriptionsText,
  filterTrackerCompetitions,
  getLiveTrackerCompetitions,
  STATUS_RUSSIAN,
} from './competitions';
import {
  getTrackerAppsKeyboard,
  getTrackerAuthKeyboard,
  getTrackerCompsPageKeyboard,
  getTrackerMainKeyboard,
  getTrackerSubsKeyboard,
} from './keyboards';
import { buildTrackerHubText, getAuthPromptMessage, TRACKER_WEBAPP_URL } from './authViews';

const APPS_PAGE_SIZE = 4;
const COMP_PAGE_SIZE = 3;

export function extractTicketId(arg: string): string | null {
  const m = String(arg || '').trim().match(/^(?:bind_tk_|bind_|tk_|ext_)([a-zA-Z0-9_-]+)$/);
  return m ? m[1] : null;
}

export async function syncTokenToUser(
  kv: KVNamespace | undefined,
  userId: number,
  chatId: number,
  rawToken: string,
  encSecret?: string,
): Promise<{ ok: boolean; count: number; ready: number }> {
  const clean = rawToken.replace(/^["']|["']$/g, '').replace(/^Bearer\s+/i, '').trim();
  if (!(await validateRkfToken(clean))) return { ok: false, count: 0, ready: 0 };

  const user = (await getTrackerUser(kv, userId, encSecret)) || createDefaultTrackerUser(userId, chatId);
  user.rkfToken = clean;
  user.linkedAt = new Date().toISOString();
  user.authExpiredNotifiedAt = undefined;

  const liveEvents = await getLiveTrackerCompetitions(kv);
  await pullCloudSyncIntoUser(kv, user, liveEvents, { mergeOnFirstLink: true });

  try {
    const apps = await fetchRkfApplications(clean, user.receivedBarcodes);
    user.cachedApps = {};
    for (const app of apps) {
      user.cachedApps[app.barcode] = {
        status: app.currentStatus,
        statusGroup: app.statusGroup,
        lastUpdated: app.lastUpdated,
      };
    }
    user.lastCheckedAt = new Date().toISOString();
  } catch {
    // Keep existing cache if immediate feed fetch fails
  }

  await pushUserToCloudSync(kv, user);
  await saveTrackerUser(kv, user, encSecret);
  const cached = Object.values(user.cachedApps || {});
  return {
    ok: true,
    count: cached.length,
    ready: cached.filter((a) => a.statusGroup === 'ready').length,
  };
}

export function createTrackerViews(
  cache: KVNamespace | undefined,
  encSecret: string | undefined,
  viewCache: KVNamespace | undefined,
) {
  async function renderHub(ctx: any) {
    const uid = ctx.from?.id;
    if (!uid) return;
    const [user, liveEvents] = await Promise.all([
      getTrackerUser(cache, uid, encSecret),
      getLiveTrackerCompetitions(cache),
    ]);
    if (user?.rkfToken && (await pullCloudSyncIntoUser(cache, user, liveEvents))) {
      await saveTrackerUser(cache, user, encSecret);
    }
    await safeEditOrReply(
      ctx,
      buildTrackerHubText(user, liveEvents.length),
      { parse_mode: 'HTML', reply_markup: getTrackerMainKeyboard(Boolean(user?.rkfToken), TRACKER_WEBAPP_URL) },
      viewCache,
    );
  }

  async function renderSubs(ctx: any) {
    const uid = ctx.from?.id;
    const [user, liveEvents] = await Promise.all([
      uid ? getTrackerUser(cache, uid, encSecret) : Promise.resolve(null),
      getLiveTrackerCompetitions(cache),
    ]);
    if (user?.rkfToken && (await pullCloudSyncIntoUser(cache, user, liveEvents))) {
      await saveTrackerUser(cache, user, encSecret);
    }
    const subs = user?.competitions || [];
    await safeEditOrReply(
      ctx,
      buildTrackerSubscriptionsText(subs),
      { parse_mode: 'HTML', reply_markup: getTrackerSubsKeyboard(subs) },
      viewCache,
    );
  }

  async function renderApps(ctx: any, onlyReady: boolean, page: number) {
    const uid = ctx.from?.id;
    const chatId = ctx.chat?.id || uid;
    if (!uid || !chatId) return;
    const user = await getTrackerUser(cache, uid, encSecret);
    if (!user?.rkfToken) {
      await safeEditOrReply(ctx, getAuthPromptMessage(), {
        parse_mode: 'HTML',
        reply_markup: getTrackerAuthKeyboard(TRACKER_WEBAPP_URL),
      }, viewCache);
      return;
    }

    const liveEvents = await getLiveTrackerCompetitions(cache);
    if (await pullCloudSyncIntoUser(cache, user, liveEvents)) {
      await saveTrackerUser(cache, user, encSecret);
    }

    try {
      let apps = await fetchRkfApplications(user.rkfToken, user.receivedBarcodes || []);
      if (onlyReady) apps = apps.filter((a) => a.statusGroup === 'ready');
      if (apps.length === 0) {
        const empty = onlyReady ? 'Готовых к выдаче документов пока нет.' : 'Активных заявок в rkf.online не найдено.';
        await safeEditOrReply(ctx, empty, {
          parse_mode: 'HTML',
          reply_markup: getTrackerMainKeyboard(true, TRACKER_WEBAPP_URL),
        }, viewCache);
        return;
      }

      const totalPages = Math.max(1, Math.ceil(apps.length / APPS_PAGE_SIZE));
      const safePage = Math.min(Math.max(0, page), totalPages - 1);
      const slice = apps.slice(safePage * APPS_PAGE_SIZE, (safePage + 1) * APPS_PAGE_SIZE);

      let text = `<b>📋 Заявки rkf.online (${apps.length})</b> · стр. ${safePage + 1}/${totalPages}\n\n`;
      slice.forEach((app, i) => {
        const idx = safePage * APPS_PAGE_SIZE + i + 1;
        const badge =
          app.statusGroup === 'ready' ? '🏆 ГОТОВО' : app.statusGroup === 'rejected' ? '❌ ОТКЛОНЕНО' : '⏳ В обработке';
        const dog = app.dogName ? ` · ${escapeHtml(app.dogName)}` : '';
        const rec = app.isReceived ? ' (Забрали)' : '';
        text += `${idx}. <b>${badge}</b>${rec}\n   ${escapeHtml(app.documentName)}${dog}\n   № ${escapeHtml(app.barcode)} · ${escapeHtml(app.currentStatus)}\n\n`;
      });

      await safeEditOrReply(
        ctx,
        text,
        { parse_mode: 'HTML', reply_markup: getTrackerAppsKeyboard(slice, safePage, totalPages, onlyReady, TRACKER_WEBAPP_URL) },
        viewCache,
      );
    } catch (err: any) {
      const msg =
        err?.message === 'AUTH_EXPIRED'
          ? 'Сессия rkf.online устарела. Подключите аккаунт повторно через /auth.'
          : 'Временная ошибка при обращении к rkf.online. Попробуйте через минуту.';
      await safeEditOrReply(ctx, msg, {
        parse_mode: 'HTML',
        reply_markup: getTrackerAuthKeyboard(TRACKER_WEBAPP_URL),
      }, viewCache);
    }
  }

  async function renderCompsPage(ctx: any, disc: string, page: number) {
    const uid = ctx.from?.id;
    const [user, liveEvents] = await Promise.all([
      uid ? getTrackerUser(cache, uid, encSecret) : Promise.resolve(null),
      getLiveTrackerCompetitions(cache),
    ]);
    if (user?.rkfToken && (await pullCloudSyncIntoUser(cache, user, liveEvents))) {
      await saveTrackerUser(cache, user, encSecret);
    }
    const subIds = new Set<string>((user?.competitions || []).map((c: any) => c.id));
    const events = filterTrackerCompetitions(disc, liveEvents);
    const totalPages = Math.max(1, Math.ceil(events.length / COMP_PAGE_SIZE));
    const safePage = Math.min(Math.max(0, page), totalPages - 1);
    const slice = events.slice(safePage * COMP_PAGE_SIZE, (safePage + 1) * COMP_PAGE_SIZE);

    let text = `<b>📅 График РКФ 2026 (${events.length})</b> · стр. ${safePage + 1}/${totalPages}\n\n`;
    if (slice.length === 0) {
      text += 'По этому фильтру состязаний нет.';
    } else {
      slice.forEach((ev, i) => {
        const st = STATUS_RUSSIAN[ev.status] || ev.status;
        const mark = subIds.has(ev.id) ? ' ⭐' : '';
        text += `${i + 1}. <b>${escapeHtml(ev.dateRaw)}</b> · ${escapeHtml(ev.location)}${mark}\n   ${escapeHtml(ev.discipline)} (${escapeHtml(ev.rank)}) · ${escapeHtml(st)}\n\n`;
      });
    }

    await safeEditOrReply(
      ctx,
      text,
      { parse_mode: 'HTML', reply_markup: getTrackerCompsPageKeyboard(slice, disc, safePage, totalPages, subIds) },
      viewCache,
    );
  }

  return { renderHub, renderSubs, renderApps, renderCompsPage };
}
