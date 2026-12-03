// RKF Competitions & Trials Controller (ES Module)
import { renderCompetitionsList, getCompetitionStatus } from './competitions-render.js';
import { downloadCompetitionIcs } from './competitions-ics.js';
import {
  isValidTrackerPayload,
  loadBundled2026,
  fetchNetworkEvents,
  isMatchDiscipline,
  getEventDateSortKey,
} from './competitions-data.js';

const RKF_OFFICIAL_ARTICLE_URL = 'https://info.rkf.online/article/fb2b53ca-bdf2-5e35-bea2-2e973592e2d7';

let activeYear = 2026;
let currentDiscipline = 'Курсинг борзых';
let currentFilter = 'all';
let searchQuery = '';
let allEvents = [];
let trackedIds = new Set();
let showToastCallback = null;

export async function initCompetitions(showToast) {
  showToastCallback = showToast;
  await loadTrackedFromStorage();
  setupDomListeners();
  await switchYear(activeYear);
}

async function loadTrackedFromStorage() {
  const data = await chrome.storage.local.get('tracked_competitions');
  const arr = Array.isArray(data.tracked_competitions) ? data.tracked_competitions : [];
  trackedIds = new Set(arr);
  updateTrackedBadge();
}

function setupDomListeners() {
  const searchWrap = document.getElementById('comp-search-wrap');
  const searchBtn = document.getElementById('comp-search-btn');
  const searchInput = document.getElementById('comp-search-input');
  const searchClear = document.getElementById('comp-search-clear');

  if (searchBtn && searchWrap && searchInput) {
    searchBtn.addEventListener('click', () => {
      const isExpanded = searchWrap.classList.toggle('expanded');
      if (isExpanded) {
        searchInput.focus();
      } else if (!searchInput.value.trim()) {
        searchQuery = '';
        applyAndRender();
      }
    });

    searchInput.addEventListener('input', (e) => {
      searchQuery = (e.target.value || '').trim().toLowerCase();
      if (searchClear) searchClear.style.display = searchQuery ? 'inline-flex' : 'none';
      applyAndRender();
    });

    if (searchClear) {
      searchClear.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        searchClear.style.display = 'none';
        searchInput.focus();
        applyAndRender();
      });
    }
  }

  const yearSelect = document.getElementById('comp-year-select');
  if (yearSelect) {
    yearSelect.addEventListener('change', (e) => {
      activeYear = parseInt(e.target.value, 10) || 2026;
      switchYear(activeYear);
    });
  }

  const discSelect = document.getElementById('comp-discipline-select');
  if (discSelect) {
    discSelect.addEventListener('change', (e) => {
      currentDiscipline = e.target.value || 'Курсинг борзых';
      updateFilterCounters();
      applyAndRender();
    });
  }

  const statusSelect = document.getElementById('comp-status-select');
  if (statusSelect) {
    statusSelect.addEventListener('change', (e) => {
      currentFilter = e.target.value || 'all';
      applyAndRender();
    });
  }

  const rkfSourceLink = document.getElementById('link-rkf-source');
  if (rkfSourceLink) {
    rkfSourceLink.addEventListener('click', (e) => {
      e.preventDefault();
      chrome.tabs.create({ url: RKF_OFFICIAL_ARTICLE_URL });
    });
  }
}

export async function switchYear(year) {
  activeYear = year;
  allEvents = [];
  await loadAndRenderYear(year, false);
}

export async function refreshCompetitions() {
  await loadAndRenderYear(activeYear, true);
  if (showToastCallback) showToastCallback('Календарь соревнований обновлен');
}

async function loadAndRenderYear(year, forceNetwork = false) {
  const cacheKey = 'cached_calendar_' + year;
  const timeKey = 'cached_calendar_time_' + year;

  // 1. Fast local cache / bundled JSON load (0ms instantaneous render)
  if (!forceNetwork && allEvents.length === 0) {
    const stored = await chrome.storage.local.get([cacheKey]);
    const cached = stored[cacheKey];
    if (isValidTrackerPayload(cached)) {
      allEvents = cached;
      updateDisciplineCounters();
      updateFilterCounters();
      applyAndRender();
    } else if (year === 2026) {
      const bundled = await loadBundled2026();
      if (bundled.length > 0) {
        allEvents = bundled;
        updateDisciplineCounters();
        updateFilterCounters();
        applyAndRender();
        chrome.storage.local.set({ [cacheKey]: bundled, [timeKey]: Date.now() });
      }
    }
  }

  // If still empty (e.g. first load), show loading placeholder
  if (allEvents.length === 0) {
    const container = document.getElementById('comp-list');
    if (container) container.innerHTML = '<div class="comp-loading">Загрузка календаря соревнований...</div>';
  }

  // 2. Network revalidation (with fast timeout)
  const fresh = await fetchNetworkEvents(year, allEvents);
  if (Array.isArray(fresh) && fresh.length > 0) {
    allEvents = fresh;
    updateDisciplineCounters();
    updateFilterCounters();
    applyAndRender();
    await chrome.storage.local.set({ [cacheKey]: fresh, [timeKey]: Date.now() });
  }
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
  updateTrackedBadge();
}

function updateTrackedBadge() {
  const badge = document.getElementById('tab-competitions-count');
  if (badge) {
    if (trackedIds.size > 0) {
      badge.textContent = String(trackedIds.size);
      badge.style.display = 'inline-block';
    } else {
      badge.style.display = 'none';
    }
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
        ev.title,
        ev.rank,
        ev.discipline,
        ev.location,
        ev.club,
        ev.reglament,
        ev.summary,
        ev.judges,
        ev.notes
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

function handleExportIcs(eventId) {
  const ev = allEvents.find((item) => String(item.id) === String(eventId));
  if (!ev) return;
  const ok = downloadCompetitionIcs(ev);
  if (showToastCallback) {
    showToastCallback(ok ? 'Событие скачано для календаря (.ics)' : 'Не удалось распознать дату');
  }
}

async function handleToggleTrack(eventId, btn) {
  const isNowTracked = !trackedIds.has(String(eventId));
  if (isNowTracked) {
    trackedIds.add(String(eventId));
    btn.classList.add('active');
    btn.title = 'Отслеживается (нажмите для отмены)';
    if (showToastCallback) showToastCallback('Мероприятие добавлено в мониторинг');
  } else {
    trackedIds.delete(String(eventId));
    btn.classList.remove('active');
    btn.title = 'Отслеживать состязание';
    if (showToastCallback) showToastCallback('Мероприятие удалено из мониторинга');
  }

  await chrome.storage.local.set({ tracked_competitions: Array.from(trackedIds) });
  updateFilterCounters();
  if (currentFilter === 'tracked') {
    applyAndRender();
  }
}
