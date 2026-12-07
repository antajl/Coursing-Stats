// RKF Competitions Data Service (ES Module)
// Handles caching, bundled data fallback, validation and sorting

export function isValidTrackerPayload(events) {
  if (!Array.isArray(events) || events.length === 0) return false;
  const first = events[0];
  return Boolean(first && (first.discipline || first.sheetName || first.competition_type));
}

export async function loadBundled2026() {
  try {
    const url = chrome.runtime?.getURL ? chrome.runtime.getURL('rkf-competitions-2026.json') : './rkf-competitions-2026.json';
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) return data;
    }
  } catch (_) {}
  return [];
}

export function isCalendarYearPayload(events, expectedYear) {
  let matching = 0;
  let other = 0;
  for (const ev of events) {
    const m = String(ev?.dateRaw || ev?.date_start || '').match(/\b(20\d{2})\b/);
    if (!m) continue;
    if (Number(m[1]) === expectedYear) matching += 1;
    else other += 1;
  }
  if (matching + other === 0) return false;
  return matching > 0 && matching >= other;
}

export async function fetchWithTimeout(url, timeoutMs = 2500) {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    clearTimeout(tid);
    return res;
  } catch (_) {
    clearTimeout(tid);
    return null;
  }
}

export async function fetchNetworkEvents(year, fallbackEvents = []) {
  if (year === 2026) {
    const workerRes = await fetchWithTimeout('https://coursing-stats-tracker-bot.antajltube.workers.dev/api/competitions', 4000);
    if (workerRes?.ok) {
      try {
        const payload = await workerRes.json();
        if (payload?.ok && Array.isArray(payload.events) && payload.events.length > 0 && isCalendarYearPayload(payload.events, 2026)) {
          return payload.events;
        }
      } catch (_) {}
    }
    return fallbackEvents.length > 0 ? fallbackEvents : await loadBundled2026();
  }

  const res = await fetchWithTimeout(`https://coursing-stats.ru/data/v1/calendar/${year}.json`, 3000);
  if (res?.ok) {
    try {
      const data = await res.json();
      return Array.isArray(data.events) ? data.events : [];
    } catch (_) {}
  }
  return null;
}

export function isMatchDiscipline(ev, disc) {
  const target = (ev.discipline || ev.competition_type || ev.sheetName || '').toLowerCase();
  return disc === 'БЗМП' ? (target.includes('бзмп') || target.includes('приманк')) : target.includes(disc.toLowerCase());
}

export function getEventDateSortKey(ev) {
  if (ev.date_start) return ev.date_start;
  const raw = ev.dateRaw || '';
  const m = raw.match(/(\d{2})\.(\d{2})\.(\d{4})/);
  if (m) {
    return `${m[3]}-${m[2]}-${m[1]}`;
  }
  return '1970-01-01';
}
