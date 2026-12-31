// CoursingStats RKF Tracker — Main Popup Orchestrator (ES Module)
import { checkAuthFromTabs, fetchAppsData } from './api.js';
import { renderApps, handleSearch, toggleAppReceived } from './render.js';
import { setupBatchPrintMode } from './print-receipt.js';
import { setupSettings } from './settings.js';
import { initCompetitions, refreshCompetitions, revalidateCompetitionsIfStale } from './competitions.js';
import { syncLocalWithCloud, pushCloudSyncState } from './cloud-sync.js';

const COOLDOWN_SECONDS = 60;
let currentFilter = 'all';
let currentMainTab = 'apps';
let isCoolingDown = false;
let cooldownTimer = null;
let currentApps = [];
let currentMeta = {};
let toastTimer = null;
let switchTabFn = null;

// DOM Elements
const authCard = document.getElementById('auth-card');
const mainDashboard = document.getElementById('main-dashboard');
const statusBadge = document.getElementById('status-badge');
const statusDot = document.getElementById('status-dot');
const btnRefresh = document.getElementById('btn-refresh');
const btnRefreshText = document.getElementById('btn-refresh-text');
const btnFullscreen = document.getElementById('btn-fullscreen');
const searchInput = document.getElementById('search-input');
const toast = document.getElementById('toast');
const errorModal = document.getElementById('error-modal');

document.addEventListener('DOMContentLoaded', async () => {
  if (window.innerWidth > 800 || new URLSearchParams(window.location.search).get('mode') === 'tab') {
    document.documentElement.classList.add('is-tab-mode');
    document.body.classList.add('is-tab-mode');
  }
  setupEventListeners();
  setupSettings(showToast, handleLogout, openFullscreenTab);
  setupStorageSync();
  if (new URLSearchParams(window.location.search).get('tab') === 'competitions' && switchTabFn) {
    switchTabFn(true);
  }
  checkAuthAndInit();
  initCompetitions(showToast);
});

function setupEventListeners() {
  btnRefresh.addEventListener('click', triggerRefresh);
  btnFullscreen.addEventListener('click', openFullscreenTab);

  // Tabs navigation with smooth animation
  const tabApps = document.getElementById('tab-btn-apps');
  const tabComps = document.getElementById('tab-btn-competitions');
  const secApps = document.getElementById('section-apps');
  const secComps = document.getElementById('section-competitions');

  const switchTab = (toComps) => {
    currentMainTab = toComps ? 'competitions' : 'apps';
    tabApps.classList.toggle('active', !toComps);
    tabComps.classList.toggle('active', toComps);
    secApps.classList.toggle('active', !toComps);
    secComps.classList.toggle('active', toComps);
    if (toComps) {
      btnRefresh.disabled = false;
      btnRefreshText.innerText = 'Обновить';
      revalidateCompetitionsIfStale();
    } else {
      btnRefresh.disabled = isCoolingDown;
      if (!isCoolingDown) btnRefreshText.innerText = 'Обновить';
    }
  };
  switchTabFn = switchTab;
  tabApps.addEventListener('click', () => switchTab(false));
  tabComps.addEventListener('click', () => switchTab(true));

  // Web tracker and Bot buttons
  const brandLink = document.getElementById('brand-link');
  if (brandLink) brandLink.addEventListener('click', (e) => { e.preventDefault(); openWebTracker(); });

  const btnWebTracker = document.getElementById('btn-open-web-tracker');
  if (btnWebTracker) btnWebTracker.addEventListener('click', openWebTracker);

  const btnConnectTg = document.getElementById('btn-connect-telegram');
  if (btnConnectTg) btnConnectTg.addEventListener('click', () => connectTelegramBot(btnConnectTg));

  const btnOpenRkf = document.getElementById('btn-open-rkf');
  if (btnOpenRkf) btnOpenRkf.addEventListener('click', () => chrome.tabs.create({ url: 'https://rkf.online' }));

  // Apps Expandable Search
  const appsSearchWrap = document.getElementById('apps-search-wrap');
  const appsSearchBtn = document.getElementById('apps-search-btn');
  const appsSearchClear = document.getElementById('apps-search-clear');

  if (appsSearchBtn && appsSearchWrap && searchInput) {
    appsSearchBtn.addEventListener('click', () => {
      if (appsSearchWrap.classList.toggle('expanded')) searchInput.focus();
      else if (!searchInput.value.trim()) handleSearch(currentFilter);
    });
    searchInput.addEventListener('input', () => {
      if (appsSearchClear) appsSearchClear.style.display = searchInput.value ? 'inline-flex' : 'none';
      handleSearch(currentFilter);
    });
    if (appsSearchClear) {
      appsSearchClear.addEventListener('click', () => {
        searchInput.value = '';
        appsSearchClear.style.display = 'none';
        searchInput.focus();
        handleSearch(currentFilter);
      });
    }
  } else if (searchInput) {
    searchInput.addEventListener('input', () => handleSearch(currentFilter));
  }

  document.querySelectorAll('.filter-bar .filter-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('.filter-bar .filter-pill').forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      currentFilter = pill.getAttribute('data-filter');
      handleSearch(currentFilter);
    });
  });

  const btnCloseError = document.getElementById('btn-close-error');
  if (btnCloseError) btnCloseError.addEventListener('click', () => { errorModal.style.display = 'none'; });
  if (errorModal) {
    errorModal.addEventListener('click', (e) => {
      if (e.target === errorModal) errorModal.style.display = 'none';
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && errorModal && errorModal.style.display !== 'none') {
      errorModal.style.display = 'none';
    }
  });

  setupBatchPrintMode(() => currentApps);
}

function openFullscreenTab() {
  chrome.tabs.create({ url: chrome.runtime.getURL('popup.html?mode=tab') });
}

function openWebTracker() {
  // Token is transferred securely via site-bridge.js postMessage without exposing it in URL/history
  chrome.tabs.create({ url: 'https://coursing-stats.ru/tracker/' });
}

async function connectTelegramBot(btn) {
  try {
    const store = await chrome.storage.local.get(['rkfToken']);
    if (!store.rkfToken) {
      showToast('Токен не найден. Войдите на rkf.online');
      return;
    }
    showToast('Открываем Telegram... Нажмите «Запустить» в боте', 3500);
    if (btn) btn.disabled = true;

    const resp = await fetch('https://coursing-stats-tracker-bot.antajltube.workers.dev/api/auth/ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apikey: store.rkfToken })
    });
    const data = await resp.json();
    if (data?.ok && data?.botUrl) {
      chrome.tabs.create({ url: data.botUrl });
      return;
    }
    showToast('Не удалось создать одноразовую ссылку привязки');
  } catch (_) {
    showToast('Ошибка привязки Telegram');
  } finally {
    if (btn) setTimeout(() => { btn.disabled = false; }, 1500);
  }
}

function showAuthScreen() {
  document.body.classList.add('is-logged-out');
  authCard.style.display = 'block';
  mainDashboard.style.display = 'none';
  statusBadge.style.display = 'none';
}

function handleCopyBarcode(barcode) {
  showToast('Трек-номер скопирован: ' + barcode);
}

function updateFilterCountersFromApps(apps) {
  const activeCount = apps.filter((a) => a.statusGroup === 'active').length;
  const toPickupCount = apps.filter((a) => a.statusGroup === 'ready' && !a.isReceived).length;
  const collectedCount = apps.filter((a) => a.statusGroup === 'ready' && a.isReceived).length;
  const rejectedCount = apps.filter((a) => a.statusGroup === 'rejected').length;
  const el = (id) => document.getElementById(id);
  if (el('cnt-all')) el('cnt-all').innerText = `(${apps.length})`;
  if (el('cnt-active')) el('cnt-active').innerText = `(${activeCount})`;
  if (el('cnt-pickup')) el('cnt-pickup').innerText = `(${toPickupCount})`;
  if (el('cnt-collected')) el('cnt-collected').innerText = `(${collectedCount})`;
  if (el('cnt-rejected')) el('cnt-rejected').innerText = `(${rejectedCount})`;
  const rejTab = document.querySelector('.filter-pill[data-filter="rejected"]');
  if (rejTab) rejTab.style.display = rejectedCount > 0 ? 'inline-flex' : 'none';
}

const STORE_KEYS = ['rkfToken', 'profileId', 'userUuid', 'cached_apps', 'cached_time', 'rkf_last_refresh_timestamp', 'rkf_received_docs'];

async function checkAuthAndInit() {
  let store = await chrome.storage.local.get(STORE_KEYS);
  if (!store.rkfToken && (await checkAuthFromTabs())) {
    showToast('Авторизация из вкладки РКФ успешна!');
    store = await chrome.storage.local.get(STORE_KEYS);
  }
  if (store.rkfToken) showDashboard(store);
  else showAuthScreen();
}

async function showDashboard(store) {
  document.body.classList.remove('is-logged-out');
  authCard.style.display = 'none';
  mainDashboard.style.display = 'flex';
  statusBadge.style.display = 'inline-flex';

  const lastTime = parseInt(store.rkf_last_refresh_timestamp || '0', 10);
  const elapsed = Math.floor((Date.now() - lastTime) / 1000);
  const withinCooldown = Number.isFinite(elapsed) && elapsed >= 0 && elapsed < COOLDOWN_SECONDS;

  if (store.cached_apps && store.cached_apps.length > 0) {
    currentApps = store.cached_apps;
    currentMeta = { lastUpdated: store.cached_time || new Date().toISOString(), userUuid: store.userUuid };
    renderApps(currentApps, currentMeta, handleToggleCheck, handleCopyBarcode);
    updateBadge(currentApps, store.rkf_received_docs || {});
    handleSearch(currentFilter);
  }

  // Если с последнего авто/ручного обновления ещё не прошло 60 сек — не делаем повторный запрос и держим кулдаун
  if (withinCooldown && store.cached_apps && store.cached_apps.length > 0) {
    startCooldown(COOLDOWN_SECONDS - elapsed);
    setStatusState('ok');
    return;
  }

  // Автоматическое обновление при открытии запускает тот же 60-сек кулдаун на ручной кнопке
  await chrome.storage.local.set({ rkf_last_refresh_timestamp: Date.now() });
  startCooldown(COOLDOWN_SECONDS);
  fetchData(store.rkfToken, store.profileId, store.userUuid);
}

async function fetchData(token, profileId, userUuid) {
  btnRefresh.classList.add('loading');
  btnRefreshText.innerText = 'Запрос...';
  setStatusState('syncing');

  try {
    const { rkf_received_docs: localReceived = {} } = await chrome.storage.local.get('rkf_received_docs');
    const [sortedApps, cloudSync] = await Promise.all([
      fetchAppsData(token, profileId, userUuid, localReceived),
      syncLocalWithCloud(token).catch(() => null),
    ]);

    const receivedMap = cloudSync?.receivedMap || localReceived;
    for (const app of sortedApps) {
      app.isReceived = Boolean(receivedMap[app.barcode]);
    }

    currentApps = sortedApps;
    const nowIso = new Date().toISOString();
    currentMeta = { lastUpdated: nowIso, userUuid: userUuid || '' };

    await chrome.storage.local.set({ cached_apps: sortedApps, cached_time: nowIso });
    renderApps(currentApps, currentMeta, handleToggleCheck, handleCopyBarcode);
    updateBadge(currentApps, receivedMap);
    handleSearch(currentFilter);
    setStatusState('ok');
  } catch (err) {
    if (err.message === 'AUTH_EXPIRED') {
      setStatusState('error');
      showErrorModal('Сессия в РКФ Онлайн истекла', 'Авторизационный токен устарел.', 'Откройте rkf.online в браузере для автоматического обновления.');
    } else if (currentApps && currentApps.length > 0) {
      const timeStr = currentMeta?.lastUpdated
        ? new Date(currentMeta.lastUpdated).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
        : '';
      setStatusState('maintenance', timeStr);
      showToast('РКФ Онлайн временно недоступен • Показана копия');
    } else {
      setStatusState('error');
      showErrorModal('Ошибка связи с RKF.Online', 'Не удалось получить данные с серверов РКФ.', 'Проверьте интернет или повторите через минуту.');
    }
  } finally {
    btnRefresh.classList.remove('loading');
    if (!isCoolingDown) btnRefreshText.innerText = 'Обновить';
  }
}

let ignoreNextCachedAppsSync = false;

async function handleToggleCheck(barcode, isChecked) {
  ignoreNextCachedAppsSync = true;
  try {
    await toggleAppReceived(barcode, isChecked, currentApps);
  } finally {
    setTimeout(() => { ignoreNextCachedAppsSync = false; }, 120);
  }
  showToast(isChecked ? 'Отмечено: документ забран' : 'Отметка снята');
  const { rkf_received_docs = {}, rkfToken = '', tracked_competitions = [] } = await chrome.storage.local.get([
    'rkf_received_docs', 'rkfToken', 'tracked_competitions'
  ]);
  if (rkfToken) {
    pushCloudSyncState(rkfToken, Object.keys(rkf_received_docs), Array.isArray(tracked_competitions) ? tracked_competitions : []).catch(() => {});
  }
  updateBadge(currentApps, rkf_received_docs);
  updateFilterCountersFromApps(currentApps);
  handleSearch(currentFilter);
}

async function handleLogout() {
  await chrome.storage.local.remove(['rkfToken', 'profileId', 'userUuid', 'cached_apps', 'cached_time', 'rkf_last_refresh_timestamp']);
  currentApps = [];
  if (chrome.action?.setBadgeText) chrome.action.setBadgeText({ text: '' });
  showAuthScreen();
}

function setupStorageSync() {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.rkfToken) {
      if (!changes.rkfToken.newValue) { currentApps = []; showAuthScreen(); }
      else checkAuthAndInit();
    }
    if (changes.cached_apps?.newValue) {
      if (ignoreNextCachedAppsSync) {
        ignoreNextCachedAppsSync = false;
        return;
      }
      currentApps = changes.cached_apps.newValue;
      renderApps(currentApps, currentMeta, handleToggleCheck, handleCopyBarcode);
      handleSearch(currentFilter);
    }
  });
}

function updateBadge(apps, receivedMap) {
  if (!chrome.action?.setBadgeText) return;
  const readyCount = (apps || []).filter(a => a.statusGroup === 'ready' && !(receivedMap || {})[a.barcode]).length;
  chrome.action.setBadgeText({ text: readyCount > 0 ? String(readyCount) : '' });
  chrome.action.setBadgeBackgroundColor({ color: '#047857' });
  if (chrome.action.setBadgeTextColor) chrome.action.setBadgeTextColor({ color: '#FFFFFF' });
}

function setStatusState(state, info) {
  statusDot.className = 'status-dot' + (state === 'syncing' ? ' syncing' : state === 'error' ? ' error' : state === 'maintenance' ? ' maintenance' : '');
  const lblTime = document.getElementById('lbl-time');
  if (state === 'maintenance') {
    statusDot.title = 'Сервера РКФ Онлайн временно недоступны (регламент)';
    if (lblTime && info) {
      lblTime.textContent = 'РКФ регламент • ';
      const strong = document.createElement('strong');
      strong.textContent = `копия ${info}`;
      lblTime.appendChild(strong);
    }
  } else if (state === 'ok') {
    statusDot.title = 'Связь с РКФ Онлайн активна';
  }
}

function startCooldown(seconds) {
  isCoolingDown = true;
  let left = Math.max(1, Math.round(seconds));
  if (cooldownTimer) clearInterval(cooldownTimer);
  if (currentMainTab === 'apps') {
    btnRefresh.disabled = true;
    btnRefreshText.innerText = left + ' сек...';
  }

  cooldownTimer = setInterval(() => {
    left--;
    if (left <= 0) {
      clearInterval(cooldownTimer);
      cooldownTimer = null;
      isCoolingDown = false;
      if (currentMainTab === 'apps') {
        btnRefresh.disabled = false;
        btnRefreshText.innerText = 'Обновить';
      }
    } else if (currentMainTab === 'apps') {
      btnRefreshText.innerText = left + ' сек...';
    }
  }, 1000);
}

async function triggerRefresh() {
  if (currentMainTab === 'competitions') {
    btnRefresh.classList.add('loading');
    btnRefresh.disabled = true;
    btnRefreshText.innerText = 'Запрос...';
    try { await refreshCompetitions(); }
    catch (_) { showToast('Ошибка обновления соревнований'); }
    finally {
      btnRefresh.classList.remove('loading');
      btnRefresh.disabled = currentMainTab === 'apps' ? isCoolingDown : false;
      if (currentMainTab === 'competitions' || !isCoolingDown) btnRefreshText.innerText = 'Обновить';
    }
    return;
  }
  if (isCoolingDown) return;
  const store = await chrome.storage.local.get(['rkfToken', 'profileId', 'userUuid']);
  if (!store.rkfToken) return;
  await chrome.storage.local.set({ rkf_last_refresh_timestamp: Date.now() });
  startCooldown(COOLDOWN_SECONDS);
  await fetchData(store.rkfToken, store.profileId, store.userUuid);
  showToast('Заявки успешно синхронизированы!');
}

function showToast(text, duration = 2000) {
  if (toastTimer) clearTimeout(toastTimer);
  toast.innerText = text;
  toast.classList.add('show');
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
    toastTimer = null;
  }, duration);
}

function showErrorModal(title, desc, hint) {
  document.getElementById('err-title').innerText = title;
  document.getElementById('err-desc').innerText = desc;
  document.getElementById('err-hint').innerText = hint;
  errorModal.style.display = 'flex';
}
