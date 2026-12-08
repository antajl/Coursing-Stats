// Receipt Printer & Batch Registry Selection Controller (ES Module)
let isPrintMode = false;
const selectedBarcodes = new Set();

export function isPrintSelectionMode() {
  return isPrintMode;
}

export async function printApplicationReceipt(appOrApps) {
  const apps = Array.isArray(appOrApps) ? appOrApps : (appOrApps ? [appOrApps] : []);
  if (apps.length === 0) return;
  try {
    await chrome.storage.local.set({ cs_print_receipt_payload: { apps } });
    const url = chrome.runtime.getURL('receipt.html');
    chrome.tabs.create({ url });
  } catch (err) {
    console.warn('[RKF Receipt] Failed to open print tab:', err);
  }
}

function updatePrintConfirmButton() {
  const btnConfirm = document.getElementById('btn-print-confirm');
  if (!btnConfirm) return;
  btnConfirm.textContent = `Печать (${selectedBarcodes.size})`;
  btnConfirm.disabled = selectedBarcodes.size === 0;
}

export function togglePrintRowSelection(barcode) {
  if (!isPrintMode || !barcode) return;
  const key = String(barcode);
  const row = document.getElementById('row-' + key);
  if (selectedBarcodes.has(key)) {
    selectedBarcodes.delete(key);
    if (row) row.classList.remove('is-print-selected');
  } else {
    selectedBarcodes.add(key);
    if (row) row.classList.add('is-print-selected');
  }
  updatePrintConfirmButton();
}

export function setupBatchPrintMode(getApps) {
  const btnMode = document.getElementById('btn-print-mode');
  const btnConfirm = document.getElementById('btn-print-confirm');
  const btnCancel = document.getElementById('btn-print-cancel');
  const appsList = document.getElementById('apps-list');

  if (!btnMode || !btnConfirm || !btnCancel || !appsList) return;

  const exitPrintMode = () => {
    isPrintMode = false;
    selectedBarcodes.clear();
    appsList.classList.remove('is-print-mode');
    appsList.querySelectorAll('.app-row.is-print-selected').forEach((r) => {
      r.classList.remove('is-print-selected');
    });
    btnMode.style.display = 'inline-flex';
    btnConfirm.style.display = 'none';
    btnCancel.style.display = 'none';
  };

  btnMode.addEventListener('click', () => {
    isPrintMode = true;
    selectedBarcodes.clear();
    appsList.classList.add('is-print-mode');
    appsList.querySelectorAll('.app-row').forEach((r) => r.classList.remove('is-print-selected'));

    const apps = typeof getApps === 'function' ? (getApps() || []) : [];
    for (const app of apps) {
      if (app.statusGroup === 'ready' && !app.isReceived && app.barcode) {
        selectedBarcodes.add(String(app.barcode));
        const row = document.getElementById('row-' + app.barcode);
        if (row) row.classList.add('is-print-selected');
      }
    }

    btnMode.style.display = 'none';
    btnConfirm.style.display = 'inline-flex';
    btnCancel.style.display = 'inline-flex';
    updatePrintConfirmButton();
  });

  btnConfirm.addEventListener('click', async () => {
    const apps = typeof getApps === 'function' ? (getApps() || []) : [];
    const selectedApps = apps.filter((a) => selectedBarcodes.has(String(a.barcode)));
    if (selectedApps.length === 0) return;
    await printApplicationReceipt(selectedApps);
    exitPrintMode();
  });

  btnCancel.addEventListener('click', exitPrintMode);
}
