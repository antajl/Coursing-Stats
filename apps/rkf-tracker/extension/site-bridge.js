// CoursingStats RKF Tracker — Website Bridge Script
// Runs on coursing-stats.ru and localhost to communicate with the Tracker web app

(function() {
  'use strict';

  const targetOrigin = window.location.origin;
  const extVersion = (typeof chrome !== 'undefined' && chrome.runtime?.getManifest)
    ? (chrome.runtime.getManifest().version || '1.2.4')
    : '1.2.4';
  const isTrackerPath = () => window.location.pathname.startsWith('/tracker');

  // Inform the web page that extension is present
  try {
    window.__CS_TRACKER_EXTENSION_INSTALLED__ = true;
    window.postMessage({ type: 'CS_EXTENSION_READY', version: extVersion }, targetOrigin);
  } catch (_) {}

  // Proactively send active token to web app only on /tracker routes
  function checkAndBroadcastToken() {
    if (!isTrackerPath()) return;
    try {
      chrome.storage.local.get(['rkfToken', 'profileId', 'userUuid', 'cached_apps'], (data) => {
        if (chrome.runtime.lastError) return;
        if (data && data.rkfToken) {
          window.postMessage({
            type: 'CS_EXTENSION_TOKEN_AVAILABLE',
            token: data.rkfToken,
            profileId: data.profileId || null,
            userUuid: data.userUuid || null,
            applications: data.cached_apps || [],
            installed: true
          }, targetOrigin);
        }
      });
    } catch (_) {}
  }

  checkAndBroadcastToken();

  try {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === 'local' && changes.rkfToken) {
        checkAndBroadcastToken();
      }
    });
  } catch (_) {}

  // Listen to messages strictly from current window and origin
  window.addEventListener('message', (event) => {
    if (event.source !== window || event.origin !== targetOrigin || !event.data) return;

    if (event.data.type === 'CS_GET_EXTENSION_TOKEN' || event.data.type === 'CS_TRACKER_PING') {
      if (!isTrackerPath()) {
        window.postMessage({ type: 'CS_EXTENSION_TOKEN_RESPONSE', token: null, installed: true }, targetOrigin);
        return;
      }
      try {
        chrome.storage.local.get(['rkfToken', 'profileId', 'userUuid', 'cached_apps'], (data) => {
          if (chrome.runtime.lastError) {
            window.postMessage({ type: 'CS_EXTENSION_TOKEN_RESPONSE', token: null, error: chrome.runtime.lastError.message }, targetOrigin);
            return;
          }
          window.postMessage({
            type: 'CS_EXTENSION_TOKEN_RESPONSE',
            token: (data && data.rkfToken) ? data.rkfToken : null,
            profileId: (data && data.profileId) ? data.profileId : null,
            userUuid: (data && data.userUuid) ? data.userUuid : null,
            applications: (data && data.cached_apps) ? data.cached_apps : [],
            installed: true
          }, targetOrigin);
        });
      } catch (err) {
        window.postMessage({ type: 'CS_EXTENSION_TOKEN_RESPONSE', token: null, error: String(err) }, targetOrigin);
      }
    }
  });
})();
