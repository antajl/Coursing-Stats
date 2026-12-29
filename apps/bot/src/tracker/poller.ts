import type { KVNamespace } from '../handlers/context';
import type { TrackerUserRecord, TrackerWorkerEnv } from './types';
import { getAllTrackerUserIds, getTrackerUser, saveTrackerUser } from './storage';
import { fetchRkfApplications } from './rkfApi';
import { detectStatusChanges, formatChangeMessage } from './diffEngine';
import { getLiveTrackerCompetitions, STATUS_RUSSIAN } from './competitions';

const MAX_RKF_POLLS_PER_CRON = 8;
const POLL_BATCH_SIZE = 4;
const CURSOR_KEY = 'trk:poll_cursor';

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function sendTelegramNotification(botToken: string, chatId: number, text: string): Promise<void> {
  if (!botToken) return;
  try {
    await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' }),
    });
  } catch (err) {
    console.error('[tracker-poller] Telegram notify failed:', err);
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
  let maxStepScanned = 0;

  for (let i = 0; i < orderedIds.length; i++) {
    maxStepScanned = i + 1;
    const u = await getTrackerUser(kv, orderedIds[i], env.TOKEN_ENC_KEY);
    if (!u) continue;
    const wantsRkf = Boolean(u.rkfToken) && rkfPolls < MAX_RKF_POLLS_PER_CRON;
    const wantsComps = Array.isArray(u.competitions) && u.competitions.length > 0;
    if (wantsRkf) rkfPolls++;
    if (wantsRkf || wantsComps) {
      pollQueue.push({ user: u, pollRkf: wantsRkf });
    }
  }

  const nextCursor = total > 0 ? (cursor + maxStepScanned) % total : 0;
  await kv.put(CURSOR_KEY, String(nextCursor)).catch(() => {});

  for (let i = 0; i < pollQueue.length; i += POLL_BATCH_SIZE) {
    const batch = pollQueue.slice(i, i + POLL_BATCH_SIZE);
    await Promise.allSettled(
      batch.map(async ({ user, pollRkf }) => {
        let modified = false;

        if (pollRkf && user.rkfToken) {
          try {
            const currentApps = await fetchRkfApplications(user.rkfToken, user.receivedBarcodes || []);
            const changes = detectStatusChanges(
              user.cachedApps || {},
              currentApps,
              user.receivedBarcodes || [],
            );

            for (const ch of changes) {
              await sendTelegramNotification(env.BOT_TOKEN, user.chatId, formatChangeMessage(ch));
            }

            user.cachedApps = {};
            for (const app of currentApps) {
              user.cachedApps[app.barcode] = {
                status: app.currentStatus,
                statusGroup: app.statusGroup,
                lastUpdated: app.lastUpdated,
              };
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
              await sendTelegramNotification(env.BOT_TOKEN, user.chatId, msg);
              sub.lastStatus = ev.status;
              modified = true;
            }
          }
        }

        if (modified) {
          await saveTrackerUser(kv, user, env.TOKEN_ENC_KEY);
        }
      }),
    );
  }
}
