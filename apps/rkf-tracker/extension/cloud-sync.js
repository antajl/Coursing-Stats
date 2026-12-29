// Cloud Sync Service for Received Barcodes & Tracked Competitions (ES Module, SW-safe)
import { normalizeRkfToken } from './formatters.js';

const SYNC_URL = 'https://coursing-stats-tracker-bot.antajltube.workers.dev/api/sync';
const SYNC_TIMEOUT_MS = 5000;

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = SYNC_TIMEOUT_MS) {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: ctrl.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch (_) {
    return null;
  } finally {
    clearTimeout(tid);
  }
}

function sameStringSet(a, b) {
  if (a.size !== b.size) return false;
  for (const item of a) {
    if (!b.has(item)) return false;
  }
  return true;
}

export async function fetchCloudSyncState(token) {
  const clean = normalizeRkfToken(token);
  if (!clean || clean.length < 10) return null;
  const data = await fetchJsonWithTimeout(SYNC_URL, {
    method: 'GET',
    headers: { Authorization: `Bearer ${clean}`, Accept: 'application/json' },
    cache: 'no-store'
  });
  if (!data?.ok) return null;
  return {
    receivedBarcodes: Array.isArray(data.receivedBarcodes) ? data.receivedBarcodes.map(String) : [],
    subscribedCompetitions: Array.isArray(data.subscribedCompetitions) ? data.subscribedCompetitions.map(String) : [],
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null
  };
}

export async function pushCloudSyncState(token, receivedBarcodes, subscribedCompetitions) {
  const clean = normalizeRkfToken(token);
  if (!clean || clean.length < 10) return false;
  const data = await fetchJsonWithTimeout(SYNC_URL, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${clean}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      receivedBarcodes: Array.isArray(receivedBarcodes) ? receivedBarcodes.map(String).slice(0, 500) : [],
      subscribedCompetitions: Array.isArray(subscribedCompetitions) ? subscribedCompetitions.map(String).slice(0, 200) : []
    })
  });
  return Boolean(data?.ok);
}

export async function syncLocalWithCloud(token) {
  const cloud = await fetchCloudSyncState(token);
  if (!cloud) return null;

  const store = await chrome.storage.local.get(['rkf_received_docs', 'tracked_competitions', 'cs_sync_updated_at']);
  const localReceived = (store.rkf_received_docs && typeof store.rkf_received_docs === 'object') ? store.rkf_received_docs : {};
  const localTracked = Array.isArray(store.tracked_competitions) ? store.tracked_competitions.map(String) : [];
  const cloudTs = cloud.updatedAt ? (Date.parse(cloud.updatedAt) || 0) : 0;
  const localTs = Number(store.cs_sync_updated_at || 0);

  const cloudReceivedSet = new Set(cloud.receivedBarcodes);
  const cloudTrackedSet = new Set(cloud.subscribedCompetitions);

  if (cloudTs > 0 && cloudTs > localTs) {
    const nextReceivedMap = {};
    const nowIso = new Date().toISOString();
    for (const bc of cloudReceivedSet) {
      nextReceivedMap[bc] = localReceived[bc] || cloud.updatedAt || nowIso;
    }
    const nextTracked = Array.from(cloudTrackedSet);
    await chrome.storage.local.set({
      rkf_received_docs: nextReceivedMap,
      tracked_competitions: nextTracked,
      cs_sync_updated_at: cloudTs
    });
    return { receivedMap: nextReceivedMap, trackedIds: nextTracked };
  }

  const mergedReceivedMap = { ...localReceived };
  const nowIso = new Date().toISOString();
  for (const bc of cloudReceivedSet) {
    if (!mergedReceivedMap[bc]) mergedReceivedMap[bc] = cloud.updatedAt || nowIso;
  }
  const mergedReceivedSet = new Set(Object.keys(mergedReceivedMap));
  const mergedTrackedSet = new Set([...localTracked, ...cloudTrackedSet]);
  const mergedTracked = Array.from(mergedTrackedSet);

  const nextTs = Math.max(localTs, cloudTs);
  await chrome.storage.local.set({
    rkf_received_docs: mergedReceivedMap,
    tracked_competitions: mergedTracked,
    cs_sync_updated_at: nextTs
  });

  if (localTs > cloudTs || !sameStringSet(mergedReceivedSet, cloudReceivedSet) || !sameStringSet(mergedTrackedSet, cloudTrackedSet)) {
    pushCloudSyncState(token, Array.from(mergedReceivedSet), mergedTracked).catch(() => {});
  }
  return { receivedMap: mergedReceivedMap, trackedIds: mergedTracked };
}
