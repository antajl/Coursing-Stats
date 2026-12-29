// RKF Competitions & Trials Controller (ES Module)
import { renderCompetitionsList, getCompetitionStatus } from './competitions-render.js';
import { downloadCompetitionIcs } from './competitions-ics.js';
import {
  isValidTrackerPayload, loadBundled2026, getSnapshotTimestamp,
  fetchNetworkEvents, isMatchDiscipline, getEventDateSortKey,
} from './competitions-data.js';
import { pushCloudSyncState } from './cloud-sync.js';

const RKF_OFFICIAL_ARTICLE_URL = 'https://info.rkf.online/article/fb2b53ca-bdf2-5e35-bea2-2e973592e2d7';

let activeYear = 2026;
let currentDiscipline = 'Курсинг борзых';
let currentFilter = 'all';
let searchQuery = '';
let allEvents = [];
let lastNetworkSyncAt = 0;
let trackedIds = new Set();
let showToastCallback = null;

let storageListenerAttached = false;

export async function initCompetitions(showToast) {
  showToastCallback = showToast;
  await loadTrackedFromStorage();
  setupDomListeners();
  if (!storageListenerAttached && chrome.storage?.onChanged) {
    storageListenerAttached = true;
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      if (changes.tracked_competitions) {
        const arr = Array.isArray(changes.tracked_competitions.newValue) ? changes.tracked_competitions.newValue : [];
        trackedIds = new Set(arr.map(String));
        updateFilterCounters();
        applyAndRender();
      }
      if (activeYear === 2026 && changes.cached_calendar_2026 && isValidTrackerPayload(changes.cached_calendar_2026.newValue)) {
        allEvents = changes.cached_calendar_2026.newValue;
        renderUpdatedAt(changes.cached_calendar_time_2026?.newValue || getSnapshotTimestamp(allEvents));
        updateDisciplineCounters();
        updateFilterCounters();
        applyAndRender();
      }
    });
  }
  await switchYear(activeYear);
}

async function loadTrackedFromStorage() {
  const data = await chrome.storage.local.get('tracked_competitions');
  const arr = Array.isArray(data.tracked_competitions) ? data.tracked_competitions : [];
  trackedIds = new Set(arr.map(String));
}

function renderUpdatedAt(tsOrIso) {
  const el = document.getElementById('comp-updated-at');
  if (!el) return;
  const ts = typeof tsOrIso === 'number' ? tsOrIso : Date.parse(tsOrIso || '');
  if (!Number.isFinite(ts) || ts <= 0) {
    el.textContent = '';
    el.title = 'Время обновления календаря';
    return;
  }
  const dt = new Date(ts);
  el.textContent = `Обн. ${dt.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`;
  el.title = `Календарь обновлён: ${dt.toLocaleString('ru-RU')}`;
}

function setupDomListeners() {
  const searchWrap = document.getElementById('comp-search-wrap');
  const searchBtn = document.getElementById('comp-search-btn');
  const searchInput = document.getElementById('comp-search-input');
  const searchClear = document.getElementById('comp-search-clear');

  if (searchBtn && searchWrap && searchInput) {
    searchBtn.addEventListener('click', () => {
      if (searchWrap.classList.toggle('expanded')) searchInput.focus();
      else if (!searchInput.value.trim()) { searchQuery = ''; applyAndRender(); }
    });
    searchInput.addEventListener('input', (e) => {
      searchQuery = (e.target.value || '').trim().toLowerCase();
      if (searchClear) searchClear.style.display = searchQuery ? 'inline-flex' : 'none';
      applyAndRender();
    });
    if (searchClear) {
      searchClear.addEventListener('click', () => {
        searchInput.value = ''; searchQuery = '';
        searchClear.style.display = 'none'; searchInput.focus();
        applyAndRender();
      });
    }
  }
  const yearSelect = document.getElementById('comp-year-select');
  if (yearSelect) yearSelect.addEventListener('change', (e) => { activeYear = parseInt(e.target.value, 10) || 2026; switchYear(activeYear); });
  const discSelect = document.getElementById('comp-discipline-select');
  if (discSelect) discSelect.addEventListener('change', (e) => { currentDiscipline = e.target.value || 'Курсинг борзых'; updateFilterCounters(); applyAndRender(); });
  const statusSelect = document.getElementById('comp-status-select');
  if (statusSelect) statusSelect.addEventListener('change', (e) => { currentFilter = e.target.value || 'all'; applyAndRender(); });
  const rkfSourceLink = document.getElementById('link-rkf-source');
  if (rkfSourceLink) rkfSourceLink.addEventListener('click', (e) => { e.preventDefault(); chrome.tabs.create({ url: RKF_OFFICIAL_ARTICLE_URL }); });
}

export async function switchYear(year) {
  activeYear = year;
  allEvents = [];
  lastNetworkSyncAt = 0;
  await loadAndRenderYear(year, false);
}

export async function refreshCompetitions() {
  const res = await loadAndRenderYear(activeYear, true);
  if (showToastCallback) {
    showToastCallback(res.ok ? 'Календарь соревнований обновлен' : 'Не удалось обновить с сервера — показана копия', res.ok ? 2000 : 3000);
  }
  return res;
}

export async function revalidateCompetitionsIfStale(maxAgeMs = 5 * 60 * 1000) {
  if (Date.now() - lastNetworkSyncAt >= maxAgeMs) {
    await loadAndRenderYear(activeYear, false);
  }
}

async function loadAndRenderYear(year, forceNetwork = false) {
  const cacheKey = 'cached_calendar_' + year;
  const timeKey = 'cached_calendar_time_' + year;
  if (!forceNetwork && allEvents.length === 0) {
    const stored = await chrome.storage.local.get([cacheKey, timeKey]);
    const cached = isValidTrackerPayload(stored[cacheKey]) ? stored[cacheKey] : null;
    if (year === 2026) {
      const bundled = await loadBundled2026();
      const useBundled = bundled.length > 0 && (!cached || getSnapshotTimestamp(bundled) > getSnapshotTimestamp(cached));
      const picked = useBundled ? bundled : cached;
      if (picked) {
        allEvents = picked;
        renderUpdatedAt(useBundled ? getSnapshotTimestamp(bundled) : (stored[timeKey] || getSnapshotTimestamp(cached)));
        updateDisciplineCounters();
        updateFilterCounters();
        applyAndRender();
        if (useBundled) chrome.storage.local.set({ [cacheKey]: bundled, [timeKey]: Date.now() });
      }
    } else if (cached) {
      allEvents = cached;
      renderUpdatedAt(stored[timeKey] || getSnapshotTimestamp(cached));
      updateDisciplineCounters();
      updateFilterCounters();
      applyAndRender();
    }
  }
  if (allEvents.length === 0) {
    const container = document.getElementById('comp-list');
    if (container) container.innerHTML = '<div class="comp-loading">Загрузка календаря соревнований...</div>';
  }
  const net = await fetchNetworkEvents(year, { forceNetwork, fallbackEvents: allEvents });
  if (net.ok && Array.isArray(net.events) && net.events.length > 0) {
    allEvents = net.events;
    lastNetworkSyncAt = Date.now();
    renderUpdatedAt(net.updatedAt || lastNetworkSyncAt);
    updateDisciplineCounters();
    updateFilterCounters();
    applyAndRender();
    await chrome.storage.local.set({ [cacheKey]: net.events, [timeKey]: lastNetworkSyncAt });
    return { ok: true, source: net.source };
  }
  return { ok: false, source: null };
}

function updateDisciplineCounters() {
  const discSelect = document.getElementById('comp-discipline-select');
  if (!discSelect) return;
  const c = allEvents.filter((ev) => isMatchDiscipline(ev, 'Курсинг борзых')).length;
  const r = allEvents.filter((ev) => isMatchDiscipline(ev, 'Бега борзых')).length;
  const b = allEvents.filter((ev) => isMatchDiscipline(ev, 'БЗМП')).length;
  for (const opt of discSelect.options) {
    if (opt.value === 'Курсинг борзых') opt.textContent = `Курсинг борзых (${c})`;
    else if (opt.value === 'Бега борзых') opt.textContent = `Бега борзых (${r})`;
    else if (opt.value === 'БЗМП') opt.textContent = `БЗМП (${b})`;
  }
}

function updateFilterCounters() {
  const statusSelect = document.getElementById('comp-status-select');
  if (!statusSelect) return;

  const discEvents = allEvents.filter((ev) => isMatchDiscipline(ev, currentDiscipline));
  let approved = 0;
  let pending = 0;
  let delayed = 0;
  let tracked = 0;

  for (const ev of discEvents) {
    const st = getCompetitionStatus(ev).key;
    if (st === 'approved') approved++;
    else if (st === 'delayed') delayed++;
    else pending++;

    if (trackedIds.has(String(ev.id))) tracked++;
  }

  for (const opt of statusSelect.options) {
    if (opt.value === 'all') opt.textContent = `Все статусы (${discEvents.length})`;
    else if (opt.value === 'approved') opt.textContent = `Утверждено (${approved})`;
    else if (opt.value === 'pending') opt.textContent = `На согласовании (${pending})`;
    else if (opt.value === 'delayed') opt.textContent = `Задержано (${delayed})`;
    else if (opt.value === 'tracked') opt.textContent = `Отслеживаемые (${tracked})`;
  }
}

function applyAndRender() {
  const container = document.getElementById('comp-list');
  if (!container) return;

  const filtered = allEvents.filter((ev) => {
    if (!isMatchDiscipline(ev, currentDiscipline)) return false;

    const statusKey = getCompetitionStatus(ev).key;
    const isTracked = trackedIds.has(String(ev.id));

    if (currentFilter === 'approved' && statusKey !== 'approved') return false;
    if (currentFilter === 'pending' && statusKey !== 'pending') return false;
    if (currentFilter === 'delayed' && statusKey !== 'delayed') return false;
    if (currentFilter === 'tracked' && !isTracked) return false;

    if (searchQuery) {
      const haystack = [
        ev.title, ev.rank, ev.competition_kind, ev.discipline, ev.location,
        ev.club, ev.host_club, ev.reglament, ev.rules_file, ev.summary, ev.judges, ev.notes
      ].filter(Boolean).join(' ').toLowerCase();

      if (!haystack.includes(searchQuery)) return false;
    }

    return true;
  });

  // Sort descending: from latest to earliest
  filtered.sort((a, b) => {
    const dateA = getEventDateSortKey(a);
    const dateB = getEventDateSortKey(b);
    return dateB.localeCompare(dateA);
  });

  renderCompetitionsList(container, filtered, trackedIds, handleToggleTrack, handleExportIcs);
}

function handleExportIcs(ev) {
  if (!ev) return;
  const ok = downloadCompetitionIcs(ev);
  if (showToastCallback) {
    showToastCallback(ok ? 'Событие скачано для календаря (.ics)' : 'Не удалось распознать дату');
  }
}

async function handleToggleTrack(eventId) {
  const key = String(eventId);
  const isNowTracked = !trackedIds.has(key);
  if (isNowTracked) {
    trackedIds.add(key);
    if (showToastCallback) showToastCallback('Мероприятие добавлено в мониторинг');
  } else {
    trackedIds.delete(key);
    if (showToastCallback) showToastCallback('Мероприятие удалено из мониторинга');
  }
  document.querySelectorAll('.btn-track').forEach((el) => {
    if (el.getAttribute('data-event-id') === key) {
      el.classList.toggle('active', isNowTracked);
      el.title = isNowTracked ? 'Отслеживается (нажмите для отмены)' : 'Отслеживать состязание';
    }
  });
  const nextArr = Array.from(trackedIds);
  await chrome.storage.local.set({ tracked_competitions: nextArr, cs_sync_updated_at: Date.now() });
  chrome.storage.local.get(['rkfToken', 'rkf_received_docs']).then((st) => {
    if (st.rkfToken) pushCloudSyncState(st.rkfToken, Object.keys(st.rkf_received_docs || {}), nextArr).catch(() => {});
  }).catch(() => {});
  updateFilterCounters();
  if (currentFilter === 'tracked') applyAndRender();
}
