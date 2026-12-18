// Compose Chrome Web Store marketing screenshots (1280x800).
// Realistic browser mockup: tab strip, toolbar, address bar, extension icons,
// and the extension popup dropping down from the toolbar — Ozon-style layout.
// Sources: store-assets/.src-ui/*.png (real extension UI renders).
// Usage: node scripts/generate-store-marketing.cjs [srcDir] [outDir]
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const SRC = process.argv[2] || path.join(ROOT, 'apps/rkf-tracker/store-assets/.src-ui');
const OUT = process.argv[3] || path.join(ROOT, 'apps/rkf-tracker/store-assets');
const ICON = path.join(ROOT, 'apps/rkf-tracker/store-assets/store-icon-128.png');

const SCENES = [
  {
    src: 'popup-01-apps.png',
    out: '01-applications-hero.png',
    badge: 'CoursingStats',
    title: 'Все заявки РКФ — в одном окне',
    sub: 'Статусы титулов, сертификатов и диспансеризации — без постоянных заходов в личный кабинет.'
  },
  {
    src: 'popup-02-competitions.png',
    out: '02-competitions-calendar.png',
    badge: 'CoursingStats',
    title: 'График состязаний всегда под рукой',
    sub: 'Курсинг, бега и БЗМП: фильтры по дисциплинам, статусам утверждения и экспорт в календарь в один клик.'
  },
  {
    src: 'popup-03-settings.png',
    out: '03-settings-privacy.png',
    badge: 'CoursingStats',
    title: 'Ваши данные остаются вашими',
    sub: 'Токен сессии хранится только в браузере. Никакой рекламы, трекеров и передачи третьим лицам.'
  },
  {
    src: '04-print-receipt.png',
    out: '04-print-receipt.png',
    page: true,
    tabTitle: 'Печать реестра — CoursingStats',
    badge: 'CoursingStats',
    title: 'Печать реестра для РКФ за секунды',
    sub: 'Готовая форма реестра выполненных заявок с породой, родословной и номером документа.'
  },
  {
    src: 'popup-05-ready.png',
    out: '05-ready-to-pickup.png',
    badge: 'CoursingStats',
    title: 'Готовый диплом — не упустите',
    sub: 'Бейдж на иконке и уведомления о готовности документов — заберите дипломы вовремя.'
  }
];

function htmlPage({ imgB64, iconB64, badge, title, sub, mode = 'popup', tabTitle, pageTitle }) {
  const popupHtml = `
    <div class="popup"><div class="shot"><img src="data:image/png;base64,${imgB64}" alt=""></div></div>`;
  const pageHtml = `
    <div class="pageview"><img src="data:image/png;base64,${imgB64}" alt=""></div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    * { margin:0; padding:0; box-sizing:border-box; }
    html,body { width:1280px; height:800px; overflow:hidden; }
    body {
      font-family: Georgia, 'Times New Roman', serif;
      background:
        radial-gradient(1000px 480px at 80% -10%, #f3e7cd 0%, transparent 60%),
        linear-gradient(160deg, #faf6ef 0%, #f4ecdc 60%, #efe4cd 100%);
      color:#2b2620;
      display:flex; flex-direction:column; padding:36px 56px 40px; gap:24px;
    }
    .head { flex-shrink:0; }
    .badge {
      display:inline-block; font-family:-apple-system,'Segoe UI',sans-serif;
      font-size:15px; font-weight:600; letter-spacing:.14em; text-transform:uppercase;
      color:#8a6d3b; border:1px solid #d8c9a3; border-radius:999px;
      padding:7px 16px; background:rgba(255,253,248,.7); margin-bottom:16px;
    }
    h1 { font-size:46px; line-height:1.1; font-weight:700; margin-bottom:12px; }
    p.sub { font-size:19px; line-height:1.45; color:#6f665a; font-family:-apple-system,'Segoe UI',sans-serif; max-width:960px; }

    .browser {
      flex:1; min-height:0; display:flex; flex-direction:column;
      border-radius:16px; overflow:hidden; background:#fff;
      border:1px solid #ddd0b4;
      box-shadow: 0 40px 80px -24px rgba(60,45,20,.4), 0 10px 26px -10px rgba(60,45,20,.2);
    }
    .tabs { height:42px; background:#dee1e6; display:flex; align-items:flex-end; padding:0 12px; gap:6px; flex-shrink:0; }
    .tab {
      height:34px; min-width:170px; max-width:230px; border-radius:10px 10px 0 0;
      background:#c9ccd1; display:flex; align-items:center; gap:8px; padding:0 14px;
      font-family:-apple-system,'Segoe UI',sans-serif; font-size:12.5px; color:#3c4043;
    }
    .tab.active { background:#fff; color:#202124; font-weight:600; }
    .tab .fav { width:14px; height:14px; border-radius:4px; background:#c89d66; flex-shrink:0; }
    .tab.new { width:34px; min-width:34px; justify-content:center; color:#5f6368; font-size:16px; background:transparent; }
    .winbtns { margin-left:auto; display:flex; gap:14px; align-items:center; padding-bottom:8px; color:#5f6368; font-size:13px; }

    .toolbar { height:50px; background:#f1f3f4; display:flex; align-items:center; gap:10px; padding:0 14px; flex-shrink:0; }
    .nav { width:30px; height:30px; border-radius:50%; display:flex; align-items:center; justify-content:center; color:#5f6368; font-size:15px; }
    .address {
      flex:1; height:34px; border-radius:17px; background:#fff;
      border:1px solid #dde1e6; display:flex; align-items:center; gap:8px; padding:0 14px;
      font-family:-apple-system,'Segoe UI',sans-serif; font-size:13.5px; color:#202124;
    }
    .lock { color:#1e8e3e; font-size:11px; }
    .exts { display:flex; align-items:center; gap:8px; }
    .ext { position:relative; width:30px; height:30px; border-radius:8px; display:flex; align-items:center; justify-content:center; background:#e8eaed; }
    .ext img { width:20px; height:20px; border-radius:5px; }
    .ext.ours { background:#f3e7cd; outline:2px solid #c89d66; }
    .badge-dot {
      position:absolute; top:-5px; right:-5px; min-width:15px; height:15px; border-radius:8px;
      background:#15803d; color:#fff; font:700 10px/15px -apple-system,sans-serif;
      text-align:center; padding:0 3px; border:2px solid #f1f3f4;
    }
    .ext.more { font-size:13px; color:#5f6368; }

    .viewport { flex:1; min-height:0; position:relative; background:#f4f1ea; overflow:hidden; }
    .skeleton { position:absolute; inset:0; padding:26px 34px; display:flex; flex-direction:column; gap:14px; opacity:.5; }
    .sk { border-radius:10px; background:#e6e0d2; }
    .sk.hero { height:120px; }
    .sk.row { height:56px; }
    .popup {
      position:absolute; top:16px; right:22px; width:600px;
      aspect-ratio: 780 / 520;
      background:#fff; border-radius:14px;
      box-shadow: 0 24px 60px -12px rgba(30,24,12,.45), 0 4px 14px rgba(30,24,12,.18);
      border:1px solid #e4d9bf;
    }
    .popup .shot { width:100%; height:100%; border-radius:13px; overflow:hidden; }
    .popup::before { display: none; }
    .popup img { width:100%; height:100%; object-fit:fill; display:block; }
    .popup .shot img { border-radius:0; }
    .pageview { position:absolute; inset:0; background:#fff; }
    .pageview img { width:100%; height:100%; object-fit:contain; background:#fff; }
  </style></head><body>
    <div class="head">
      <span class="badge">${badge}</span>
      <h1>${title}</h1>
      <p class="sub">${sub}</p>
    </div>
    <div class="browser">
      <div class="tabs">
        <div class="tab"><span class="fav"></span>РКФ Онлайн — Личный кабинет</div>
        <div class="tab active"><span class="fav" style="background:#8a6d3b"></span>${pageTitle || tabTitle || 'CoursingStats — Заявки РКФ'}</div>
        <div class="tab new">+</div>
        <div class="winbtns"><span>—</span><span>▢</span><span>✕</span></div>
      </div>
      <div class="toolbar">
        <span class="nav">←</span><span class="nav">→</span><span class="nav">⟳</span>
        <div class="address"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#1e8e3e" stroke-width="2.5" style="flex-shrink:0"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>rkf.online/user/documents</div>
        <div class="exts">
          <span class="ext ours"><img src="data:image/png;base64,${iconB64}" alt=""><span class="badge-dot">2</span></span>
        </div>
      </div>
      <div class="viewport">
        <div class="skeleton">
          <div class="sk hero"></div>
          <div class="sk row"></div>
          <div class="sk row"></div>
          <div class="sk row"></div>
          <div class="sk row"></div>
        </div>
        ${mode === 'page' ? pageHtml : popupHtml}
      </div>
    </div>
  </body></html>`;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const iconB64 = fs.readFileSync(ICON).toString('base64');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });

  for (const s of SCENES) {
    const b64 = fs.readFileSync(path.join(SRC, s.src)).toString('base64');
    await page.setContent(htmlPage({ imgB64: b64, iconB64, ...s }), { waitUntil: 'load' });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, s.out), type: 'png' });
    console.log('saved', s.out);
  }
  await browser.close();
  console.log('Done ->', OUT);
}

main().catch((e) => { console.error(e); process.exit(1); });
