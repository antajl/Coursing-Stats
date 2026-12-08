// Dedicated MV3 Print Receipt Renderer (ES Module)
import { formatDogName, formatDocTitle, formatStatusName } from './formatters.js';

function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

document.addEventListener('DOMContentLoaded', async () => {
  const root = document.getElementById('receipt-root');
  const btnPrint = document.getElementById('btn-print');
  const btnClose = document.getElementById('btn-close');

  if (btnPrint) btnPrint.addEventListener('click', () => window.print());
  if (btnClose) btnClose.addEventListener('click', () => window.close());

  const { cs_print_receipt_app: app } = await chrome.storage.local.get('cs_print_receipt_app');
  if (!app) {
    if (root) root.textContent = 'Данные заявки не найдены. Откройте памятку заново из расширения.';
    return;
  }

  const dog = esc(formatDogName(app.dogName) || 'Собака не указана');
  const doc = esc(formatDocTitle(app.documentName) || 'Документ РКФ');
  const status = esc(formatStatusName(app.currentStatus));
  const barcode = esc(app.barcode);
  const pedigree = esc(app.pedigreeNumber);
  const updated = new Date(app.lastUpdated).toLocaleDateString('ru-RU', {
    day: '2-digit', month: '2-digit', year: 'numeric'
  });

  document.title = `Памятка РКФ № ${app.barcode || ''}`;

  const histRows = (app.history || []).map((h) => {
    const d = new Date(h.date).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
    return `<tr><td>${d}</td><td>${esc(formatStatusName(h.status))}</td></tr>`;
  }).join('');

  if (root) {
    root.innerHTML = `
      <div class="head">
        <span class="brand">CoursingStats • Памятка для получения в РКФ</span>
        <span class="num">№ ${barcode}</span>
      </div>
      <h1>${dog}</h1>
      <div class="doc">${doc}</div>
      <div class="grid">
        <span class="lbl">Статус:</span><span class="val">${status}</span>
        <span class="lbl">Дата обновления:</span><span class="val">${updated}</span>
        ${pedigree ? `<span class="lbl">№ родословной РКФ:</span><span class="val">${pedigree}</span>` : ''}
      </div>
      ${histRows ? `<table><thead><tr><th>Дата</th><th>Этап обработки</th></tr></thead><tbody>${histRows}</tbody></table>` : ''}
      <div class="foot">Сформировано ${new Date().toLocaleDateString('ru-RU')}</div>
    `;
  }

  setTimeout(() => window.print(), 250);
});
