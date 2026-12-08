// Receipt Printer Launcher — opens dedicated MV3 print tab (popups block iframe.print)
export async function printApplicationReceipt(app) {
  if (!app) return;
  try {
    await chrome.storage.local.set({ cs_print_receipt_app: app });
    const url = chrome.runtime.getURL('receipt.html');
    chrome.tabs.create({ url });
  } catch (err) {
    console.warn('[RKF Receipt] Failed to open print tab:', err);
  }
}
