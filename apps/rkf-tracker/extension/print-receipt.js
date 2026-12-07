// Clean Paper Receipt Printer for RKF Applications (CSP-safe iframe srcdoc)
import { formatDogName, formatDocTitle, formatStatusName } from './formatters.js';

function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function printApplicationReceipt(app) {
  if (!app) return;

  const dog = esc(formatDogName(app.dogName) || 'Собака не указана');
  const doc = esc(formatDocTitle(app.documentName) || 'Документ РКФ');
  const status = esc(formatStatusName(app.currentStatus));
  const barcode = esc(app.barcode);
  const pedigree = esc(app.pedigreeNumber);
  const updated = new Date(app.lastUpdated).toLocaleDateString('ru-RU', {
    day: '2-digit', month: '2-digit', year: 'numeric'
  });

  const histRows = (app.history || []).map((h) => {
    const d = new Date(h.date).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
    return `<tr><td>${d}</td><td>${esc(formatStatusName(h.status))}</td></tr>`;
  }).join('');

  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="UTF-8">
<title>Памятка РКФ № ${barcode}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #1c1917; margin: 28px; }
  .slip { border: 1.5px solid #292524; border-radius: 10px; padding: 20px 24px; max-width: 540px; }
  .head { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1px solid #d6d3d1; padding-bottom: 10px; margin-bottom: 14px; }
  .brand { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #78716c; font-weight: 700; }
  .num { font-family: monospace; font-size: 15px; font-weight: 700; }
  h1 { font-size: 18px; margin: 0 0 6px; }
  .doc { font-size: 14px; font-weight: 600; color: #44403c; margin-bottom: 14px; }
  .grid { display: grid; grid-template-columns: 150px 1fr; row-gap: 6px; font-size: 13px; margin-bottom: 16px; }
  .lbl { color: #78716c; }
  .val { font-weight: 600; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 8px; }
  th, td { text-align: left; padding: 5px 6px; border-bottom: 1px solid #e7e5e4; }
  th { color: #78716c; font-weight: 600; }
  .foot { margin-top: 16px; font-size: 11px; color: #78716c; text-align: right; }
</style>
</head>
<body>
  <div class="slip">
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
  </div>
</body>
</html>`;

  const oldFrame = document.getElementById('cs-print-frame');
  if (oldFrame) oldFrame.remove();

  const iframe = document.createElement('iframe');
  iframe.id = 'cs-print-frame';
  iframe.style.position = 'fixed';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.srcdoc = html;
  iframe.onload = () => {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } catch (_) {}
  };
  document.body.appendChild(iframe);
}
