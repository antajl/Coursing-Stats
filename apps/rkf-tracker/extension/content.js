// CoursingStats RKF Tracker — Content Script
// Automatically detects active session on rkf.online and saves it to extension storage

let lastSyncedSig = '';

function extractAuth() {
  try {
    const apikey = localStorage.getItem('apikey');
    let profileId = localStorage.getItem('profile_id') || '';
    const userInfoRaw = localStorage.getItem('user_info');
    let userUuid = '';
    if (userInfoRaw) {
      try {
        const u = JSON.parse(userInfoRaw);
        userUuid = u.uuid || u.alias || (u.id ? String(u.id) : '');
        if (!profileId && (u.profile_id || u.profileId)) {
          profileId = String(u.profile_id || u.profileId);
        }
      } catch (_) {}
    }

    if (apikey) {
      const cleanToken = apikey.replace(/^["']|["']$/g, '').replace(/^Bearer\s+/i, '').trim();
      if (cleanToken) {
        const sig = `${cleanToken}|${profileId}|${userUuid}`;
        if (sig !== lastSyncedSig) {
          lastSyncedSig = sig;
          chrome.storage.local.set({
            rkfToken: cleanToken,
            profileId,
            userUuid,
            lastAuthSync: Date.now()
          });
        }
        return { apikey: cleanToken, profileId, userUuid };
      }
    }
  } catch (_) {}
  return null;
}

extractAuth();
window.addEventListener('storage', () => extractAuth());
setInterval(extractAuth, 5000);

chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  if (request.type === 'GET_RKF_AUTH') {
    const data = extractAuth();
    sendResponse(data || { error: 'Not authenticated on rkf.online' });
  }
  return true;
});

function renderReadyBanner() {
  try {
    if (sessionStorage.getItem('cs_banner_dismissed') === '1') return;
    chrome.storage.local.get(['cached_apps', 'rkfToken', 'rkf_received_docs'], (store) => {
      const existing = document.getElementById('cs-rkf-ready-pill');
      const received = (store.rkf_received_docs && typeof store.rkf_received_docs === 'object') ? store.rkf_received_docs : {};
      const readyCount = store.rkfToken && Array.isArray(store.cached_apps)
        ? store.cached_apps.filter((a) => a.statusGroup === 'ready' && !a.isReceived && !received[a.barcode]).length
        : 0;

      if (!store.rkfToken || readyCount === 0) {
        if (existing) existing.remove();
        return;
      }

      const labelText = `CoursingStats: готовы к выдаче (${readyCount})`;
      if (existing) {
        const txt = existing.querySelector('[data-cs-pill-text]');
        if (txt) txt.textContent = labelText;
        return;
      }

      const pill = document.createElement('div');
      pill.id = 'cs-rkf-ready-pill';
      pill.title = 'Открыть трекер CoursingStats';
      pill.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:2147483640;display:flex;align-items:center;gap:10px;padding:9px 14px;border-radius:9999px;background:#faf8f5;border:1px solid #c89d66;box-shadow:0 6px 20px rgba(36,23,8,0.14);font-family:system-ui,-apple-system,sans-serif;font-size:12px;color:#241708;cursor:pointer;';

      const dot = document.createElement('span');
      dot.style.cssText = 'width:8px;height:8px;border-radius:50%;background:#15803d;flex-shrink:0;';

      const text = document.createElement('span');
      text.setAttribute('data-cs-pill-text', '1');
      text.style.fontWeight = '600';
      text.textContent = labelText;

      const close = document.createElement('button');
      close.type = 'button';
      close.textContent = '×';
      close.title = 'Скрыть';
      close.style.cssText = 'border:none;background:transparent;color:#78716c;font-size:15px;line-height:1;cursor:pointer;padding:0 2px;';
      close.onclick = (e) => {
        e.stopPropagation();
        sessionStorage.setItem('cs_banner_dismissed', '1');
        pill.remove();
      };

      pill.addEventListener('click', (e) => {
        if (e.target === close) return;
        try {
          chrome.runtime.sendMessage({ type: 'OPEN_TRACKER_TAB' });
        } catch (_) {}
      });

      pill.append(dot, text, close);
      document.body.appendChild(pill);
    });
  } catch (_) {}
}

try {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && (changes.cached_apps || changes.rkf_received_docs || changes.rkfToken)) {
      renderReadyBanner();
    }
  });
} catch (_) {}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', renderReadyBanner);
} else {
  renderReadyBanner();
}
