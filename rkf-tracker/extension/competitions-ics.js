// RFC 5545 .ics Calendar Exporter for RKF Competitions (ES Module)

function parseCompetitionDates(ev) {
  const raw = String(ev.dateRaw || '').trim();
  const rangeMatch = raw.match(/(\d{2})-(\d{2})\.(\d{2})\.(\d{4})/);
  if (rangeMatch) {
    const [, d1, d2, m, y] = rangeMatch;
    const start = `${y}${m}${d1}`;
    const endDt = new Date(Number(y), Number(m) - 1, Number(d2) + 1);
    const end = `${endDt.getFullYear()}${String(endDt.getMonth() + 1).padStart(2, '0')}${String(endDt.getDate()).padStart(2, '0')}`;
    return { start, end };
  }

  const singleMatch = raw.match(/(\d{2})\.(\d{2})\.(\d{4})/);
  if (singleMatch) {
    const [, d, m, y] = singleMatch;
    const start = `${y}${m}${d}`;
    const endDt = new Date(Number(y), Number(m) - 1, Number(d) + 1);
    const end = `${endDt.getFullYear()}${String(endDt.getMonth() + 1).padStart(2, '0')}${String(endDt.getDate()).padStart(2, '0')}`;
    return { start, end };
  }

  if (ev.date_start) {
    const clean = String(ev.date_start).replace(/-/g, '').slice(0, 8);
    if (clean.length === 8) return { start: clean, end: clean };
  }

  return null;
}

function escapeIcsText(val) {
  return String(val || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

export function buildCompetitionIcs(ev) {
  const dates = parseCompetitionDates(ev);
  if (!dates) return null;

  const title = ev.title || ev.rank || 'Соревнование РКФ';
  const discipline = ev.discipline || ev.sheetName || '';
  const summary = discipline ? `${title} (${discipline})` : title;
  const location = ev.location || ev.region || '';
  const descParts = [
    ev.club ? `Клуб: ${ev.club}` : '',
    ev.judges ? `Судьи: ${ev.judges}` : '',
    ev.reglament ? `Регламент: ${ev.reglament}` : '',
    ev.notes ? `Примечание: ${ev.notes}` : '',
    'Источник: CoursingStats (coursing-stats.ru/tracker/)'
  ].filter(Boolean);

  const uid = `rkf-${String(ev.id || Date.now()).replace(/[^a-zA-Z0-9_-]/g, '')}@coursing-stats.ru`;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CoursingStats//RKF Tracker//RU',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${dates.start}`,
    `DTEND;VALUE=DATE:${dates.end}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    location ? `LOCATION:${escapeIcsText(location)}` : '',
    `DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`,
    'END:VEVENT',
    'END:VCALENDAR'
  ].filter(Boolean).join('\r\n');
}

export function downloadCompetitionIcs(ev) {
  const ics = buildCompetitionIcs(ev);
  if (!ics) return false;

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeSlug = String(ev.id || 'event').replace(/[^a-zA-Z0-9_-]/g, '');
  a.href = url;
  a.download = `rkf-${safeSlug}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
