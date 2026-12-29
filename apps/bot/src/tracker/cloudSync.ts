import type { KVNamespace } from '../handlers/context';
import type { TrackerCompetitionEvent } from './competitions';
import type { CompetitionSubscription, TrackerUserRecord } from './types';

interface CloudSyncPayload {
  receivedBarcodes?: string[];
  subscribedCompetitions?: string[];
  updatedAt?: string;
}

export async function hashRkfToken(token: string): Promise<string> {
  const bytes = new TextEncoder().encode(token);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function buildSubscriptionFromEvent(ev: TrackerCompetitionEvent): CompetitionSubscription {
  return {
    id: ev.id,
    query: ev.location,
    title: `${ev.discipline} (${ev.rank})`,
    city: ev.location,
    date: ev.dateRaw,
    lastStatus: ev.status,
    createdAt: new Date().toISOString(),
  };
}

function reconcileCompetitions(
  existing: CompetitionSubscription[],
  targetIds: string[],
  liveEvents: TrackerCompetitionEvent[],
): CompetitionSubscription[] {
  const existingMap = new Map(existing.map((c) => [String(c.id), c]));
  const eventMap = new Map(liveEvents.map((e) => [String(e.id), e]));
  const out: CompetitionSubscription[] = [];
  const seen = new Set<string>();

  for (const rawId of targetIds) {
    const id = String(rawId);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const prev = existingMap.get(id);
    if (prev) {
      out.push(prev);
      continue;
    }
    const ev = eventMap.get(id);
    if (ev) {
      out.push(buildSubscriptionFromEvent(ev));
    }
  }

  return out;
}

/**
 * Подтягивает состояние из sync:<sha256(token)> (общее хранилище с расширением и веб-кабинетом).
 * Возвращает true, если user был изменён и требует сохранения.
 */
export async function pullCloudSyncIntoUser(
  kv: KVNamespace | undefined,
  user: TrackerUserRecord,
  liveEvents: TrackerCompetitionEvent[],
  options: { mergeOnFirstLink?: boolean } = {},
): Promise<boolean> {
  if (!kv || !user.rkfToken) return false;

  try {
    const key = `sync:${await hashRkfToken(user.rkfToken)}`;
    const raw = await kv.get(key);
    if (!raw) return false;

    const cloud = JSON.parse(raw) as CloudSyncPayload;
    const cloudBarcodes = Array.isArray(cloud.receivedBarcodes) ? cloud.receivedBarcodes.map(String) : [];
    const cloudCompIds = Array.isArray(cloud.subscribedCompetitions) ? cloud.subscribedCompetitions.map(String) : [];

    if (options.mergeOnFirstLink) {
      user.receivedBarcodes = Array.from(new Set([...(user.receivedBarcodes || []), ...cloudBarcodes]));
      const mergedIds = Array.from(
        new Set([...(user.competitions || []).map((c) => String(c.id)), ...cloudCompIds]),
      );
      user.competitions = reconcileCompetitions(user.competitions || [], mergedIds, liveEvents);
      user.cloudSyncedAt = new Date().toISOString();
      return true;
    }

    if (!cloud.updatedAt || cloud.updatedAt <= (user.cloudSyncedAt || '')) {
      return false;
    }

    user.receivedBarcodes = cloudBarcodes.slice(0, 500);
    user.competitions = reconcileCompetitions(user.competitions || [], cloudCompIds.slice(0, 200), liveEvents);
    user.cloudSyncedAt = cloud.updatedAt;
    return true;
  } catch {
    return false;
  }
}

/**
 * Публикует локальные изменения бота в sync:<sha256(token)>, чтобы их увидели расширение и веб-кабинет.
 */
export async function pushUserToCloudSync(
  kv: KVNamespace | undefined,
  user: TrackerUserRecord,
): Promise<void> {
  if (!kv || !user.rkfToken) return;

  try {
    const key = `sync:${await hashRkfToken(user.rkfToken)}`;
    const updatedAt = new Date().toISOString();
    const payload: Required<CloudSyncPayload> = {
      receivedBarcodes: Array.from(new Set((user.receivedBarcodes || []).map(String))).slice(0, 500),
      subscribedCompetitions: Array.from(
        new Set((user.competitions || []).map((c) => String(c.id))),
      ).slice(0, 200),
      updatedAt,
    };
    await kv.put(key, JSON.stringify(payload));
    user.cloudSyncedAt = updatedAt;
  } catch {
    // Non-fatal sync error
  }
}
