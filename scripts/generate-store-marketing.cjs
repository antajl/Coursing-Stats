// Compose Chrome Web Store marketing screenshots v4 — bold modern marketplace style.
// Dark premium canvas, huge sans headline, feature chips, tilted browser mockup with glow.
// Sources: store-assets/.src-ui/popup-*.png (real popup UI) and 04-print-receipt.png.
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
    src: 'popup-01-apps.png', out: '01-applications-hero.png',
    badge: 'БЕСПЛАТНО', title: 'Все заявки РКФ<br>под контролем',
    sub: 'Статусы титулов, сертификатов и диспансеризации — без заходов в личный кабинет.',
    chips: ['Без пароля', 'Живая история', 'Умный бейдж'],
    tilt: 'rotateX(7deg) rotateY(-11deg)'
  },
  {
    src: 'popup-02-competitions.png', out: '02-competitions-calendar.png',
    badge: 'КАЛЕНДАРЬ', title: 'Весь график<br>соревнований',
    sub: 'Курсинг, бега и БЗМП: фильтры, статусы утверждения и экспорт в календарь.',
    chips: ['39+ мероприятий', 'Фильтры', '.ics за клик'],
    tilt: 'rotateX(6deg) rotateY(-6deg)'
  },
  {
    src: null, out: '03-rkf-informer.png', mode: 'rkf',
    badge: 'ИНФОРМЕР', title: 'Видно прямо<br>на rkf.online',
    sub: 'Аккуратная плашка на сайте РКФ показывает, сколько документов готово к выдаче.',
    chips: ['Без переходов', 'Живой счётчик', 'Не мешает работе'],
    tilt: 'rotateX(6deg) rotateY(-1deg)'
  },
  {
    src: '04-print-receipt.png', out: '04-print-receipt.png', mode: 'page',
    tabTitle: 'Печать реестра — CoursingStats',
    badge: 'ПЕЧАТЬ', title: 'Реестр для РКФ<br>за секунды',
    sub: 'Готовая форма с породой, родословной и номером документа — как требует РКФ.',
    chips: ['Форма РКФ', 'Все поля', '1 клик'],
    tilt: 'rotateX(7deg) rotateY(4deg)'
  },
  {
    src: 'popup-05-ready.png', out: '05-ready-to-pickup.png',
    badge: 'УВЕДОМЛЕНИЯ', title: 'Диплом готов<br>к выдаче',
    sub: 'Бейдж на иконке и оповещения о готовности документов в браузере и Telegram.',
    chips: ['Браузер + TG', 'Статус в реальном времени', 'Отметка «забрано»'],
    tilt: 'rotateX(7deg) rotateY(10deg)',
    tg: true
  }
];

// Fit headline: Inter 800 averages ~0.60em per char; shrink until longest line fits ~920px.
function titleFontSize(title) {
  const lines = title.split('<br>').map(l => l.trim());
  const maxChars = Math.max(...lines.map(l => l.length));
  return Math.max(40, Math.min(64, Math.floor(920 / (maxChars * 0.60))));
}

function htmlPage({ imgB64, iconB64, badge, title, sub, chips, mode = 'popup', tabTitle, tilt, tg }) {
  const chipsHtml = chips.map(c => `<span class="chip">${c}</span>`).join('');
  const popupHtml = `
    <div class="popup"><div class="shot"><img src="data:image/png;base64,${imgB64}" alt=""></div></div>`;
  const pageHtml = `
    <div class="pageview"><img src="data:image/png;base64,${imgB64}" alt=""></div>`;
  const rkfHtml = `
    <div class="rkfpage">
      <div class="rkf-top">
        <span class="rkf-logo">РКФ</span><span class="rkf-tag">Онлайн</span>
        <span class="rkf-nav">Мероприятия</span><span class="rkf-nav">Документы</span><span class="rkf-nav">Профиль</span>
      </div>
      <div class="rkf-body">
        <div class="rkf-h1">Мои документы</div>
        <div class="rkf-table">
          <div class="rkf-tr rkf-th"><span>Документ</span><span>Заявка</span><span>Статус</span></div>
          <div class="rkf-tr"><span>Титул чемпиона</span><span>№ 118-204</span><span class="st st-ready">Готов</span></div>
          <div class="rkf-tr"><span>Рабочий сертификат</span><span>№ 118-198</span><span class="st st-work">В работе</span></div>
          <div class="rkf-tr"><span>Диплом РКФ</span><span>№ 118-177</span><span class="st st-ready">Готов</span></div>
          <div class="rkf-tr"><span>Тест дисплазии</span><span>№ 118-160</span><span class="st st-no">Отклонён</span></div>
        </div>
      </div>
      <div class="cs-pill"><span class="cs-dot"></span><span class="cs-txt"><b>2</b> документа готовы к выдаче</span><span class="cs-x">×</span></div>
    </div>`;
  const tgHtml = `
    <div class="tg-msg">
      <div class="tg-head"><span class="tg-ava">CS</span><div><div class="tg-name">CoursingStats Bot</div><div class="tg-sub">@coursing_stats_bot</div></div></div>
      <div class="tg-bubble">Документ готов к выдаче: диплом РКФ — Лесной Барон<span class="tg-time">12:04 ✓✓</span></div>
    </div>`;
  const floatHtml = tg ? tgHtml : (mode === 'popup' ? '<div class="float-toast"><span class="dot"></span><span><span class="cnt">2</span> документа готовы к выдаче</span></div>' : '');
  const viewHtml = mode === 'page' ? pageHtml : (mode === 'rkf' ? rkfHtml : popupHtml);
  return `<!doctype html><html><head><meta charset="utf-8">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    html,body { width:1280px; height:800px; overflow:hidden; }
    body {
      font-family: 'Inter', 'Segoe UI', -apple-system, sans-serif;
      background:
        radial-gradient(900px 520px at 88% -15%, rgba(228,87,46,.12) 0%, transparent 60%),
        radial-gradient(700px 480px at -8% 115%, rgba(200,157,102,.16) 0%, transparent 55%),
        linear-gradient(155deg, #ffffff 0%, #faf5ea 55%, #f5ecd9 100%);
      color:#221d16;
      display:flex; flex-direction:column; padding:44px 60px 36px; gap:26px;
      position:relative;
    }
    .glowline { position:absolute; left:60px; right:60px; top:0; height:3px;
      background:linear-gradient(90deg, transparent, #e4572e 30%, #f0a05a 70%, transparent); opacity:.9; }
    .head { flex-shrink:0; }
    .badge {
      display:inline-block; font-size:13px; font-weight:800; letter-spacing:.18em;
      color:#fff; background:linear-gradient(90deg,#e4572e,#f07b3f);
      border-radius:999px; padding:8px 18px; margin-bottom:18px;
      box-shadow:0 8px 20px -8px rgba(228,87,46,.6);
    }
    h1 { font-size:64px; line-height:1.02; font-weight:800; letter-spacing:-.02em; margin-bottom:16px; }
    h1 .hl { background:linear-gradient(90deg,#e4572e,#f0a05a); -webkit-background-clip:text; background-clip:text; color:transparent; }
    p.sub { font-size:19px; line-height:1.5; color:#6f665a; max-width:880px; font-weight:400; }
    .chips { display:flex; gap:10px; margin-top:20px; flex-wrap:wrap; }
    .chip {
      font-size:13px; font-weight:600; color:#b3401d;
      border:1px solid rgba(228,87,46,.4); background:rgba(228,87,46,.07);
      border-radius:999px; padding:7px 15px;
    }

    .stage { flex:1; min-height:0; display:flex; align-items:center; justify-content:center; perspective:1700px; }
    .browser {
      width:100%; height:100%; display:flex; flex-direction:column;
      border-radius:18px; overflow:hidden; background:#fff;
      border:1px solid rgba(255,255,255,.14);
      box-shadow: 0 50px 100px -30px rgba(80,55,20,.35), 0 0 0 1px rgba(228,87,46,.15),
                  0 30px 80px -30px rgba(228,87,46,.22);
      transform: var(--tilt, rotateX(7deg) rotateY(-9deg));
      transform-origin: center;
      -webkit-box-reflect: below 18px linear-gradient(transparent 55%, rgba(60,45,20,.16));
    }
    .tabs { height:44px; background:#dee1e6; display:flex; align-items:flex-end; padding:0 14px; gap:7px; flex-shrink:0; }
    .tab {
      height:36px; min-width:180px; max-width:240px; border-radius:11px 11px 0 0;
      background:#c9ccd1; display:flex; align-items:center; gap:9px; padding:0 15px;
      font-size:12.5px; color:#3c4043; font-weight:500;
    }
    .tab.active { background:#fff; color:#202124; font-weight:600; }
    .tab .fav { width:15px; height:15px; border-radius:4px; background:#c89d66; flex-shrink:0; }
    .tab.new { width:36px; min-width:36px; justify-content:center; color:#5f6368; font-size:17px; background:transparent; }
    .winbtns { margin-left:auto; display:flex; gap:15px; align-items:center; padding-bottom:9px; color:#5f6368; font-size:14px; }

    .toolbar { height:54px; background:#f1f3f4; display:flex; align-items:center; gap:12px; padding:0 16px; flex-shrink:0; }
    .nav { width:32px; height:32px; border-radius:50%; display:flex; align-items:center; justify-content:center; color:#5f6368; font-size:16px; }
    .address {
      flex:1; height:38px; border-radius:19px; background:#fff;
      border:1px solid #dde1e6; display:flex; align-items:center; gap:9px; padding:0 16px;
      font-size:14.5px; color:#202124; font-weight:500;
    }
    .lock { flex-shrink:0; }
    .exts { display:flex; align-items:center; gap:9px; }
    .ext { position:relative; width:32px; height:32px; border-radius:9px; display:flex; align-items:center; justify-content:center; background:#e8eaed; }
    .ext img { width:22px; height:22px; border-radius:6px; }
    .ext.ours { background:#f3e7cd; outline:2px solid #c89d66; box-shadow:0 0 12px rgba(200,157,102,.5); }
    .badge-dot {
      position:absolute; top:-6px; right:-6px; min-width:16px; height:16px; border-radius:8px;
      background:#15803d; color:#fff; font:800 10.5px/16px Inter,-apple-system,sans-serif;
      text-align:center; padding:0 4px; border:2px solid #f1f3f4;
    }

    .viewport { flex:1; min-height:0; position:relative; background:#f4f1ea; overflow:hidden; }
    .skeleton { position:absolute; inset:0; padding:28px 36px; display:flex; flex-direction:column; gap:15px; opacity:.45; }
    .sk { border-radius:11px; background:#e6e0d2; }
    .sk.hero { height:130px; }
    .sk.row { height:60px; }
    .popup {
      position:absolute; top:16px; right:24px; width:600px;
      aspect-ratio: 780 / 520;
      background:#fff; border-radius:15px;
      box-shadow: 0 30px 70px -14px rgba(0,0,0,.55), 0 6px 18px rgba(0,0,0,.25);
      border:1px solid rgba(0,0,0,.12);
    }
    .popup .shot { width:100%; height:100%; border-radius:14px; overflow:hidden; }
    .popup img { width:100%; height:100%; object-fit:fill; display:block; }
    .pageview { position:absolute; inset:0; background:#fff; }
    .pageview img { width:100%; height:100%; object-fit:cover; object-position:top center; background:#fff; }
    .rkfpage { position:absolute; inset:0; background:#eef1f4; font-family:'Inter',sans-serif; display:flex; flex-direction:column; }
    .rkf-top { height:52px; background:#fff; border-bottom:1px solid #dde3ea; display:flex; align-items:center; gap:22px; padding:0 30px; flex-shrink:0; }
    .rkf-logo { font-size:19px; font-weight:800; color:#1d3557; letter-spacing:.02em; }
    .rkf-tag { font-size:12px; color:#8a97a8; margin-left:-14px; }
    .rkf-nav { font-size:13.5px; color:#4a5a6a; font-weight:500; }
    .rkf-body { flex:1; padding:34px 44px; overflow:hidden; }
    .rkf-h1 { font-size:26px; font-weight:800; color:#1d3557; margin-bottom:20px; }
    .rkf-table { background:#fff; border:1px solid #dde3ea; border-radius:14px; overflow:hidden; box-shadow:0 4px 18px rgba(20,40,70,.06); }
    .rkf-tr { display:grid; grid-template-columns: 1.4fr 1fr .8fr; padding:15px 22px; font-size:14px; color:#33414f; border-top:1px solid #eef1f4; align-items:center; }
    .rkf-tr:first-child { border-top:none; }
    .rkf-th { background:#f7f9fb; font-size:11.5px; font-weight:700; letter-spacing:.08em; text-transform:uppercase; color:#8a97a8; padding:11px 22px; }
    .st { font-weight:700; font-size:12.5px; }
    .st-ready { color:#15803d; }
    .st-work { color:#b45309; }
    .st-no { color:#b91c1c; }
    .cs-pill {
      position:absolute; right:22px; bottom:20px; z-index:6;
      display:flex; align-items:center; gap:10px;
      background:#faf8f5; border:1px solid #c89d66; border-radius:9999px;
      padding:10px 16px; font-size:13px; color:#241708;
      box-shadow:0 10px 26px rgba(36,23,8,.18); font-weight:500;
    }
    .cs-pill .cs-dot { width:9px; height:9px; border-radius:50%; background:#15803d; flex-shrink:0; }
    .cs-pill b { font-weight:800; }
    .cs-pill .cs-x { color:#78716c; font-size:16px; margin-left:2px; }
    .tg-msg { position:absolute; left:26px; bottom:20px; z-index:5; width:330px;
      background:#fff; border-radius:18px; padding:14px 16px;
      box-shadow:0 24px 60px -14px rgba(0,0,0,.5), 0 0 0 1px rgba(0,0,0,.08); }
    .tg-head { display:flex; align-items:center; gap:11px; margin-bottom:10px; }
    .tg-ava { width:38px; height:38px; border-radius:50%; background:linear-gradient(135deg,#229ed9,#0e6aa8);
      color:#fff; font:800 14px Inter; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
    .tg-name { font-size:13.5px; font-weight:700; color:#111; }
    .tg-sub { font-size:11px; color:#8a97a8; }
    .tg-bubble { background:#eeffde; border-radius:4px 16px 16px 16px; padding:10px 14px;
      font-size:13.5px; line-height:1.45; color:#111; position:relative; }
    .tg-time { float:right; font-size:10.5px; color:#6d9c5f; margin:6px 0 0 12px; font-weight:600; }
    .float-toast {
      position:absolute; left:26px; bottom:20px; z-index:5;
      display:flex; align-items:center; gap:10px;
      background:rgba(26,23,18,.92); color:#f5efe3;
      border:1px solid rgba(232,182,76,.4); border-radius:14px;
      padding:12px 18px; font-size:14px; font-weight:600;
      box-shadow:0 18px 40px -12px rgba(0,0,0,.5);
      backdrop-filter: blur(6px);
    }
    .float-toast .dot { width:10px; height:10px; border-radius:50%; background:#4ade80; box-shadow:0 0 10px #4ade80; }
    .float-toast .cnt { color:#e8b64c; font-weight:800; }
    .reflect {
      position:absolute; left:8%; right:8%; bottom:-26px; height:60px;
      background:radial-gradient(closest-side, rgba(228,87,46,.22), transparent 75%);
      filter:blur(6px); z-index:-1;
    }
  </style></head><body>
    <div class="glowline"></div>
    <div class="head">
      <span class="badge">${badge}</span>
      <h1 style="font-size:${titleFontSize(title)}px">${(() => { const [a, b] = title.split('<br>'); return `${a}<br><span class="hl">${b || ''}</span>`; })()}</h1>
      <p class="sub">${sub}</p>
      <div class="chips">${chipsHtml}</div>
    </div>
    <div class="stage">
    <div class="browser" style="--tilt:${tilt || 'rotateX(7deg) rotateY(-9deg)'}">
      <div class="tabs">
        <div class="tab"><span class="fav"></span>РКФ Онлайн — Личный кабинет</div>
        <div class="tab active"><span class="fav" style="background:#8a6d3b"></span>${tabTitle || 'CoursingStats — Заявки РКФ'}</div>
        <div class="tab new">+</div>
        <div class="winbtns"><span>—</span><span>▢</span><span>✕</span></div>
      </div>
      <div class="toolbar">
        <span class="nav">←</span><span class="nav">→</span><span class="nav">⟳</span>
        <div class="address"><svg class="lock" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#1e8e3e" stroke-width="2.5"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>rkf.online/user/documents</div>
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
        ${viewHtml}
        ${floatHtml}
      </div>
    </div>
    </div>
    <div class="reflect"></div>
  </body></html>`;
}

function promoHtml(iconB64) {
  return `<!doctype html><html><head><meta charset="utf-8">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    html,body { width:440px; height:280px; overflow:hidden; }
    body {
      font-family:'Inter','Segoe UI',sans-serif; position:relative;
      background:
        radial-gradient(300px 180px at 85% -20%, rgba(228,87,46,.14) 0%, transparent 60%),
        radial-gradient(240px 160px at -10% 115%, rgba(200,157,102,.18) 0%, transparent 55%),
        linear-gradient(155deg,#ffffff 0%,#faf5ea 55%,#f5ecd9 100%);
      color:#221d16; padding:22px 24px; display:flex; flex-direction:column;
    }
    .glowline { position:absolute; left:24px; right:24px; top:0; height:3px;
      background:linear-gradient(90deg,transparent,#e4572e 30%,#f0a05a 70%,transparent); }
    .badge { display:inline-block; font-size:9.5px; font-weight:800; letter-spacing:.16em;
      color:#fff; background:linear-gradient(90deg,#e4572e,#f07b3f);
      border-radius:999px; padding:4px 11px; margin-bottom:10px; }
    h1 { font-size:29px; line-height:1.06; font-weight:800; letter-spacing:-.02em; margin-bottom:8px; }
    h1 .hl { background:linear-gradient(90deg,#e4572e,#f0a05a); -webkit-background-clip:text; background-clip:text; color:transparent; }
    .sub { font-size:11.5px; line-height:1.4; color:#6f665a; max-width:185px; }
    .icon-wrap { position:absolute; right:26px; top:50%; transform:translateY(-50%) rotate(-6deg);
      width:128px; height:128px; border-radius:30px; background:#fff;
      border:1px solid rgba(0,0,0,.08);
      box-shadow:0 24px 50px -16px rgba(60,40,10,.4), 0 0 0 1px rgba(228,87,46,.18);
      display:flex; align-items:center; justify-content:center;
      -webkit-box-reflect: below 6px linear-gradient(transparent 60%, rgba(60,45,20,.12));
    }
    .icon-wrap img { width:96px; height:96px; border-radius:22px; }
    .icon-badge { position:absolute; top:-8px; right:-8px; min-width:34px; height:34px; border-radius:17px;
      background:#15803d; color:#fff; font:800 15px Inter; display:flex; align-items:center; justify-content:center;
      border:3px solid #faf5ea; box-shadow:0 6px 14px rgba(0,0,0,.25); padding:0 6px; }
  </style></head><body>
    <div class="glowline"></div>
    <span class="badge">БЕСПЛАТНО</span>
    <h1>Заявки РКФ<br><span class="hl">под контролем</span></h1>
    <p class="sub">Статусы документов без заходов в личный кабинет rkf.online.</p>
    <div class="icon-wrap"><img src="data:image/png;base64,${iconB64}" alt=""><span class="icon-badge">2</span></div>
  </body></html>`;
}

function promoWideHtml(imgB64, iconB64) {
  return `<!doctype html><html><head><meta charset="utf-8">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    html,body { width:1400px; height:560px; overflow:hidden; }
    body {
      font-family:'Inter','Segoe UI',sans-serif; position:relative;
      background:
        radial-gradient(700px 400px at 85% -20%, rgba(228,87,46,.12) 0%, transparent 60%),
        radial-gradient(500px 380px at -8% 115%, rgba(200,157,102,.16) 0%, transparent 55%),
        linear-gradient(155deg,#ffffff 0%,#faf5ea 55%,#f5ecd9 100%);
      color:#221d16; display:flex; align-items:center; gap:40px; padding:52px 64px;
    }
    .glowline { position:absolute; left:64px; right:64px; top:0; height:3px;
      background:linear-gradient(90deg,transparent,#e4572e 30%,#f0a05a 70%,transparent); }
    .left { flex:0 0 480px; }
    .badge { display:inline-block; font-size:14px; font-weight:800; letter-spacing:.18em;
      color:#fff; background:linear-gradient(90deg,#e4572e,#f07b3f);
      border-radius:999px; padding:9px 20px; margin-bottom:20px;
      box-shadow:0 8px 20px -8px rgba(228,87,46,.6); }
    h1 { font-size:56px; line-height:1.03; font-weight:800; letter-spacing:-.02em; margin-bottom:18px; }
    h1 .hl { background:linear-gradient(90deg,#e4572e,#f0a05a); -webkit-background-clip:text; background-clip:text; color:transparent; }
    .sub { font-size:18px; line-height:1.5; color:#6f665a; max-width:440px; margin-bottom:24px; }
    .chips { display:flex; gap:10px; flex-wrap:wrap; }
    .chip { font-size:13px; font-weight:600; color:#b3401d;
      border:1px solid rgba(228,87,46,.4); background:rgba(228,87,46,.07);
      border-radius:999px; padding:7px 15px; }
    .stage { flex:1; min-width:0; height:100%; display:flex; align-items:center; justify-content:flex-end; perspective:1600px; }
    .browser {
      width:100%; max-width:820px; height:430px; display:flex; flex-direction:column;
      border-radius:16px; overflow:hidden; background:#fff;
      border:1px solid rgba(255,255,255,.6);
      box-shadow:0 40px 90px -30px rgba(80,55,20,.35), 0 0 0 1px rgba(228,87,46,.15),
                  0 24px 60px -24px rgba(228,87,46,.2);
      transform: rotateX(6deg) rotateY(-10deg); transform-origin:center;
      -webkit-box-reflect: below 14px linear-gradient(transparent 55%, rgba(60,45,20,.14));
    }
    .tabs { height:40px; background:#dee1e6; display:flex; align-items:flex-end; padding:0 12px; gap:6px; flex-shrink:0; }
    .tab { height:32px; min-width:150px; max-width:210px; border-radius:10px 10px 0 0;
      background:#c9ccd1; display:flex; align-items:center; gap:8px; padding:0 13px;
      font-size:12px; color:#3c4043; font-weight:500; }
    .tab.active { background:#fff; color:#202124; font-weight:600; }
    .tab .fav { width:14px; height:14px; border-radius:4px; background:#c89d66; flex-shrink:0; }
    .tab.new { width:32px; min-width:32px; justify-content:center; color:#5f6368; font-size:16px; background:transparent; }
    .winbtns { margin-left:auto; display:flex; gap:13px; align-items:center; padding-bottom:8px; color:#5f6368; font-size:13px; }
    .toolbar { height:48px; background:#f1f3f4; display:flex; align-items:center; gap:10px; padding:0 14px; flex-shrink:0; }
    .nav { width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; color:#5f6368; font-size:14px; }
    .address { flex:1; height:34px; border-radius:17px; background:#fff; border:1px solid #dde1e6;
      display:flex; align-items:center; gap:8px; padding:0 14px; font-size:13.5px; color:#202124; font-weight:500; }
    .lock { flex-shrink:0; }
    .exts { display:flex; align-items:center; gap:8px; }
    .ext { position:relative; width:28px; height:28px; border-radius:8px; display:flex; align-items:center; justify-content:center; background:#e8eaed; }
    .ext img { width:20px; height:20px; border-radius:5px; }
    .ext.ours { background:#f3e7cd; outline:2px solid #c89d66; box-shadow:0 0 10px rgba(200,157,102,.5); }
    .badge-dot { position:absolute; top:-5px; right:-5px; min-width:15px; height:15px; border-radius:8px;
      background:#15803d; color:#fff; font:800 10px/15px Inter,sans-serif; text-align:center; padding:0 4px; border:2px solid #f1f3f4; }
    .viewport { flex:1; min-height:0; position:relative; background:#f4f1ea; overflow:hidden; }
    .skeleton { position:absolute; inset:0; padding:22px 30px; display:flex; flex-direction:column; gap:13px; opacity:.45; }
    .sk { border-radius:10px; background:#e6e0d2; }
    .sk.hero { height:110px; }
    .sk.row { height:52px; }
    .popup { position:absolute; top:14px; right:20px; width:400px; aspect-ratio:780/520;
      background:#fff; border-radius:14px;
      box-shadow:0 24px 60px -12px rgba(0,0,0,.5), 0 5px 16px rgba(0,0,0,.22);
      border:1px solid rgba(0,0,0,.12); }
    .popup .shot { width:100%; height:100%; border-radius:13px; overflow:hidden; }
    .popup img { width:100%; height:100%; object-fit:fill; display:block; }
    .float-toast { position:absolute; left:22px; bottom:16px; z-index:5;
      display:flex; align-items:center; gap:9px;
      background:rgba(26,23,18,.92); color:#f5efe3;
      border:1px solid rgba(232,182,76,.4); border-radius:13px;
      padding:10px 15px; font-size:12.5px; font-weight:600;
      box-shadow:0 16px 36px -10px rgba(0,0,0,.5); }
    .float-toast .dot { width:9px; height:9px; border-radius:50%; background:#4ade80; box-shadow:0 0 9px #4ade80; }
    .float-toast .cnt { color:#e8b64c; font-weight:800; }
  </style></head><body>
    <div class="glowline"></div>
    <div class="left">
      <span class="badge">БЕСПЛАТНО</span>
      <h1>Заявки РКФ<br><span class="hl">под контролем</span></h1>
      <p class="sub">Статусы титулов, сертификатов и диспансеризации — без заходов в личный кабинет.</p>
      <div class="chips"><span class="chip">Без пароля</span><span class="chip">Живая история</span><span class="chip">Умный бейдж</span></div>
    </div>
    <div class="stage">
      <div class="browser">
        <div class="tabs">
          <div class="tab"><span class="fav"></span>РКФ Онлайн — Личный кабинет</div>
          <div class="tab active"><span class="fav" style="background:#8a6d3b"></span>CoursingStats — Заявки РКФ</div>
          <div class="tab new">+</div>
          <div class="winbtns"><span>—</span><span>▢</span><span>✕</span></div>
        </div>
        <div class="toolbar">
          <span class="nav">←</span><span class="nav">→</span><span class="nav">⟳</span>
          <div class="address"><svg class="lock" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#1e8e3e" stroke-width="2.5"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>rkf.online/user/documents</div>
          <div class="exts">
            <span class="ext ours"><img src="data:image/png;base64,${iconB64}" alt=""><span class="badge-dot">2</span></span>
          </div>
        </div>
        <div class="viewport">
          <div class="skeleton"><div class="sk hero"></div><div class="sk row"></div><div class="sk row"></div><div class="sk row"></div><div class="sk row"></div></div>
          <div class="popup"><div class="shot"><img src="data:image/png;base64,${imgB64}" alt=""></div></div>
          <div class="float-toast"><span class="dot"></span><span><span class="cnt">2</span> документа готовы к выдаче</span></div>
        </div>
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
    const b64 = s.src ? fs.readFileSync(path.join(SRC, s.src)).toString('base64') : '';
    await page.setContent(htmlPage({ imgB64: b64, iconB64, ...s }), { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, s.out), type: 'png' });
    console.log('saved', s.out);
  }

  // Small promo tile 440x280
  await page.setViewportSize({ width: 440, height: 280 });
  await page.setContent(promoHtml(iconB64), { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, 'promo-small-440x280.png'), type: 'png' });
  console.log('saved promo-small-440x280.png');

  // Wide promo banner 1400x560
  const wideImg = fs.readFileSync(path.join(SRC, 'popup-01-apps.png')).toString('base64');
  await page.setViewportSize({ width: 1400, height: 560 });
  await page.setContent(promoWideHtml(wideImg, iconB64), { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, 'promo-wide-1400x560.png'), type: 'png' });
  console.log('saved promo-wide-1400x560.png');
  await browser.close();
  console.log('Done ->', OUT);
}

main().catch((e) => { console.error(e); process.exit(1); });
