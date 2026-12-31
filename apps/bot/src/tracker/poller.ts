import type { KVNamespace } from '../handlers/context';
import { escapeHtml } from '../handlers/utils/helpers';
import type { CalendarChangelog } from '../types';
import type { TrackerUserRecord, TrackerWorkerEnv } from './types';
import { getAllTrackerUserIds, getTrackerUser, saveTrackerUser } from './storage';
import { fetchRkfApplications } from './rkfApi';
import { detectStatusChanges, formatChangeMessage } from './diffEngine';
import { getLiveTrackerCompetitions, STATUS_RUSSIAN } from './competitions';
import { pullCloudSyncIntoUser } from './cloudSync';

const MAX_RKF_POLLS_PER_CRON = 8;
const POLL_BATCH_SIZE = 4;
const CURSOR_KEY = 'trk:poll_cursor';
const CAL2027_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;
const CAL2027_LAST_CHECK_KEY = 'cal2027:last_check';
const CAL2027_LAST_VERSION_KEY = 'cal2027:last_version';

async function sendTelegramNotification(botToken: string, chatId: number, text: string): Promise<boolean> {
  if (!botToken) return false;
  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' }),
    });
    if (!res.ok) {
      console.error('[tracker-poller] Telegram notify HTTP error:', res.status, chatId);
      return false;
    }
    return true;
  } catch (err) {
    console.error('[tracker-poller] Telegram notify failed:', err);
    return false;
  }
}

export async function runTrackerCron(env: TrackerWorkerEnv): Promise<void> {
  const kv: KVNamespace | undefined = env.TRACKER_KV || env.CACHE;
  if (!kv) return;

  const userIds = await getAllTrackerUserIds(kv);
  if (userIds.length === 0) return;

  const liveEvents = await getLiveTrackerCompetitions(kv);
  const eventMap = new Map(liveEvents.map((ev) => [String(ev.id), ev]));

  const total = userIds.length;
  let cursor = 0;
  try {
    const rawCursor = await kv.get(CURSOR_KEY);
    if (rawCursor) cursor = Math.max(0, parseInt(rawCursor, 10) || 0);
  } catch {
    cursor = 0;
  }

  const orderedIds: number[] = [];
  for (let i = 0; i < total; i++) {
    orderedIds.push(userIds[(cursor + i) % total]);
  }

  const pollQueue: Array<{ user: TrackerUserRecord; pollRkf: boolean }> = [];
  let rkfPolls = 0;
  let lastPolledStep = 0;

  for (let i = 0; i < orderedIds.length; i++) {
    const u = await getTrackerUser(kv, orderedIds[i], env.TOKEN_ENC_KEY);
    if (!u) continue;
    const wantsRkf = Boolean(u.rkfToken) && rkfPolls < MAX_RKF_POLLS_PER_CRON;
    const wantsComps = Array.isArray(u.competitions) && u.competitions.length > 0;
    if (wantsRkf) {
      rkfPolls++;
      lastPolledStep = i + 1;
    }
    if (wantsRkf || wantsComps) {
      pollQueue.push({ user: u, pollRkf: wantsRkf });
    }
  }

  const nextCursor = total > 0 && lastPolledStep > 0 ? (cursor + lastPolledStep) % total : 0;
  await kv.put(CURSOR_KEY, String(nextCursor)).catch(() => {});

  for (let i = 0; i < pollQueue.length; i += POLL_BATCH_SIZE) {
    const batch = pollQueue.slice(i, i + POLL_BATCH_SIZE);
    await Promise.allSettled(
      batch.map(async ({ user, pollRkf }) => {
        let modified = false;

        if (user.rkfToken && (await pullCloudSyncIntoUser(kv, user, liveEvents))) {
          modified = true;
        }

        if (pollRkf && user.rkfToken) {
          try {
            const currentApps = await fetchRkfApplications(user.rkfToken, user.receivedBarcodes || []);
            const changes = detectStatusChanges(
              user.cachedApps || {},
              currentApps,
              user.receivedBarcodes || [],
            );

            const failedBarcodes = new Set<string>();
            for (const ch of changes) {
              const sent = await sendTelegramNotification(env.BOT_TOKEN, user.chatId, formatChangeMessage(ch));
              if (!sent && ch.barcode) failedBarcodes.add(ch.barcode);
            }

            const prevCached = user.cachedApps || {};
            user.cachedApps = {};
            for (const app of currentApps) {
              if (failedBarcodes.has(app.barcode) && prevCached[app.barcode]) {
                user.cachedApps[app.barcode] = prevCached[app.barcode];
              } else {
                user.cachedApps[app.barcode] = {
                  status: app.currentStatus,
                  statusGroup: app.statusGroup,
                  lastUpdated: app.lastUpdated,
                };
              }
            }
            user.lastCheckedAt = new Date().toISOString();
            user.authExpiredNotifiedAt = undefined;
            modified = true;
          } catch (err: any) {
            if (err?.message === 'AUTH_EXPIRED' && !user.authExpiredNotifiedAt) {
              user.authExpiredNotifiedAt = new Date().toISOString();
              modified = true;
              await sendTelegramNotification(
                env.BOT_TOKEN,
                user.chatId,
                '<b>Сессия rkf.online устарела</b>\nВыполните /auth или войдите через веб-кабинет, чтобы возобновить мониторинг заявок.',
              );
            }
          }
        }

        if (Array.isArray(user.competitions) && user.competitions.length > 0) {
          for (const sub of user.competitions) {
            const ev = eventMap.get(String(sub.id));
            if (!ev) continue;
            if (!sub.lastStatus) {
              sub.lastStatus = ev.status;
              modified = true;
              continue;
            }
            if (ev.status !== sub.lastStatus) {
              const oldLabel = STATUS_RUSSIAN[sub.lastStatus] || sub.lastStatus;
              const newLabel = STATUS_RUSSIAN[ev.status] || ev.status;
              const msg =
                `<b>Статус состязания РКФ изменен</b>\n` +
                `Турнир: <b>${escapeHtml(sub.title)}</b>\n` +
                (ev.dateRaw ? `Дата: ${escapeHtml(ev.dateRaw)}\n` : '') +
                (ev.location ? `Место: ${escapeHtml(ev.location)}\n` : '') +
                `Было: ${escapeHtml(oldLabel)}\nСтало: <b>${escapeHtml(newLabel)}</b>`;
              const sent = await sendTelegramNotification(env.BOT_TOKEN, user.chatId, msg);
              if (sent) {
                sub.lastStatus = ev.status;
                modified = true;
              }
            }
          }
        }

        if (modified) {
          await saveTrackerUser(kv, user, env.TOKEN_ENC_KEY);
        }
      }),
    );
  }

  await checkCalendar2027Updates(env);
}

export async function checkCalendar2027Updates(env: TrackerWorkerEnv): Promise<void> {
  const cache = env.CACHE;
  if (!cache || !env.BOT_TOKEN) return;

  try {
    const subsRaw = await cache.get('subscribers:cal:2027');
    if (!subsRaw) return;
    const subscribers = JSON.parse(subsRaw) as number[];
    if (!Array.isArray(subscribers) || subscribers.length === 0) return;

    const lastCheckRaw = await cache.get(CAL2027_LAST_CHECK_KEY);
    if (lastCheckRaw && Date.now() - Number(lastCheckRaw) < CAL2027_CHECK_INTERVAL_MS) {
      return;
    }
    await cache.put(CAL2027_LAST_CHECK_KEY, String(Date.now()));

    const siteUrl = (env.SITE_URL || 'https://coursing-stats.ru').replace(/\/+$/, '');
    const resp = await fetch(`${siteUrl}/data/v1/calendar/2027-changelog.json`);
    if (!resp.ok) return;

    const changelog = (await resp.json()) as CalendarChangelog;
    const latest = changelog?.entries?.[0];
    if (!latest?.version) return;

    const lastVersion = await cache.get(CAL2027_LAST_VERSION_KEY);
    if (!lastVersion) {
      await cache.put(CAL2027_LAST_VERSION_KEY, latest.version);
      return;
    }
    if (lastVersion === latest.version) return;

    const changesList = Array.isArray(latest.changes)
      ? latest.changes.slice(0, 5).map((c) => `• ${escapeHtml(c)}`).join('\n')
      : '';
    const msg =
      `<b>📅 Обновление плана состязаний 2027</b>\n` +
      `Версия ${escapeHtml(latest.version)} (${escapeHtml(latest.date || '')})\n` +
      `${escapeHtml(latest.title || '')}` +
      (changesList ? `\n\n${changesList}` : '');

    let deliveredCount = 0;
    for (const chatId of subscribers) {
      if (await sendTelegramNotification(env.BOT_TOKEN, chatId, msg)) {
        deliveredCount++;
      }
    }
    if (deliveredCount > 0) {
      await cache.put(CAL2027_LAST_VERSION_KEY, latest.version);
    }
  } catch (err) {
    console.error('[cal2027-notifier] failed:', err);
  }
}
