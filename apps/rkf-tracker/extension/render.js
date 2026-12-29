// DOM Renderer for Applications and Cards (ES Module)
import { formatDogName, formatDocTitle, formatStatusName } from './formatters.js';
import { printApplicationReceipt, isPrintSelectionMode, togglePrintRowSelection } from './print-receipt.js';

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderApps(apps, meta, onToggleCheck, onCopyBarcode) {
  const lblTime = document.getElementById('lbl-time');
  const timeStr = new Date(meta.lastUpdated).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  lblTime.innerHTML = `Обновлено: <strong>${timeStr}</strong>`;

  const activeCount = apps.filter(a => a.statusGroup === 'active').length;
  const toPickupCount = apps.filter(a => a.statusGroup === 'ready' && !a.isReceived).length;
  const collectedCount = apps.filter(a => a.statusGroup === 'ready' && a.isReceived).length;
  const rejectedCount = apps.filter(a => a.statusGroup === 'rejected').length;

  document.getElementById('cnt-all').innerText = `(${apps.length})`;
  document.getElementById('cnt-active').innerText = `(${activeCount})`;
  document.getElementById('cnt-pickup').innerText = `(${toPickupCount})`;
  document.getElementById('cnt-collected').innerText = `(${collectedCount})`;

  const rejTab = document.querySelector('.filter-pill[data-filter="rejected"]');
  if (rejTab) {
    rejTab.style.display = rejectedCount > 0 ? 'inline-flex' : 'none';
    document.getElementById('cnt-rejected').innerText = `(${rejectedCount})`;
  }

  const appsList = document.getElementById('apps-list');
  appsList.innerHTML = apps.map(app => renderRowHtml(app, meta.userUuid)).join('');
  attachRowEvents(apps, onToggleCheck, onCopyBarcode);
}

export function renderRowHtml(app, userUuid) {
  let badgeClass = 'badge-active';
  if (app.statusGroup === 'ready') badgeClass = 'badge-ready';
  if (app.statusGroup === 'rejected') badgeClass = 'badge-rejected';

  let filterGroup = app.statusGroup;
  if (app.statusGroup === 'ready') {
    filterGroup = app.isReceived ? 'collected' : 'to_pickup';
  }

  const updatedDate = new Date(app.lastUpdated).toLocaleDateString('ru-RU', {
    day: '2-digit', month: '2-digit', year: 'numeric'
  });

  const safeBarcode = escapeHtml(app.barcode);
  const safeStatus = escapeHtml(app.currentStatus);
  const displayStatus = escapeHtml(formatStatusName(app.currentStatus));
  const safePedigree = escapeHtml(app.pedigreeNumber);
  const rkfLink = userUuid
    ? `https://rkf.online/user/${encodeURIComponent(userUuid)}/documents/application/registry?barcode=${encodeURIComponent(app.barcode)}`
    : `https://rkf.online`;
  const dogDisplay = escapeHtml(formatDogName(app.dogName) || 'Собака не указана');
  const docTitle = escapeHtml(formatDocTitle(app.documentName) || 'Документ РКФ');

  return `
    <div class="app-row status-${escapeHtml(app.statusGroup)} ${app.isReceived ? 'is-collected' : ''}" id="row-${safeBarcode}" data-barcode="${safeBarcode}" data-status-group="${escapeHtml(app.statusGroup)}" data-filter-group="${filterGroup}" data-is-ready="${app.statusGroup === 'ready'}">
      <div class="row-main">
        <div class="col-check">
          <div class="check-btn ${app.isReceived ? 'checked' : ''}" id="chk-${safeBarcode}" data-barcode="${safeBarcode}" title="Отметить: забрали из РКФ">
            <svg viewBox="0 0 24 24" fill="none" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          </div>
        </div>

        <div class="col-dog">
          <div class="dog-name" title="${dogDisplay}">${dogDisplay}</div>
          ${safePedigree ? `<div class="dog-pedigree">№ РКФ ${safePedigree}</div>` : ''}
        </div>

        <div class="col-doc">
          <div class="doc-title" title="${docTitle}">${docTitle}</div>
          <div class="doc-meta">
            <a href="${rkfLink}" target="_blank" class="barcode-link" title="Открыть в РКФ Онлайн">
              <span>№ ${safeBarcode}</span>
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
            </a>
            <button type="button" class="btn-copy-barcode" data-barcode="${safeBarcode}" title="Скопировать трек-номер" aria-label="Скопировать трек-номер">
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            </button>
            <span>• ${updatedDate}</span>
          </div>
        </div>

        <div class="col-status">
          <span class="badge ${badgeClass}" title="${safeStatus}">${displayStatus}</span>
        </div>

        <div class="col-chevron">
          <svg class="chevron-icon" viewBox="0 0 24 24" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </div>
      </div>

      <div class="timeline-wrap" id="hist-${safeBarcode}">
        <div class="timeline-inner">
          <div class="timeline">
            <div class="timeline-head">
              <span class="timeline-title">История статусов${app.history.length > 0 ? ` (${Math.max(0, Math.floor((Date.now() - new Date(app.history[0].date).getTime()) / 86400000))} дн. в работе)` : ''}</span>
              <button type="button" class="btn-print-receipt" data-barcode="${safeBarcode}" title="Распечатать памятку для получения в РКФ">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
                <span>Печать памятки</span>
              </button>
            </div>
            ${app.history.map(h => {
              const d = new Date(h.date).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
              return `
                <div class="t-item">
                  <span class="t-date">${d}</span>
                  <div class="t-bullet"></div>
                  <span class="t-status">${escapeHtml(h.status)}</span>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    </div>
  `;
}

export function attachRowEvents(apps, onToggleCheck, onCopyBarcode) {
  document.querySelectorAll('.app-row').forEach(row => {
    row.addEventListener('click', (e) => {
      if (e.target.closest('.check-btn') || e.target.closest('.barcode-link') || e.target.closest('.btn-copy-barcode') || e.target.closest('.btn-print-receipt')) return;
      if (isPrintSelectionMode()) {
        togglePrintRowSelection(row.getAttribute('data-barcode'));
        return;
      }
      row.classList.toggle('is-open');
    });
  });

  document.querySelectorAll('.btn-copy-barcode').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const barcode = btn.getAttribute('data-barcode');
      if (!barcode) return;
      try {
        await navigator.clipboard.writeText(barcode);
        if (onCopyBarcode) onCopyBarcode(barcode);
      } catch (_) {}
    });
  });

  document.querySelectorAll('.check-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const barcode = btn.getAttribute('data-barcode');
      if (isPrintSelectionMode()) {
        togglePrintRowSelection(barcode);
        return;
      }
      const isChecked = !btn.classList.contains('checked');
      onToggleCheck(barcode, isChecked);
    });
  });

  document.querySelectorAll('.barcode-link').forEach(link => {
    link.addEventListener('click', (e) => e.stopPropagation());
  });

  document.querySelectorAll('.btn-print-receipt').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const barcode = btn.getAttribute('data-barcode');
      const app = apps.find((a) => a.barcode === barcode);
      if (app) printApplicationReceipt(app);
    });
  });
}

export function handleSearch(currentFilter) {
  const searchInput = document.getElementById('search-input');
  const q = (searchInput.value || '').toLowerCase().trim();
  const rows = document.querySelectorAll('.app-row');
  let visibleCount = 0;
  rows.forEach(row => {
    const text = row.textContent.toLowerCase();
    const fGroup = row.getAttribute('data-filter-group');
    const matchFilter = (currentFilter === 'all') || (fGroup === currentFilter);
    const matchQuery = !q || text.includes(q);
    const visible = matchFilter && matchQuery;
    row.style.display = visible ? 'block' : 'none';
    if (visible) visibleCount++;
  });

  const appsList = document.getElementById('apps-list');
  if (appsList) {
    let emptyEl = appsList.querySelector('.apps-empty-state');
    if (visibleCount === 0) {
      if (!emptyEl) {
        emptyEl = document.createElement('div');
        emptyEl.className = 'apps-empty-state';
        emptyEl.innerHTML = '<div class="apps-empty-title">Заявки не найдены</div><div class="apps-empty-desc">Измените фильтр или поисковый запрос</div>';
        appsList.appendChild(emptyEl);
      }
      emptyEl.style.display = 'block';
    } else if (emptyEl) {
      emptyEl.style.display = 'none';
    }
  }
}

export async function toggleAppReceived(barcode, isChecked, currentApps) {
  const row = document.getElementById('row-' + barcode);
  const chk = document.getElementById('chk-' + barcode);
  if (chk) chk.classList.toggle('checked', isChecked);
  if (row) {
    row.classList.toggle('is-collected', isChecked);
    const isReady = row.getAttribute('data-is-ready') === 'true';
    const statusGroup = row.getAttribute('data-status-group') || 'active';
    row.setAttribute('data-filter-group', isChecked ? 'collected' : (isReady ? 'to_pickup' : statusGroup));
  }

  const app = currentApps.find((a) => a.barcode === barcode);
  if (app) app.isReceived = isChecked;

  const { rkf_received_docs = {} } = await chrome.storage.local.get('rkf_received_docs');
  if (isChecked) rkf_received_docs[barcode] = new Date().toISOString();
  else delete rkf_received_docs[barcode];

  await chrome.storage.local.set({ rkf_received_docs, cached_apps: currentApps, cs_sync_updated_at: Date.now() });
}
