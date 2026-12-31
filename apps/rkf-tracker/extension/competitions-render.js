// RKF Competitions List Renderer (Unified Table + Spoiler, matching Web Tracker)

const MONTH_SHORT = ['ЯНВ', 'ФЕВ', 'МАР', 'АПР', 'МАЙ', 'ИЮН', 'ИЮЛ', 'АВГ', 'СЕН', 'ОКТ', 'НОЯ', 'ДЕК'];

const EVENT_LINK_MAP = {
  ev_15cgms: 2026003, ev_td6lum: 1300, ev_amzre: 1301, ev_5c2n7: 1302,
  ev_svlj07: 1303, ev_4h5z4l: 1304, ev_g7da21: 1305, ev_l9qhz: 1310,
  ev_lds8ed: 1311, ev_mzwbyq: 1312, ev_4x1xye: 1313, ev_is4ldm: 1317,
  ev_qu374a: 2026001, ev_1x75ga: 1550, ev_b76v6g: 2026002, ev_47z3pe: 2022002,
  ev_elkduj: 2022003, ev_gsoenj: 2022004
};

export function getCompetitionEventId(id) {
  return id ? (EVENT_LINK_MAP[id] || null) : null;
}

export function getCompetitionStatus(ev) {
  const st = (ev.status || ev.approval_status || '').toUpperCase();
  if (st === 'DELAYED') return { key: 'delayed', label: 'Задержано', badgeClass: 'status-delayed' };
  if (st === 'APPROVED' || ev.confirmed === 1) return { key: 'approved', label: 'Утверждено', badgeClass: 'status-approved' };
  if (st === 'PENDING') return { key: 'pending', label: 'На согласовании', badgeClass: 'status-pending' };
  if (st === 'REJECTED') return { key: 'rejected', label: 'Отклонено', badgeClass: 'status-rejected' };

  const sum = (ev.summary || '').toLowerCase();
  const reg = (ev.reglament || '').toLowerCase();
  const notes = (ev.notes || '').toLowerCase();
  if (sum.includes('задержано') || reg.includes('опоздан') || notes.includes('задержан')) {
    return { key: 'delayed', label: 'Задержано', badgeClass: 'status-delayed' };
  }
  if (reg.includes('утвержден')) return { key: 'approved', label: 'Утверждено', badgeClass: 'status-approved' };
  return { key: 'pending', label: 'На согласовании', badgeClass: 'status-pending' };
}

export function renderCompetitionsList(container, events, trackedIds, onToggleTrack, onExportIcs) {
  if (!container) return;
  if (events.length === 0) {
    container.innerHTML = `
      <div class="comp-empty-state">
        <div class="comp-empty-title">Мероприятия не найдены</div>
        <div class="comp-empty-desc">Попробуйте изменить поисковый запрос, дисциплину или статус.</div>
      </div>
    `;
    return;
  }

  container.innerHTML = events.map((ev, idx) => createEventRowHtml(ev, idx, trackedIds)).join('');
  attachEventHandlers(container, events, onToggleTrack, onExportIcs);
}

function formatDateParts(raw) {
  const s = String(raw || '').trim();
  const range = s.match(/(\d{1,2})\s*[-–]\s*(\d{1,2})\.(\d{2})/);
  if (range) {
    const mIdx = parseInt(range[3], 10) - 1;
    return { dayLine: `${range[1]}–${range[2]}`, monthLine: MONTH_SHORT[mIdx] || range[3] };
  }
  const single = s.match(/(\d{1,2})\.(\d{2})/);
  if (single) {
    const mIdx = parseInt(single[2], 10) - 1;
    return { dayLine: single[1], monthLine: MONTH_SHORT[mIdx] || single[2] };
  }
  return { dayLine: s.slice(0, 5) || '—', monthLine: '' };
}

function createEventRowHtml(ev, idx, trackedIds) {
  const statusInfo = getCompetitionStatus(ev);
  const isTracked = trackedIds.has(String(ev.id));
  const dateRaw = ev.dateRaw || formatDates(ev.date_start, ev.date_end);
  const { dayLine, monthLine } = formatDateParts(dateRaw);

  const rank = ev.rank || ev.competition_kind || '';
  const location = ev.location || ev.region || 'Локация уточняется';
  const club = ev.club || ev.host_club || 'Организатор уточняется';
  const eventId = ev.site_event_id || getCompetitionEventId(ev.id);

  const protocolBadge = eventId
    ? `<a href="https://coursing-stats.ru/event/${encodeURIComponent(String(eventId))}/" target="_blank" rel="noreferrer" class="comp-title-protocol-badge" title="Открыть протокол на сайте">
         <span>Протокол</span>
         <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
       </a>`
    : '';

  const notePill = ev.notes
    ? `<span class="comp-note-pill" title="Примечание: ${escapeHtml(ev.notes)}">${escapeHtml(ev.notes)}</span>`
    : '';

  const reglament = ev.reglament || ev.rules_file || '';
  const details = [];
  if (club) details.push(['Клуб', club]);
  if (ev.judges) details.push(['Судьи', ev.judges]);
  if (reglament) details.push(['Регламент', reglament]);
  if (ev.summary) details.push(['Заявка', ev.summary]);
  if (ev.decision) details.push(['Решение', ev.decision]);
  if (ev.notes) details.push(['Примечание', ev.notes]);

  const hasDetails = details.length > 0;
  const safeId = escapeHtml(String(ev.id || ''));
  const trackBtnClass = isTracked ? 'btn-track active' : 'btn-track';
  const trackTitle = isTracked ? 'Отслеживается (нажмите для отмены)' : 'Отслеживать состязание';

  return `
    <article class="comp-row" data-event-id="${safeId}" data-row-index="${idx}">
      <div class="comp-row-main${hasDetails ? ' is-expandable' : ''}" data-event-id="${safeId}" data-row-index="${idx}">
        <div class="comp-cal-box" title="${escapeHtml(dateRaw)}">
          <span class="comp-cal-day">${escapeHtml(dayLine)}</span>
          ${monthLine ? `<span class="comp-cal-month">${escapeHtml(monthLine)}</span>` : ''}
        </div>

        <div class="comp-center">
          <div class="comp-line-top">
            <span class="comp-city">${escapeHtml(rank || 'Соревнование РКФ')}</span>
            ${protocolBadge}
            ${notePill}
          </div>
          <div class="comp-club">${escapeHtml(location)}</div>
        </div>

        <div class="comp-head-right">
          <div class="comp-status-row ${statusInfo.badgeClass}">
            <span class="comp-status-dot"></span>
            <span class="comp-status-text">${statusInfo.label}</span>
          </div>
          <button class="btn-ics" data-row-index="${idx}" data-event-id="${safeId}" title="Добавить в календарь (.ics)" aria-label="Добавить в календарь">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
            </svg>
          </button>
          <button class="${trackBtnClass}" data-row-index="${idx}" data-event-id="${safeId}" title="${trackTitle}" aria-label="Отслеживать">
            <svg class="bell-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
          </button>
          ${hasDetails ? '<svg class="comp-chevron" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polyline points="6 9 12 15 18 9"/></svg>' : ''}
        </div>
      </div>
      ${hasDetails ? `
        <div class="comp-spoiler" style="display: none;">
          ${details.map(([lbl, val]) => `<div class="comp-sp-row"><span class="comp-sp-lbl">${lbl}</span><span class="comp-sp-val">${escapeHtml(val)}</span></div>`).join('')}
        </div>
      ` : ''}
    </article>
  `;
}

function attachEventHandlers(container, events, onToggleTrack, onExportIcs) {
  container.querySelectorAll('.comp-row-main.is-expandable').forEach((rowMain) => {
    rowMain.addEventListener('click', (e) => {
      if (e.target.closest('button, a')) return;
      const row = rowMain.closest('.comp-row');
      const spoiler = row?.querySelector('.comp-spoiler');
      if (!spoiler || !row) return;
      const isOpen = spoiler.style.display !== 'none';
      spoiler.style.display = isOpen ? 'none' : 'grid';
      row.classList.toggle('is-open', !isOpen);
    });
  });

  container.querySelectorAll('.btn-track').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const eventId = btn.getAttribute('data-event-id');
      if (eventId && onToggleTrack) onToggleTrack(eventId, btn);
    });
  });

  container.querySelectorAll('.btn-ics').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = Number(btn.getAttribute('data-row-index'));
      const ev = Number.isInteger(idx) ? events[idx] : null;
      if (ev && onExportIcs) onExportIcs(ev);
    });
  });
}

function formatDates(start, end) {
  if (!start) return 'Дата уточняется';
  const s = start.split('-');
  const formattedStart = `${s[2]}.${s[1]}.${s[0]}`;
  if (!end || end === start) return formattedStart;
  const e = end.split('-');
  return `${s[2]}.${s[1]} – ${e[2]}.${e[1]}.${e[0]}`;
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
