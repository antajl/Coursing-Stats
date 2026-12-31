// UI Rendering Engine for Applications and Timeline Accordions
import { formatDogName, formatDocTitle } from './formatters.js';

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderKpiSummary(apps) {
  const activeCount = apps.filter(a => a.statusGroup === 'active').length;
  const toPickupCount = apps.filter(a => a.statusGroup === 'ready' && !a.isReceived).length;
  const collectedCount = apps.filter(a => a.statusGroup === 'ready' && a.isReceived).length;

  // Header / Toolbar counters
  const cntAll = document.getElementById('cnt-all');
  const cntActive = document.getElementById('cnt-active');
  const cntPickup = document.getElementById('cnt-pickup');
  const cntCollected = document.getElementById('cnt-collected');

  if (cntAll) cntAll.innerText = `(${apps.length})`;
  if (cntActive) cntActive.innerText = `(${activeCount})`;
  if (cntPickup) cntPickup.innerText = `(${toPickupCount})`;
  if (cntCollected) cntCollected.innerText = `(${collectedCount})`;

  // KPI widgets
  const kpiTotal = document.getElementById('kpi-total');
  const kpiActive = document.getElementById('kpi-active');
  const kpiPickup = document.getElementById('kpi-pickup');
  const kpiCollected = document.getElementById('kpi-collected');

  if (kpiTotal) kpiTotal.innerText = apps.length;
  if (kpiActive) kpiActive.innerText = activeCount;
  if (kpiPickup) kpiPickup.innerText = toPickupCount;
  if (kpiCollected) kpiCollected.innerText = collectedCount;
}

export function renderCardHtml(app) {
  const isCollected = app.isReceived;
  const collectedClass = isCollected ? 'is-collected' : '';
  const checkedClass = isCollected ? 'checked' : '';

  const badgeClass = app.statusGroup === 'ready' ? 'badge-ready' : (app.statusGroup === 'rejected' ? 'badge-rejected' : 'badge-active');
  const badgeText = app.statusGroup === 'ready' ? 'Изготовлено' : (app.statusGroup === 'rejected' ? 'Отклонено' : app.currentStatus);

  const formattedDog = escapeHtml(formatDogName(app.dogName));
  const formattedDoc = escapeHtml(formatDocTitle(app.documentName));
  const safeBarcode = escapeHtml(app.barcode || '');
  const hrefBarcode = encodeURIComponent(String(app.barcode || ''));
  const safePedigree = escapeHtml(app.pedigreeNumber || '—');
  const userUuid = typeof localStorage !== 'undefined' ? (localStorage.getItem('cs_rkf_user_uuid') || '') : '';
  const rkfLink = userUuid
    ? `https://rkf.online/user/${encodeURIComponent(userUuid)}/documents/application/registry?barcode=${hrefBarcode}`
    : 'https://rkf.online';
  const safeBadgeText = escapeHtml(badgeText || '');
  const updatedDate = escapeHtml(
    app.lastUpdated ? new Date(app.lastUpdated).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }) : '—'
  );

  return `
    <article class="app-row ${collectedClass}" data-barcode="${safeBarcode}">
      <div class="row-main">
        <div class="col-date-check">
          <div class="check-btn ${checkedClass}" title="${isCollected ? 'Отметить как не полученный' : 'Отметить как полученный на руки'}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
          </div>
          <span class="row-date-badge">${updatedDate}</span>
        </div>

        <div class="col-dog">
          <div class="dog-name" title="${formattedDog}">${formattedDog}</div>
          <div class="dog-pedigree">№ РКФ ${safePedigree}</div>
        </div>

        <div class="col-doc">
          <div class="doc-title" title="${formattedDoc}">${formattedDoc}</div>
          <div class="doc-meta">
            <a href="${escapeHtml(rkfLink)}" target="_blank" rel="noopener noreferrer" class="barcode-link" title="Открыть в РКФ Онлайн">
              № ${safeBarcode}
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                <polyline points="15 3 21 3 21 9"/>
                <line x1="10" y1="14" x2="21" y2="3"/>
              </svg>
            </a>
          </div>
        </div>

        <div class="col-status">
          <span class="badge ${badgeClass}">${safeBadgeText}</span>
        </div>

        <div class="col-action">
          <button type="button" class="btn-details" title="История статусов">
            <span>История</span>
            <svg class="chevron-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <polyline points="6 9 12 15 18 9"></polyline>
            </svg>
          </button>
        </div>
      </div>

      <div class="timeline" style="display: none;">
        ${(app.history || []).map(h => `
          <div class="t-item">
            <span class="t-date">${escapeHtml(h.date ? new Date(h.date).toLocaleDateString('ru-RU') : '—')}</span>
            <span class="t-bullet"></span>
            <span class="t-status">${escapeHtml(h.status || '')}</span>
          </div>
        `).join('')}
      </div>
    </article>
  `;
}

export function attachCardEvents(onToggleReceived) {
  document.querySelectorAll('.app-row').forEach(row => {
    const barcode = row.getAttribute('data-barcode');

    // Toggle Timeline Accordion on Card click (except check button & links)
    row.addEventListener('click', (e) => {
      if (e.target.closest('.check-btn') || e.target.closest('a')) return;
      const timeline = row.querySelector('.timeline');
      const isOpen = timeline.style.display !== 'none';
      timeline.style.display = isOpen ? 'none' : 'flex';
      row.classList.toggle('is-open', !isOpen);
    });

    // Toggle Received Checkbox
    const checkBtn = row.querySelector('.check-btn');
    if (checkBtn) {
      checkBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (onToggleReceived) onToggleReceived(barcode);
      });
    }
  });
}
