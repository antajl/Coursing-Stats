// CoursingStats RKF Tracker — Background Service Worker (Manifest V3 ES Module)
import { fetchAppsData } from './api.js';
import { formatDogName, formatDocTitle } from './formatters.js';
import { fetchNetworkEvents } from './competitions-data.js';
import { getCompetitionStatus } from './competitions-render.js';

const ALARM_NAME = 'rkf_check_alarm';
const DEFAULT_INTERVAL_MINUTES = 60;

chrome.runtime.onInstalled.addListener(async () => {
  const store = await chrome.storage.local.get(['pref_interval', 'pref_notify', 'pref_sound']);
  const interval = store.pref_interval ? parseInt(store.pref_interval, 10) : DEFAULT_INTERVAL_MINUTES;
  const prefNotify = store.pref_notify !== undefined ? store.pref_notify : true;
  const prefSound = store.pref_sound !== undefined ? store.pref_sound : true;

  await chrome.storage.local.set({
    pref_interval: interval,
    pref_notify: prefNotify,
    pref_sound: prefSound
  });

  setupPeriodicAlarm(interval);
  updateExtensionBadge();
});

chrome.runtime.onStartup.addListener(async () => {
  const { pref_interval } = await chrome.storage.local.get('pref_interval');
  const interval = pref_interval ? parseInt(pref_interval, 10) : DEFAULT_INTERVAL_MINUTES;
  setupPeriodicAlarm(interval);
  updateExtensionBadge();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.pref_interval) {
    const newInterval = parseInt(changes.pref_interval.newValue, 10) || DEFAULT_INTERVAL_MINUTES;
    setupPeriodicAlarm(newInterval);
  }
  if (changes.cached_apps || changes.rkf_received_docs) {
    updateExtensionBadge();
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'OPEN_TRACKER_TAB') {
    openOrFocusTrackerTab(msg.tab || '').then(() => sendResponse({ ok: true })).catch(() => sendResponse({ ok: false }));
    return true;
  }
  return false;
});

async function openOrFocusTrackerTab(tabParam = '') {
  const baseUrl = chrome.runtime.getURL('popup.html');
  try {
    if (!tabParam) {
      const tabs = await chrome.tabs.query({ url: `${baseUrl}*` });
      if (tabs && tabs.length > 0) {
        const target = tabs[0];
        await chrome.tabs.update(target.id, { active: true });
        if (target.windowId != null) await chrome.windows.update(target.windowId, { focused: true });
        return;
      }
    }
  } catch (_) {}
  const url = tabParam ? `${baseUrl}?mode=tab&tab=${encodeURIComponent(tabParam)}` : `${baseUrl}?mode=tab`;
  await chrome.tabs.create({ url });
}

chrome.notifications.onClicked.addListener((notifId) => {
  const isComp = String(notifId || '').startsWith('rkf_comp_');
  openOrFocusTrackerTab(isComp ? 'competitions' : '').catch(() => {});
});

async function updateExtensionBadge() {
  try {
    const store = await chrome.storage.local.get(['cached_apps', 'rkf_received_docs']);
    const apps = store.cached_apps || [];
    const received = store.rkf_received_docs || {};
    const readyCount = apps.filter((a) => a.statusGroup === 'ready' && !received[a.barcode]).length;
    if (readyCount > 0) {
      chrome.action.setBadgeText({ text: String(readyCount) });
      chrome.action.setBadgeBackgroundColor({ color: '#047857' });
      if (chrome.action.setBadgeTextColor) chrome.action.setBadgeTextColor({ color: '#FFFFFF' });
    } else {
      chrome.action.setBadgeText({ text: '' });
    }
  } catch (_) {}
}

function setupPeriodicAlarm(intervalMinutes) {
  if (intervalMinutes <= 0) {
    chrome.alarms.clear(ALARM_NAME);
    return;
  }
  const safeMinutes = Math.max(15, intervalMinutes);
  chrome.alarms.clear(ALARM_NAME, () => {
    chrome.alarms.create(ALARM_NAME, {
      periodInMinutes: safeMinutes,
      delayInMinutes: safeMinutes
    });
  });
}

function buildCompetitionIndex(events) {
  const byComposite = new Map();
  const byId = new Map();
  const idCounts = new Map();

  for (const ev of events) {
    if (!ev || ev.id == null) continue;
    const idStr = String(ev.id);
    const compKey = `${idStr}|${String(ev.rank || '').trim().toLowerCase()}`;
    if (!byComposite.has(compKey)) byComposite.set(compKey, ev);
    idCounts.set(idStr, (idCounts.get(idStr) || 0) + 1);
    if (!byId.has(idStr)) byId.set(idStr, ev);
  }

  return { byComposite, byId, idCounts };
}

export async function refreshCompetitionsBackground(storeInput) {
  const store = storeInput || await chrome.storage.local.get([
    'cached_calendar_2026',
    'tracked_competitions',
    'pref_notify',
    'pref_sound'
  ]);
  const prevEvents = Array.isArray(store.cached_calendar_2026) ? store.cached_calendar_2026 : [];
  const net = await fetchNetworkEvents(2026, { forceNetwork: false, fallbackEvents: prevEvents });
  if (!net.ok || !Array.isArray(net.events) || net.events.length === 0) return { updated: false, notified: 0 };

  const trackedSet = new Set((Array.isArray(store.tracked_competitions) ? store.tracked_competitions : []).map(String));
  const notifyEnabled = store.pref_notify !== false;
  const soundEnabled = store.pref_sound !== false;
  let notified = 0;

  if (trackedSet.size > 0 && prevEvents.length > 0 && notifyEnabled) {
    const prevIdx = buildCompetitionIndex(prevEvents);
    for (const ev of net.events) {
      if (!ev || !trackedSet.has(String(ev.id))) continue;
      const idStr = String(ev.id);
      const compKey = `${idStr}|${String(ev.rank || '').trim().toLowerCase()}`;
      const prev = prevIdx.byComposite.get(compKey) || (prevIdx.idCounts.get(idStr) === 1 ? prevIdx.byId.get(idStr) : null);
      if (!prev) continue;

      const prevStatus = getCompetitionStatus(prev);
      const nextStatus = getCompetitionStatus(ev);
      if (prevStatus.key !== nextStatus.key) {
        const titleLine = [ev.dateRaw || '', ev.rank || ev.discipline || 'Состязание'].filter(Boolean).join(' • ');
        const locLine = ev.location || '';
        const prevSuffix = prevStatus.label ? ` (ранее: ${prevStatus.label})` : '';
        chrome.notifications.create(`rkf_comp_${idStr}_${Date.now()}_${notified}`, {
          type: 'basic',
          iconUrl: 'icons/icon128.png',
          title: `Соревнование РКФ: ${nextStatus.label}`,
          message: `${titleLine}\n${locLine}${prevSuffix}`.trim(),
          priority: 2,
          silent: !soundEnabled
        });
        notified++;
      }
    }
  }

  await chrome.storage.local.set({
    cached_calendar_2026: net.events,
    cached_calendar_time_2026: Date.now()
  });
  return { updated: true, notified };
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== ALARM_NAME) return;

  const store = await chrome.storage.local.get([
    'rkfToken',
    'profileId',
    'userUuid',
    'cached_apps',
    'cached_calendar_2026',
    'tracked_competitions',
    'pref_notify',
    'pref_sound',
    'rkf_received_docs'
  ]);

  await refreshCompetitionsBackground(store).catch((err) => {
    console.warn('[RKF Background] Competition sync error:', err);
  });

  if (!store.rkfToken) return;

  try {
    await performBackgroundCheck(store);
  } catch (err) {
    console.warn('[RKF Background Check] Error during check:', err);
  }
});

async function performBackgroundCheck(store) {
  let sortedApps;
  try {
    sortedApps = await fetchAppsData(
      store.rkfToken,
      store.profileId,
      store.userUuid,
      store.rkf_received_docs || {}
    );
  } catch (err) {
    if (err?.message === 'AUTH_EXPIRED') {
      console.warn('[RKF Background] Auth expired');
      return;
    }
    throw err;
  }

  const oldApps = Array.isArray(store.cached_apps) ? store.cached_apps : [];
  const oldMap = new Map(oldApps.map((a) => [a.barcode, a]));
  const notifyEnabled = store.pref_notify !== false;
  const soundEnabled = store.pref_sound !== false;

  if (notifyEnabled) {
    for (const newApp of sortedApps) {
      const prev = oldMap.get(newApp.barcode);
      if (prev && prev.currentStatus && prev.currentStatus !== newApp.currentStatus) {
        showStatusNotification(newApp, prev.currentStatus, soundEnabled);
      }
    }
  }

  await chrome.storage.local.set({
    cached_apps: sortedApps,
    cached_time: new Date().toISOString()
  });
  await updateExtensionBadge();
}

function showStatusNotification(app, prevStatus, soundEnabled) {
  const dog = formatDogName(app.dogName) || 'Собака';
  const doc = formatDocTitle(app.documentName) || 'Заявка РКФ';
  chrome.notifications.create(`rkf_status_${app.barcode}_${Date.now()}`, {
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: `Статус изменен: ${app.currentStatus}`,
    message: `${dog} • ${doc}\n(Ранее: ${prevStatus})`,
    priority: 2,
    silent: !soundEnabled
  });
}
