// Static privacy policy page for Chrome Web Store compliance.
// Served without JS so store reviewers and crawlers see real content with HTTP 200.

const PRIVACY_HTML = `<!doctype html>
<html lang="ru">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Политика конфиденциальности — CoursingStats • Заявки РКФ</title>
<meta name="description" content="Политика конфиденциальности браузерного расширения «CoursingStats • Заявки РКФ» и веб-интерфейса CoursingStats." />
<style>
  :root {
    --cream: #faf6ef;
    --paper: #fffdf8;
    --ink: #2b2620;
    --muted: #6f665a;
    --line: #e8ddc9;
    --camel: #8a6d3b;
    --camel-dark: #5f4a26;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: Georgia, 'Times New Roman', serif;
    background: var(--cream);
    color: var(--ink);
    line-height: 1.65;
  }
  main {
    max-width: 46rem;
    margin: 0 auto;
    padding: 2.5rem 1.25rem 4rem;
  }
  .badge {
    display: inline-block;
    padding: 0.25rem 0.75rem;
    border-radius: 999px;
    background: #f1e7d3;
    border: 1px solid #dcc9a3;
    color: var(--camel-dark);
    font-family: -apple-system, 'Segoe UI', sans-serif;
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.02em;
  }
  h1 {
    font-size: 1.6rem;
    margin: 0.75rem 0 0.5rem;
  }
  h2 {
    font-size: 1.05rem;
    margin: 0 0 0.4rem;
  }
  p, li { font-size: 0.95rem; }
  .lead { color: var(--muted); font-size: 0.9rem; }
  .card {
    background: var(--paper);
    border: 1px solid var(--line);
    border-radius: 1rem;
    padding: 1.75rem;
    margin-top: 1.5rem;
    box-shadow: 0 1px 2px rgba(60, 45, 20, 0.05);
  }
  section + section { margin-top: 1.75rem; padding-top: 1.5rem; border-top: 1px solid var(--line); }
  code {
    font-family: ui-monospace, Consolas, monospace;
    font-size: 0.85em;
    background: #f3ecdc;
    padding: 0.1em 0.35em;
    border-radius: 0.3rem;
  }
  ul { padding-left: 1.4rem; margin: 0.4rem 0 0; }
  li { margin-bottom: 0.35rem; }
  .foot {
    margin-top: 1.75rem;
    padding-top: 1.25rem;
    border-top: 1px solid var(--line);
    font-size: 0.8rem;
    color: var(--muted);
  }
  a { color: var(--camel); }
  .meta {
    font-family: -apple-system, 'Segoe UI', sans-serif;
    font-size: 0.72rem;
    color: var(--muted);
  }
</style>
</head>
<body>
<main>
  <span class="meta">Редакция от 18.12.2026</span>
  <div class="card">
    <span class="badge">Privacy Policy &bull; Chrome Web Store</span>
    <h1>Политика конфиденциальности расширения «CoursingStats &bull; Заявки РКФ»</h1>
    <p class="lead">
      Настоящая политика описывает порядок обработки данных браузерным расширением
      «CoursingStats &bull; Заявки РКФ» и сопутствующим веб-интерфейсом на домене
      coursing-stats.ru. Расширение является неофициальным инструментом проекта
      CoursingStats и не аффилировано с РКФ.
    </p>

    <section>
      <h2>1. Какие данные используются</h2>
      <p>
        Для отображения статусов заявок и документов расширение считывает токен текущей
        авторизованной сессии (<code>apikey</code>) и публичный идентификатор профиля
        пользователя непосредственно из <code>localStorage</code> открытой вкладки
        <code>rkf.online</code>. Логин и пароль от личного кабинета РКФ Онлайн
        расширением не запрашиваются и не сохраняются.
      </p>
    </section>

    <section>
      <h2>2. Где хранятся данные</h2>
      <p>
        Токен сессии, кэш списка заявок, история смены статусов и пользовательские
        настройки хранятся исключительно локально в браузере пользователя (в
        <code>chrome.storage.local</code>). Передача токена на серверную инфраструктуру
        CoursingStats (Cloudflare Workers KV с шифрованием AES-GCM) происходит только по
        прямому нажатию кнопки «Подключить Telegram-бота» для активации уведомлений.
      </p>
    </section>

    <section>
      <h2>3. Сетевые запросы и передача третьим лицам</h2>
      <p>
        Расширение не содержит трекеров рекламы, сторонней аналитики и не продаёт, не
        передаёт и не раскрывает данные пользователей третьим лицам. Сетевые обращения
        выполняются строго к официальному API <code>rkf.online</code> (для получения
        статусов ваших заявок) и к сервисам <code>coursing-stats.ru</code> (для
        синхронизации графика состязаний РКФ и авторизации в Telegram-боте по запросу).
      </p>
    </section>

    <section>
      <h2>4. Используемые разрешения браузера</h2>
      <ul>
        <li><code>storage</code> — локальное хранение кэша заявок, истории статусов и настроек уведомлений.</li>
        <li><code>alarms</code> и <code>notifications</code> — периодическая фоновая проверка изменений статусов и показ системных уведомлений о готовности дипломов.</li>
        <li><code>tabs</code> и <code>scripting</code> — однократное обнаружение уже открытой вкладки <code>rkf.online</code> для бесшовной авторизации без повторного ввода пароля.</li>
      </ul>
    </section>

    <div class="foot">
      Вы можете в любой момент очистить все сохранённые данные через кнопку «Выйти из
      профиля» в настройках расширения или удалив расширение из браузера. По вопросам
      конфиденциальности обращайтесь через
      <a href="https://t.me/coursing_stats_bot" rel="noopener noreferrer">@coursing_stats_bot</a>.
    </div>
  </div>
</main>
</body>
</html>`;

export function privacyPageResponse(): Response {
  return new Response(PRIVACY_HTML, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=3600',
    },
  });
}
