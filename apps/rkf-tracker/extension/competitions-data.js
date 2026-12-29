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

export function getSnapshotTimestamp(events) {
  if (!Array.isArray(events)) return 0;
  let maxTs = 0;
  for (const ev of events) {
    const ts = Date.parse(ev?.updatedAt || '');
    if (Number.isFinite(ts) && ts > maxTs) maxTs = ts;
  }
  return maxTs;
}

export async function fetchWithTimeout(url, timeoutMs = 4000, options = {}) {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: ctrl.signal });
    clearTimeout(tid);
    return res;
  } catch (_) {
    clearTimeout(tid);
    return null;
  }
}

function formatCdnDateRange(dateStart, dateEnd) {
  const s = String(dateStart || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!s) return '';
  const e = String(dateEnd || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!e || (e[1] === s[1] && e[2] === s[2] && e[3] === s[3])) {
    return `${s[3]}.${s[2]}.${s[1]}`;
  }
  if (e[1] === s[1] && e[2] === s[2]) {
    return `${s[3]}-${e[3]}.${s[2]}.${s[1]}`;
  }
  return `${s[3]}.${s[2]}.${s[1]} — ${e[3]}.${e[2]}.${e[1]}`;
}

export function mapCdn2026Events(cdnEvents, fallbackEvents = [], updatedAt = null) {
  if (!Array.isArray(cdnEvents)) return [];
  const lookup = new Map();
  for (const fb of Array.isArray(fallbackEvents) ? fallbackEvents : []) {
    const key = [fb?.dateRaw, fb?.discipline, fb?.rank]
      .map((v) => String(v || '').trim().toLowerCase())
      .join('|');
    if (!lookup.has(key)) lookup.set(key, []);
    lookup.get(key).push(fb);
  }

  const stamp = updatedAt || new Date().toISOString();
  const mapped = [];
  for (const ev of cdnEvents) {
    if (!ev || !ev.approval_status) continue;
    const dateRaw = formatCdnDateRange(ev.date_start, ev.date_end);
    const discipline = ev.competition_type || '';
    const rank = ev.competition_kind || '';
    const key = [dateRaw, discipline, rank]
      .map((v) => String(v || '').trim().toLowerCase())
      .join('|');
    const queue = lookup.get(key);
    const prev = queue && queue.length > 0 ? queue.shift() : null;

    mapped.push({
      id: prev?.id || String(ev.id),
      sheetName: prev?.sheetName || discipline,
      dateRaw,
      discipline,
      rank,
      location: ev.location || ev.region || '',
      club: ev.host_club || ev.title || '',
      status: ev.approval_status,
      reglament: ev.regulation_status || ev.rules_file || '',
      summary: ev.commission_status || '',
      decision: ev.commission_decision || '',
      judges: ev.judges || prev?.judges || '',
      notes: ev.notes || '',
      site_event_id: ev.has_results ? ev.id : (prev?.site_event_id ?? null),
      updatedAt: stamp,
    });
  }
  return mapped;
}

export function normalize2027Events(rawEvents) {
  if (!Array.isArray(rawEvents)) return [];
  return rawEvents.map((ev) => {
    const notesStr = String(ev?.notes || '');
    const inferredStatus = notesStr.toLowerCase().includes('задержан')
      ? 'DELAYED'
      : ev?.confirmed === 1
      ? 'APPROVED'
      : 'PENDING';
    return {
      id: String(ev?.id ?? ''),
      sheetName: ev?.competition_type || '',
      dateRaw: formatCdnDateRange(ev?.date_start, ev?.date_end),
      date_start: ev?.date_start || '',
      date_end: ev?.date_end || ev?.date_start || '',
      discipline: ev?.competition_type || (ev?.event_type === 'coursing' ? 'Курсинг борзых' : 'Бега борзых'),
      rank: ev?.competition_kind || '',
      location: ev?.location || ev?.region || '',
      club: ev?.host_club || ev?.title || '',
      reglament: ev?.regulation_status || ev?.rules_file || '',
      summary: ev?.commission_status || '',
      decision: ev?.commission_decision || '',
      judges: ev?.judges || '',
      notes: ev?.notes || '',
      status: ev?.approval_status || inferredStatus,
      confirmed: ev?.confirmed,
      site_event_id: ev?.has_results ? ev.id : null,
    };
  });
}

export async function fetchNetworkEvents(year, opts = {}) {
  const options = Array.isArray(opts) ? { fallbackEvents: opts, forceNetwork: false } : (opts || {});
  const fallbackEvents = Array.isArray(options.fallbackEvents) ? options.fallbackEvents : [];
  const cacheMode = options.forceNetwork ? 'no-store' : 'no-cache';

  if (year === 2026) {
    const workerRes = await fetchWithTimeout(
      'https://coursing-stats-tracker-bot.antajltube.workers.dev/api/competitions',
      6000,
      { cache: cacheMode }
    );
    if (workerRes?.ok) {
      try {
        const payload = await workerRes.json();
        if (payload?.ok && Array.isArray(payload.events) && payload.events.length > 0 && isCalendarYearPayload(payload.events, 2026)) {
          return {
            ok: true,
            events: payload.events,
            updatedAt: payload.updatedAt || null,
            source: 'worker',
          };
        }
      } catch (_) {}
    }

    const cdnRes = await fetchWithTimeout(
      'https://coursing-stats.ru/data/v1/calendar/2026.json',
      6000,
      { cache: cacheMode }
    );
    if (cdnRes?.ok) {
      try {
        const data = await cdnRes.json();
        const updatedAt = cdnRes.headers.get('last-modified') || new Date().toISOString();
        const mapped = mapCdn2026Events(data?.events, fallbackEvents, updatedAt);
        if (mapped.length > 0 && isCalendarYearPayload(mapped, 2026)) {
          return { ok: true, events: mapped, updatedAt, source: 'cdn' };
        }
      } catch (_) {}
    }

    return { ok: false, events: null, updatedAt: null, source: null };
  }

  const res = await fetchWithTimeout(
    `https://coursing-stats.ru/data/v1/calendar/${year}.json`,
    6000,
    { cache: cacheMode }
  );
  if (res?.ok) {
    try {
      const data = await res.json();
      const rawEvents = Array.isArray(data?.events) ? data.events : [];
      if (rawEvents.length > 0) {
        return { ok: true, events: normalize2027Events(rawEvents), updatedAt: res.headers.get('last-modified') || null, source: 'cdn' };
      }
    } catch (_) {}
  }
  return { ok: false, events: null, updatedAt: null, source: null };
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
