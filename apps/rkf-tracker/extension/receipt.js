// Dedicated MV3 Print Registry Renderer matching Official RKF Table (ES Module)
import { formatDogName, formatDocTitle, normalizeRkfToken } from './formatters.js';

function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatShortDate(raw) {
  if (!raw) return '';
  const dmy = String(raw).trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (dmy) {
    return `${dmy[1].padStart(2, '0')}.${dmy[2].padStart(2, '0')}.${dmy[3].slice(-2)}`;
  }
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return '';
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yy = String(dt.getFullYear()).slice(-2);
  return `${dd}.${mm}.${yy}`;
}

function formatTodayFull() {
  const dt = new Date();
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = dt.getFullYear();
  return { dotted: `${dd}.${mm}.${yyyy}`, slug: `${dd}_${mm}_${yyyy}` };
}

document.addEventListener('DOMContentLoaded', async () => {
  const root = document.getElementById('receipt-root');
  const btnPrint = document.getElementById('btn-print');
  const btnClose = document.getElementById('btn-close');

  if (btnPrint) btnPrint.addEventListener('click', () => window.print());
  if (btnClose) btnClose.addEventListener('click', () => window.close());

  const store = await chrome.storage.local.get(['cs_print_receipt_payload', 'cs_print_receipt_app', 'rkfToken', 'rkf_registry_info']);
  let apps = store.cs_print_receipt_payload?.apps;
  if (!Array.isArray(apps) || apps.length === 0) {
    apps = store.cs_print_receipt_app ? [store.cs_print_receipt_app] : [];
  }

  if (apps.length === 0) {
    if (root) root.textContent = 'Заявки для печати не выбраны. Выберите нужные строки через кнопку «Реестр» в расширении.';
    return;
  }

  let registryInfo = store.rkf_registry_info || null;
  if (store.rkfToken && (!registryInfo || apps.some((a) => !a.breedName))) {
    try {
      const cleanToken = normalizeRkfToken(store.rkfToken);
      const res = await fetch('https://rkf.online/api/requests/commonrequest/completed_requests_registry', {
        headers: { authorization: `Bearer ${cleanToken}`, accept: 'application/json' }
      });
      if (res.ok) {
        const data = await res.json();
        registryInfo = data?.result?.info || registryInfo;
        if (data?.result?.info) {
          chrome.storage.local.set({ rkf_registry_info: data.result.info }).catch(() => {});
        }
        const byBarcode = {};
        const breedByPed = {};
        for (const doc of (data?.result?.documents || [])) {
          if (doc.barcode) byBarcode[String(doc.barcode)] = doc;
          if (doc.rkf_number && doc.dog_breed_name) breedByPed[String(doc.rkf_number)] = doc.dog_breed_name;
        }
        apps = apps.map((a) => {
          const reg = byBarcode[String(a.barcode)];
          const breed = reg?.dog_breed_name || a.breedName || breedByPed[String(a.pedigreeNumber)] || '';
          return {
            ...a,
            breedName: breed,
            withRosette: reg ? Boolean(reg.with_attribute) : Boolean(a.withRosette),
            dateCreate: reg?.rkf_creation_date || a.dateCreate,
            datePrint: reg?.print_document_date || a.datePrint,
            certificateNumber: reg?.cert_number != null ? String(reg.cert_number) : (a.certificateNumber || '0')
          };
        });
      }
    } catch (_) {}
  }

  const today = formatTodayFull();
  document.title = `Реестр_от_${today.slug}`;
  const folderSuffix = [registryInfo?.folder_number ? `папка № ${registryInfo.folder_number}` : '', registryInfo?.federation_name || '']
    .filter(Boolean).join(', ');
  const headingSuffix = folderSuffix ? `, ${esc(folderSuffix)}` : '';

  const rowsHtml = apps.map((app, idx) => {
    const dateSubmit = formatShortDate(app.dateCreate || app.history?.[0]?.date);
    const title = esc((formatDocTitle(app.documentName) || 'ДОКУМЕНТ РКФ').toUpperCase());
    const rosette = app.withRosette ? 'Да' : '';
    const breed = esc(app.breedName || '');
    const dog = esc((formatDogName(app.dogName) || '').toUpperCase());
    const pedigree = esc(app.pedigreeNumber || '');
    const datePrint = formatShortDate(app.datePrint || app.lastUpdated);
    const certNum = esc(app.certificateNumber || '0');
    const barcode = esc(app.barcode || '');

    return `
      <tr>
        <td class="col-num">${idx + 1}</td>
        <td class="col-date">${esc(dateSubmit)}</td>
        <td class="col-title">${title}</td>
        <td class="col-rosette">${rosette}</td>
        <td class="col-breed">${breed}</td>
        <td class="col-dog">${dog}</td>
        <td class="col-pedigree">${pedigree}</td>
        <td class="col-date">${esc(datePrint)}</td>
        <td class="col-cert">${certNum}</td>
        <td class="col-barcode">${barcode}</td>
        <td class="col-clerk"></td>
      </tr>
    `;
  }).join('');

  if (root) {
    root.innerHTML = `
      <div class="registry-title">Реестр выполненных заявок на получение документов РКФ${headingSuffix} от ${today.dotted}</div>
      <table class="rkf-table">
        <thead>
          <tr>
            <th class="col-num">№<br>п/п</th>
            <th class="col-date">Дата<br>сдачи в<br>РКФ</th>
            <th>Название документа (титул)</th>
            <th class="col-rosette">С<br>розеткой/жетоном</th>
            <th class="col-breed">Порода</th>
            <th>Кличка</th>
            <th class="col-pedigree">№ РКФ</th>
            <th class="col-date">Дата печати<br>диплома</th>
            <th>Номер сертификата<br>(пателла, дисплазия,<br>рабочий, племенной)</th>
            <th class="col-barcode">Трек-номер</th>
            <th class="col-clerk">Дата получения<br>(заполняет<br>работник РКФ)</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
  }

  setTimeout(() => window.print(), 250);
});
