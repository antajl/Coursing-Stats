// Settings Modal and Preferences Controller (ES Module)
import { playHarmonicChime } from './audio.js';
import { normalizeRkfToken } from './formatters.js';

export function setupSettings(showToast, onLogout, onOpenTab) {
  const btnSettings = document.getElementById('btn-settings');
  const btnSettingsFromAuth = document.getElementById('btn-open-settings-from-auth');
  const btnCloseSettings = document.getElementById('btn-close-settings');
  const btnSaveSettings = document.getElementById('btn-save-settings');
  const btnTestSound = document.getElementById('btn-test-sound');
  const btnTestNotify = document.getElementById('btn-test-notify');
  const btnModeTab = document.getElementById('btn-mode-tab');
  const btnLogout = document.getElementById('btn-logout');

  if (btnSettings) btnSettings.addEventListener('click', openSettingsModal);
  if (btnSettingsFromAuth) btnSettingsFromAuth.addEventListener('click', openSettingsModal);

  if (btnCloseSettings) {
    btnCloseSettings.addEventListener('click', closeSettingsModal);
  }

  const settingsModal = document.getElementById('settings-modal');
  if (settingsModal) {
    settingsModal.addEventListener('click', (e) => {
      if (e.target === settingsModal) closeSettingsModal();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && settingsModal && settingsModal.style.display !== 'none') {
      closeSettingsModal();
    }
  });

  if (btnSaveSettings) {
    btnSaveSettings.addEventListener('click', async () => {
      await saveSettingsAndClose();
      showToast('Настройки сохранены');
    });
  }

  if (btnTestSound) {
    btnTestSound.addEventListener('click', () => {
      playHarmonicChime();
    });
  }

  if (btnTestNotify) {
    btnTestNotify.addEventListener('click', () => {
      const soundEnabled = document.getElementById('setting-sound').checked;
      chrome.notifications.create(`rkf_test_${Date.now()}`, {
        type: 'basic',
        iconUrl: 'icons/icon128.png',
        title: 'РКФ: Изготовлено',
        message: 'Бель Этуаль Кайла • Чемпион РКФ по рабочим качествам\n(Тестовое уведомление CoursingStats)',
        priority: 2,
        silent: !soundEnabled
      });
      if (soundEnabled) {
        playHarmonicChime();
      }
      showToast('Тестовое уведомление отправлено в Windows');
    });
  }

  if (btnModeTab) {
    btnModeTab.addEventListener('click', () => {
      closeSettingsModal();
      onOpenTab();
    });
  }

  if (btnLogout) {
    btnLogout.addEventListener('click', async () => {
      closeSettingsModal();
      await onLogout();
      showToast('Вы вышли из аккаунта');
    });
  }

  const copySettingsBtn = document.getElementById('btn-copy-token-settings');
  if (copySettingsBtn) {
    copySettingsBtn.addEventListener('click', async () => {
      const store = await chrome.storage.local.get(['rkfToken']);
      if (!store.rkfToken) {
        showToast('Токен отсутствует. Войдите в РКФ Онлайн.');
        return;
      }
      try {
        await navigator.clipboard.writeText(store.rkfToken);
        showToast('Токен скопирован в буфер обмена!');
      } catch {
        showToast('Не удалось скопировать токен');
      }
    });
  }

  // Toggle "Для специалистов" section
  const toggleAdv = document.getElementById('toggle-advanced-settings');
  const advBody = document.getElementById('advanced-settings-body');
  if (toggleAdv && advBody) {
    toggleAdv.addEventListener('click', () => {
      const isVisible = advBody.style.display !== 'none';
      advBody.style.display = isVisible ? 'none' : 'block';
      toggleAdv.classList.toggle('expanded', !isVisible);
    });
  }

  // Manual token save in specialist section
  const btnSaveManual = document.getElementById('btn-save-manual-token');
  const manualInput = document.getElementById('manual-token-input');
  if (btnSaveManual && manualInput) {
    btnSaveManual.addEventListener('click', () => {
      const token = normalizeRkfToken(manualInput.value);
      if (token.length < 10) {
        showToast('Введите корректный Bearer токен');
        return;
      }
      chrome.storage.local.set({ rkfToken: token }, () => {
        manualInput.value = '';
        showToast('Токен сохранен!');
        closeSettingsModal();
      });
    });
  }
}

export async function openSettingsModal() {
  const store = await chrome.storage.local.get(['pref_interval', 'pref_notify', 'pref_sound', 'rkfToken']);
  const interval = store.pref_interval !== undefined ? store.pref_interval : 60;
  const notify = store.pref_notify !== undefined ? store.pref_notify : true;
  const sound = store.pref_sound !== undefined ? store.pref_sound : true;

  document.getElementById('setting-interval').value = String(interval);
  document.getElementById('setting-notify').checked = !!notify;
  document.getElementById('setting-sound').checked = !!sound;

  // Toggle account section (only visible when logged in)
  const accountSec = document.querySelector('.setting-account');
  if (accountSec) {
    accountSec.style.display = store.rkfToken ? 'flex' : 'none';
  }

  // Auto-expand "Для специалистов" if user is logged out so they can immediately paste token
  const advBody = document.getElementById('advanced-settings-body');
  const toggleAdv = document.getElementById('toggle-advanced-settings');
  if (advBody && toggleAdv && !store.rkfToken) {
    advBody.style.display = 'block';
    toggleAdv.classList.add('expanded');
  }

  document.getElementById('settings-modal').style.display = 'flex';
}

export function closeSettingsModal() {
  document.getElementById('settings-modal').style.display = 'none';
}

export async function saveSettingsAndClose() {
  const parsed = parseInt(document.getElementById('setting-interval').value, 10);
  const intervalVal = isNaN(parsed) ? 60 : parsed;
  const notifyVal = document.getElementById('setting-notify').checked;
  const soundVal = document.getElementById('setting-sound').checked;

  await chrome.storage.local.set({
    pref_interval: intervalVal,
    pref_notify: notifyVal,
    pref_sound: soundVal
  });

  closeSettingsModal();
}
