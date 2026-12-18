// Generate Chrome Web Store screenshots (1280x800) from the real extension UI.
// Serves apps/rkf-tracker/extension over localhost, stubs chrome.* APIs with seed data,
// renders popup.html / receipt.html in Chromium and captures full-bleed PNGs.
// Usage: node scripts/generate-store-screenshots.cjs [outDir]
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const EXT_DIR = path.join(ROOT, 'apps/rkf-tracker/extension');
const OUT_DIR = process.argv[2] || path.join(ROOT, 'apps/rkf-tracker/store-assets/.src-ui');
const PORT = 48991;

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

function startServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const urlPath = decodeURIComponent(req.url.split('?')[0]);
      const file = path.join(EXT_DIR, urlPath === '/' ? 'popup.html' : urlPath);
      if (!file.startsWith(EXT_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404); res.end('nf'); return;
      }
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    srv.listen(PORT, '127.0.0.1', () => resolve(srv));
  });
}

const DAY = 86400000;
const now = Date.now();
const iso = (daysAgo) => new Date(now - daysAgo * DAY).toISOString();

const APPS = [
  {
    barcode: '10482', dogName: 'Гранд Вояж Молли', documentName: 'Свидетельство о происхождении',
    pedigreeNumber: 'РФ 40456', breedName: 'Чау-чау', statusGroup: 'ready', isReceived: false,
    currentStatus: 'Изготовлено', lastUpdated: iso(1), dateCreate: iso(12), datePrint: iso(1),
    breedName: 'Чау-чау', withRosette: true, certificateNumber: '1187',
    history: [
      { date: iso(12), status: 'Заявка принята в работу' },
      { date: iso(8), status: 'Документ передан в типографию' },
      { date: iso(1), status: 'Изготовлено' }
    ]
  },
  {
    barcode: '10491', dogName: 'Элегия Стиля у Миракл Доллс', documentName: 'Рабочий сертификат',
    pedigreeNumber: 'РФ 55231', breedName: 'Пудель той', statusGroup: 'ready', isReceived: false,
    currentStatus: 'Готов к выдаче', lastUpdated: iso(2), dateCreate: iso(20), datePrint: iso(2),
    withRosette: false, certificateNumber: '2044',
    history: [
      { date: iso(20), status: 'Заявка принята в работу' },
      { date: iso(6), status: 'Готов к выдаче' }
    ]
  },
  {
    barcode: '10507', dogName: 'Белые Вулканы Таддеа Висконти', documentName: 'Титул чемпиона',
    pedigreeNumber: 'РФ 31908', breedName: 'Кламбер-спаниель', statusGroup: 'active', isReceived: false,
    currentStatus: 'На проверке документов', lastUpdated: iso(3), dateCreate: iso(15),
    withRosette: false, certificateNumber: '',
    history: [
      { date: iso(15), status: 'Заявка принята в работу' },
      { date: iso(9), status: 'Запрошены уточнения' },
      { date: iso(3), status: 'На проверке документов' }
    ]
  },
  {
    barcode: '10466', dogName: 'Диадема с берегов Урала', documentName: 'Проверка на дисплазию',
    pedigreeNumber: 'РФ 77120', breedName: 'Немецкий шпиц', statusGroup: 'active', isReceived: false,
    currentStatus: 'Ожидает осмотра', lastUpdated: iso(5), dateCreate: iso(18),
    withRosette: false, certificateNumber: '',
    history: [
      { date: iso(18), status: 'Заявка принята в работу' },
      { date: iso(5), status: 'Ожидает осмотра' }
    ]
  },
  {
    barcode: '10390', dogName: 'Сокровища России Д’Джокер', documentName: 'Свидетельство о происхождении',
    pedigreeNumber: 'РФ 12876', breedName: 'Бульмастиф', statusGroup: 'rejected', isReceived: false,
    currentStatus: 'Отклонено: ошибка в родословной', lastUpdated: iso(7), dateCreate: iso(30),
    withRosette: false, certificateNumber: '',
    history: [
      { date: iso(30), status: 'Заявка принята в работу' },
      { date: iso(7), status: 'Отклонено: ошибка в родословной' }
    ]
  }
];

const SEED = {
  rkfToken: 'demo-token',
  profileId: 'demo',
  userUuid: 'demo',
  cached_apps: APPS,
  cached_time: new Date(now).toISOString(),
  pref_notify: true,
  pref_sound: true,
  pref_interval: 60,
  rkf_received_docs: { '10466': true },
  cs_print_receipt_payload: {
    apps: [
      ...APPS.filter(a => a.statusGroup === 'ready'),
      ...Array.from({ length: 8 }, (_, i) => ({
        barcode: String(10500 + i),
        dogName: ['Аскольд', 'Веста', 'Герда', 'Дон Кихот', 'Ева', 'Жак', 'Злата', 'Иней'][i] + ' ' + ['Лунный', 'Северный', 'Дальний', 'Тихий', 'Гордый', 'Смелый', 'Верный', 'Мудрый'][i],
        documentName: i % 2 ? 'Рабочий сертификат' : 'Свидетельство о происхождении',
        pedigreeNumber: `РФ ${40000 + i * 137}`,
        breedName: ['Лабрадор ретривер', 'Немецкая овчарка', 'Золотистый ретривер', 'Бельгийская овчарка', 'Ризеншнауцер', 'Доберман', 'Самоед', 'Акита'][i],
        statusGroup: 'ready', isReceived: false,
        currentStatus: 'Изготовлено', lastUpdated: iso(1 + i), dateCreate: iso(10 + i * 2), datePrint: iso(1 + i),
        withRosette: i % 3 === 0, certificateNumber: String(3000 + i),
        history: [{ date: iso(10 + i * 2), status: 'Заявка принята в работу' }, { date: iso(1 + i), status: 'Изготовлено' }]
      }))
    ]
  }
};

const CHROME_STUB = `
window.__seed = ${JSON.stringify(SEED)};
const store = { ...window.__seed };
const listeners = [];
window.chrome = {
  runtime: {
    getURL: (p) => location.origin + '/' + p,
    onInstalled: { addListener() {} },
    onStartup: { addListener() {} },
    onMessage: { addListener() {} },
    sendMessage: async () => null,
    id: 'demo-extension-id'
  },
  storage: {
    local: {
      get: async (keys) => {
        if (keys == null) return { ...store };
        if (typeof keys === 'string') return { [keys]: store[keys] };
        const out = {};
        for (const k of keys) out[k] = store[k];
        return out;
      },
      set: async (obj) => { Object.assign(store, obj); },
      remove: async (keys) => { for (const k of [].concat(keys)) delete store[k]; }
    },
    onChanged: { addListener() {} }
  },
  tabs: { create: () => {}, query: async () => [], sendMessage: async () => null },
  scripting: { executeScript: async () => {} },
  action: { setBadgeText() {}, setBadgeBackgroundColor() {}, setBadgeTextColor() {} },
  notifications: { create() {}, onClicked: { addListener() {} } },
  alarms: { create() {}, clear() {}, onAlarm: { addListener() {} } }
};
`;

const FULLBLEED_CSS = `
  html, body { width: 1280px !important; max-width: none !important; height: 800px !important; margin: 0 !important; }
  body.is-tab-mode { max-width: none !important; }
  .app-wrap { min-height: 800px !important; }
  ::-webkit-scrollbar { display: none; }
  * { scrollbar-width: none; }
`;

async function shotPopup(page, name, { tab = 'apps', css = '', waitFor = '#apps-list .app-row, #apps-list > *', delay = 600 } = {}) {
  await page.goto(`http://127.0.0.1:${PORT}/popup.html?mode=tab`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(delay);
  if (tab === 'competitions') {
    await page.click('#tab-btn-competitions').catch(() => {});
    await page.waitForTimeout(1200);
  }
  if (css) await page.addStyleTag({ content: FULLBLEED_CSS + css });
  console.log(`  [debug] ${name}: app-rows=${await page.locator('.app-row').count()} comp-rows=${await page.locator('.comp-row').count()}`);
  await page.screenshot({ path: path.join(OUT_DIR, name), type: 'png' });
  console.log('saved', name);
}

// Capture the popup at its natural width (780px) — used inside the browser mockup.
async function shotNatural(page, name, { actions = null } = {}) {
  await page.goto(`http://127.0.0.1:${PORT}/popup.html`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  if (actions === 'competitions') {
    await page.click('#tab-btn-competitions').catch(() => {});
    await page.waitForTimeout(1200);
  } else if (actions === 'settings') {
    await page.click('#btn-settings').catch(() => {});
    await page.waitForTimeout(600);
  } else if (actions === 'ready') {
    await page.click('.filter-pill[data-filter="to_pickup"]').catch(() => {});
    await page.waitForTimeout(400);
  }
  // Popup is a fixed 780x520 box (overflow:hidden, inner scroll) — capture body element.
  await page.locator('body').screenshot({ path: path.join(OUT_DIR, name), type: 'png' });
  console.log(`saved ${name}`);
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(CHROME_STUB);
  const page = await ctx.newPage();

  // 1. Hero: applications list
  await shotPopup(page, '01-applications-hero.png');

  // 2. Competitions calendar tab
  await shotPopup(page, '02-competitions-calendar.png', { tab: 'competitions' });

  // 3. Settings panel open (privacy/sync section visible)
  await page.goto(`http://127.0.0.1:${PORT}/popup.html?mode=tab`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.click('#btn-settings').catch(() => {});
  await page.waitForTimeout(600);
  await page.addStyleTag({ content: FULLBLEED_CSS });
  await page.screenshot({ path: path.join(OUT_DIR, '03-settings-privacy.png'), type: 'png' });
  console.log('saved 03-settings-privacy.png');

  // 4. Print receipt sheet
  await page.goto(`http://127.0.0.1:${PORT}/receipt.html?mode=tab`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await page.addStyleTag({ content: ' .actions{display:none!important} body{padding:24px!important} ' });
  await page.screenshot({ path: path.join(OUT_DIR, '04-print-receipt.png'), type: 'png' });
  console.log('saved 04-print-receipt.png');

  // 5. Apps tab filtered to "ready to pick up"
  await page.goto(`http://127.0.0.1:${PORT}/popup.html?mode=tab`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.click('.filter-pill[data-filter="to_pickup"]').catch(() => {});
  await page.waitForTimeout(400);
  await page.addStyleTag({ content: FULLBLEED_CSS });
  await page.screenshot({ path: path.join(OUT_DIR, '05-ready-to-pickup.png'), type: 'png' });
  console.log('saved 05-ready-to-pickup.png');

  // Natural-size popup captures for the store mockup (popup-*.png)
  // Popup mode requires window.innerWidth <= 800, so use a dedicated narrow context.
  const ctxPopup = await browser.newContext({ viewport: { width: 780, height: 600 }, deviceScaleFactor: 1 });
  await ctxPopup.addInitScript(CHROME_STUB);
  const popupPage = await ctxPopup.newPage();
  const natural = [
    ['popup-01-apps.png', null],
    ['popup-02-competitions.png', 'competitions'],
    ['popup-03-settings.png', 'settings'],
    ['popup-05-ready.png', 'ready']
  ];
  for (const [name, action] of natural) {
    await shotNatural(popupPage, name, { actions: action });
  }
  await ctxPopup.close();

  await browser.close();
  srv.close();
  console.log('Done ->', OUT_DIR);
}

main().catch((e) => { console.error(e); process.exit(1); });
