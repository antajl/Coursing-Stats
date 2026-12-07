// CoursingStats RKF Tracker — Content Script
// Automatically detects active session on rkf.online and saves it to extension storage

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
      } catch (e) {}
    }

    if (apikey) {
      const cleanToken = apikey.replace(/^["']|["']$/g, '').replace(/^Bearer\s+/i, '').trim();
      if (cleanToken) {
        chrome.storage.local.set({
          rkfToken: cleanToken,
          profileId: profileId,
          userUuid: userUuid,
          lastAuthSync: Date.now()
        });
        return { apikey: cleanToken, profileId, userUuid };
      }
    }
  } catch (err) {}
  return null;
}

// Extract on page load
extractAuth();

// Periodically check in case user just logged in
setInterval(extractAuth, 3000);

// Respond to popup requests
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'GET_RKF_AUTH') {
    const data = extractAuth();
    sendResponse(data || { error: 'Not authenticated on rkf.online' });
  }
  return true;
});

function renderReadyBanner() {
  try {
    if (sessionStorage.getItem('cs_banner_dismissed') === '1') return;
    chrome.storage.local.get(['cached_apps', 'rkfToken'], (store) => {
      if (!store.rkfToken || !Array.isArray(store.cached_apps)) return;
      const readyCount = store.cached_apps.filter((a) => a.statusGroup === 'ready' && !a.isReceived).length;
      if (readyCount === 0 || document.getElementById('cs-rkf-ready-pill')) return;

      const pill = document.createElement('div');
      pill.id = 'cs-rkf-ready-pill';
      pill.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:2147483640;display:flex;align-items:center;gap:10px;padding:9px 14px;border-radius:9999px;background:#faf8f5;border:1px solid #c89d66;box-shadow:0 6px 20px rgba(36,23,8,0.14);font-family:system-ui,-apple-system,sans-serif;font-size:12px;color:#241708;';

      const dot = document.createElement('span');
      dot.style.cssText = 'width:8px;height:8px;border-radius:50%;background:#15803d;flex-shrink:0;';

      const text = document.createElement('span');
      text.style.fontWeight = '600';
      text.textContent = `CoursingStats: готовы к выдаче (${readyCount})`;

      const close = document.createElement('button');
      close.type = 'button';
      close.textContent = '×';
      close.title = 'Скрыть';
      close.style.cssText = 'border:none;background:transparent;color:#78716c;font-size:15px;line-height:1;cursor:pointer;padding:0 2px;';
      close.onclick = () => {
        sessionStorage.setItem('cs_banner_dismissed', '1');
        pill.remove();
      };

      pill.append(dot, text, close);
      document.body.appendChild(pill);
    });
  } catch (_) {}
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', renderReadyBanner);
} else {
  renderReadyBanner();
}
