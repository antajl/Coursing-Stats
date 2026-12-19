import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import * as XLSX from 'xlsx';

/**
 * Daily Monitor & Ingestion Script for RKF 2027 Calendar Plan
 *
 * 1. Checks https://info.rkf.online/attachment/0a0cafba-68a6-4cfb-80f0-01407d9bff0f
 * 2. Compares SHA-256 against data/v1/calendar/2027-changelog.json
 * 3. Diffs RKF schedule against data/v1/calendar/2027.json
 * 4. Generates Telegram alert with <blockquote expandable>
 * 5. Supports --apply flag to update JSON, changelog, and rebuild indexes
 */

interface CalendarEvent2027 {
  id: number;
  year: number;
  month: string;
  date_start: string;
  date_end: string;
  title: string;
  full_title: string;
  rank_label: string;
  event_type: 'coursing' | 'racing';
  competition_kind: string;
  competition_type: string;
  host_club: string;
  region: string;
  location: string;
  results_url: string | null;
  catalog_url: string | null;
  confirmed: number;
  judges: string | null;
  has_results: boolean;
  results_file: string | null;
  result_count: number;
  participants_count: number;
  results_pdf_url: string | null;
  notes?: string | null;
  rules_url?: string | null;
  rules_file?: string | null;
  commission_status?: string | null;
  regulation_status?: string | null;
  commission_decision?: string | null;
  approval_status?: ApprovalStatus | null;
}

type ApprovalStatus = 'APPROVED' | 'PENDING' | 'DELAYED' | 'REJECTED' | 'CANCELLED';

interface CalendarChangelogEntry {
  date: string;
  version: string;
  title: string;
  summary: string;
  changes: string[];
}

interface CalendarChangelog {
  schema: string;
  season: number;
  source_url: string;
  attachment_url: string;
  last_checked_at: string;
  source_sha256: string;
  entries: CalendarChangelogEntry[];
}

interface RawRkfRow {
  dateStart: string;
  dateEnd: string;
  location: string;
  club: string;
  rank: string;
  discipline: string;
  rules?: string | null;
  notes?: string | null;
  regulation?: string | null;
  summary?: string | null;
  decision?: string | null;
  sheetName: string;
}

interface EventDiff {
  added: RawRkfRow[];
  removed: CalendarEvent2027[];
  dateChanges: Array<{ event: CalendarEvent2027; oldDate: string; newDate: string }>;
  notesChanges: Array<{ event: CalendarEvent2027; oldNotes: string | null; newNotes: string | null }>;
  locationChanges: Array<{ event: CalendarEvent2027; oldLoc: string; newLoc: string }>;
  rulesAdded: Array<{ event: CalendarEvent2027; newRules: string }>;
  statusChanges: Array<{ event: CalendarEvent2027; diffs: string[]; updates: Record<string, unknown> }>;
}

const SOURCE_URL = 'https://info.rkf.online/article/fb2b53ca-bdf2-5e35-bea2-2e973592e2d7';

export async function resolveLatestAttachmentUrl(sourceUrl: string = SOURCE_URL, year: number = 2027): Promise<string> {
  console.log(`[check-rkf-2027] Resolving latest ${year} attachment URL from ${sourceUrl}...`);
  const res = await fetch(sourceUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) CoursingStatsBot/1.0 (+https://coursing-stats.ru)',
    },
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch RKF source article: HTTP ${res.status} ${res.statusText}`);
  }

  const html = await res.text();

  // Pattern 1: header file icon title "Utility_National_{year}*.xlsx"
  const titleMatch = html.match(new RegExp(`href=["'](/attachment/[a-f0-9\\-]+)["'][^>]*title=["'][^"']*Utility_National_${year}`, 'i'));
  if (titleMatch) {
    return `https://info.rkf.online${titleMatch[1]}`;
  }

  // Pattern 2: section {year} link "Национальные сертификатные состязания"
  const secMatch = html.match(new RegExp(`<strong>${year}</strong>[\\s\\S]*?href=["'](https?:\\/\\/info\\.rkf\\.online\\/attachment\\/[a-f0-9\\-]+)["'][^>]*>Национальные сертификатные состязания`, 'i'));
  if (secMatch) {
    return secMatch[1];
  }

  // Pattern 3: any attachment right after {year} header
  const anyYearMatch = html.match(new RegExp(`<strong>${year}</strong>[\\s\\S]*?href=["'](/attachment/[a-f0-9\\-]+)["']`, 'i'));
  if (anyYearMatch) {
    return `https://info.rkf.online${anyYearMatch[1]}`;
  }

  throw new Error(`Failed to resolve ${year} schedule attachment link from RKF article.`);
}

const MONTH_NAMES: Record<string, string> = {
  '01': '01-январь',
  '02': '02-февраль',
  '03': '03-март',
  '04': '04-апрель',
  '05': '05-май',
  '06': '06-июнь',
  '07': '07-июль',
  '08': '08-август',
  '09': '09-сентябрь',
  '10': '10-октябрь',
  '11': '11-ноябрь',
  '12': '12-декабрь',
};

function parseExcelDate(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'number') {
    const date = new Date(Math.round((val - 25569) * 86400 * 1000));
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, '0');
    const d = String(date.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const str = String(val).trim();
  const dmMatch = str.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (dmMatch) {
    return `${dmMatch[3]}-${dmMatch[2].padStart(2, '0')}-${dmMatch[1].padStart(2, '0')}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  return str;
}

function normalizeText(text: string): string {
  return text.toLowerCase().replace(/ё/g, 'е').replace(/[«»"']/g, '').replace(/\s+/g, ' ').trim();
}

const STATUS_FIELD_LABELS: Record<string, string> = {
  confirmed: 'статус подтверждения',
  approval_status: 'статус согласования',
  commission_status: 'сводка комиссии',
  regulation_status: 'статус регламента',
  commission_decision: 'решение комиссии',
};

/**
 * Статус согласования. Главный сигнал — колонка «Сводка» (+ решение комиссии
 * и примечания): «Принята…» → APPROVED, «Задержана…» → DELAYED.
 * «Регламент: утвержден» сам по себе старт НЕ утверждает — это согласование
 * документа, поэтому regulation участвует только в негативных статусах.
 */
function resolveApprovalStatus(
  regulation: string | null | undefined,
  summary: string | null | undefined,
  decision: string | null | undefined,
  notes: string | null | undefined,
): ApprovalStatus {
  const allText = `${regulation ?? ''} ${summary ?? ''} ${decision ?? ''} ${notes ?? ''}`.toLowerCase();
  const approvalText = `${summary ?? ''} ${decision ?? ''} ${notes ?? ''}`.toLowerCase();
  if (allText.includes('отклон') || allText.includes('отказ')) return 'REJECTED';
  if (allText.includes('отмен')) return 'CANCELLED';
  if (allText.includes('задержан')) return 'DELAYED';
  if (
    approvalText.includes('принят') ||
    approvalText.includes('утвержден') ||
    approvalText.includes('в графике') ||
    approvalText.includes('согласован')
  ) {
    return 'APPROVED';
  }
  return 'PENDING';
}

function parseRkfWorkbook(buffer: Buffer): RawRkfRow[] {
  const wb = XLSX.read(buffer, { type: 'buffer' });
  const targetSheets = ['Курсинг борзых', 'Бега борзых', 'Бега за механической приманкой'];
  const rows: RawRkfRow[] = [];

  for (const sheetName of targetSheets) {
    const sheet = wb.Sheets[sheetName];
    if (!sheet) continue;

    const data = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1 });
    for (let r = 2; r < data.length; r++) {
      const row = data[r];
      if (!row || !Array.isArray(row) || row.length < 5) continue;

      const dateStartRaw = row[0];
      const dateEndRaw = row[1];
      const locRaw = row[2];
      const clubRaw = row[3];
      const rankRaw = row[4];
      const discRaw = row[5];
      const rulesRaw = row[9];
      const notesRaw = row[10];
      const summaryRaw = row[11];
      const decisionRaw = row[12];

      if (!dateStartRaw) continue;

      const dateStart = parseExcelDate(dateStartRaw);
      const dateEnd = parseExcelDate(dateEndRaw) || dateStart;
      const rank = String(rankRaw || '').trim();
      const disc = String(discRaw || '').trim();
      const club = String(clubRaw || '').trim();
      const location = String(locRaw || '').trim();
      const rules = rulesRaw ? String(rulesRaw).trim() : null;
      const notes = notesRaw ? String(notesRaw).trim() : null;
      const regulation = rulesRaw ? String(rulesRaw).trim() : null;
      const summary = summaryRaw && String(summaryRaw).trim() ? String(summaryRaw).trim() : null;
      const decision = decisionRaw && String(decisionRaw).trim() ? String(decisionRaw).trim() : null;

      // Filter out preliminary qualifications or training runs
      const fullRankDisc = `${rank} ${disc}`.toLowerCase();
      if (/квалификаци|тестирован|трениров/i.test(fullRankDisc)) {
        continue;
      }

      rows.push({
        dateStart,
        dateEnd,
        location,
        club,
        rank,
        discipline: disc,
        rules,
        notes: notes || null,
        regulation,
        summary,
        decision,
        sheetName,
      });
    }
  }

  return rows;
}

function sheetFamily(sheetName: string): 'coursing' | 'running' | 'bzmp' {
  if (sheetName === 'Курсинг борзых') return 'coursing';
  if (sheetName === 'Бега за механической приманкой') return 'bzmp';
  return 'running';
}

function eventFamily(e: CalendarEvent2027): 'coursing' | 'running' | 'bzmp' {
  const text = normalizeText(`${e.title} ${e.competition_type} ${e.competition_kind} ${e.rank_label}`);
  if (text.includes('курсинг')) return 'coursing';
  if (text.includes('механическ') || text.includes('бзмп')) return 'bzmp';
  return 'running';
}

const CLUB_LOC_STOPWORDS = new Set([
  'область', 'обл', 'край', 'республика', 'район', 'р-н', 'город', 'г', 'село', 'с',
  'деревня', 'д', 'поселок', 'пос', 'округ', 'г о', 'мо', 'россия', 'обл ',
]);

function contentTokens(text: string | null | undefined): Set<string> {
  return new Set(
    normalizeText(text)
      .split(' ')
      .map((t) => t.replace(/[^a-zа-я0-9-]/g, ''))
      .filter((t) => t.length >= 4 && !CLUB_LOC_STOPWORDS.has(t)),
  );
}

/** Доля общих контентных токенов от меньшего набора (0..1). */
function textSimilarity(a: string | null | undefined, b: string | null | undefined): number {
  const ta = contentTokens(a);
  const tb = contentTokens(b);
  if (ta.size === 0 || tb.size === 0) return 0;
  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter++;
  return inter / Math.min(ta.size, tb.size);
}

/** Токены ранга с нормализацией синонимов ('Чемпионат РКФ' ≡ 'ЧРКФ'). */
function rankTokens(text: string | null | undefined): Set<string> {
  const normalized = normalizeText(text)
    .replace(/чемпионат\s+ркф/g, 'чркф')
    .replace(/монопородный\s+чемпионат\s+ркф/g, 'пчркф');
  return new Set(normalized.split(' ').filter((t) => t.length > 0));
}

function eventRankTokenSets(e: CalendarEvent2027): Set<string>[] {
  const sets = [rankTokens(e.competition_kind)];
  const labelRank = (e.rank_label ?? '').split('\n')[0];
  if (labelRank) sets.push(rankTokens(labelRank));
  return sets.filter((s) => s.size > 0);
}

function computeDiff(currentEvents: CalendarEvent2027[], rkfRows: RawRkfRow[]): EventDiff {
  const diff: EventDiff = {
    added: [],
    removed: [],
    dateChanges: [],
    notesChanges: [],
    locationChanges: [],
    rulesAdded: [],
    statusChanges: [],
  };

  const matchedEventIds = new Set<number>();

  for (const row of rkfRows) {
    const rowRank = rankTokens(row.rank);
    const rowFamily = sheetFamily(row.sheetName);

    // Кандидаты: то же семейство дисциплин и эквивалентный ранг.
    // «ЧРКФ» — один ранг для курсинга/БЗМП/бегов, поэтому дисциплина обязательна,
    // иначе строки разных дисциплин воруют чужие события.
    const candidates = currentEvents.filter((e) => {
      if (matchedEventIds.has(e.id) || eventFamily(e) !== rowFamily) return false;
      if (rowRank.size === 0) return true;
      // Токены ранга строки должны входить в токены ранга события
      // ('Чемпионат РКФ (Ярославль)' ⊃ 'ЧРКФ'), но не наоборот:
      // generic 'ПЧРКФ' не перехватывает 'ПЧРКФ — басенджи'.
      return eventRankTokenSets(e).some((k) => [...rowRank].every((t) => k.has(t)));
    });

    // Правило merge: пересечение дат + та же дисциплина + эквивалентный ранг +
    // похожая локация. Клуб — только тай-брейк (имена в файле и архиве разные).
    const rowEnd = row.dateEnd || row.dateStart;
    let best: { e: CalendarEvent2027; score: number } | null = null;
    let tie = false;
    for (const e of candidates) {
      const eEnd = e.date_end || e.date_start;
      const overlap = e.date_start <= rowEnd && row.dateStart <= eEnd;
      const clubSim = textSimilarity(e.host_club, row.club);
      const locSim = textSimilarity(e.location || e.region, row.location);
      let score = 0;
      if (overlap) score += 4;
      if (locSim >= 0.5) score += 3;
      else if (locSim >= 0.3) score += 1;
      if (clubSim >= 0.5) score += 2;
      const ok = (overlap && locSim >= 0.4) || (!overlap && clubSim >= 0.65 && locSim >= 0.5);
      if (!ok) continue;
      if (!best || score > best.score) {
        best = { e, score };
        tie = false;
      } else if (score === best.score) {
        tie = true;
      }
    }
    const matched = best && !tie ? best.e : undefined;

    if (!matched) {
      diff.added.push(row);
      continue;
    }

    matchedEventIds.add(matched.id);

    // Check date change (treating null date_end as equal to date_start)
    const currentEnd = matched.date_end || matched.date_start;
    const newEnd = row.dateEnd || row.dateStart;
    if (matched.date_start !== row.dateStart || currentEnd !== newEnd) {
      diff.dateChanges.push({
        event: matched,
        oldDate: `${matched.date_start} — ${currentEnd}`,
        newDate: `${row.dateStart} — ${newEnd}`,
      });
    }

    // Check notes change (e.g. commission review status)
    const oldNotes = matched.notes ? matched.notes.trim() : null;
    const newNotes = row.notes ? row.notes.trim() : null;
    if (oldNotes !== newNotes) {
      diff.notesChanges.push({
        event: matched,
        oldNotes,
        newNotes,
      });
    }

    // Check location change
    if (row.location && normalizeText(matched.location) !== normalizeText(row.location)) {
      diff.locationChanges.push({
        event: matched,
        oldLoc: matched.location,
        newLoc: row.location,
      });
    }

    // Check rules added
    if (row.rules && !matched.rules_url && !matched.rules_file) {
      diff.rulesAdded.push({
        event: matched,
        newRules: row.rules,
      });
    }

    // Commission/regulation status fields (cols 9, 11, 12 + derived confirmed)
    const approvalStatus = resolveApprovalStatus(row.regulation, row.summary, row.decision, row.notes);
    const statusUpdates: Record<string, unknown> = {
      approval_status: approvalStatus,
      commission_status: row.summary || null,
      regulation_status: row.regulation || null,
      commission_decision: row.decision || null,
      confirmed: approvalStatus === 'APPROVED' ? 1 : 0,
    };
    const diffs: string[] = [];
    for (const [key, next] of Object.entries(statusUpdates)) {
      const prev = (matched as unknown as Record<string, unknown>)[key] ?? null;
      if (String(prev ?? '') !== String(next ?? '')) {
        diffs.push(`${STATUS_FIELD_LABELS[key] ?? key}: ${prev ?? '∅'} -> ${next ?? '∅'}`);
      }
    }
    if (diffs.length > 0) {
      diff.statusChanges.push({ event: matched, diffs, updates: statusUpdates });
    }
  }

  // Events in current 2027.json not matched in RKF
  for (const e of currentEvents) {
    if (!matchedEventIds.has(e.id)) {
      diff.removed.push(e);
    }
  }

  return diff;
}

function hasAnyChanges(diff: EventDiff): boolean {
  return (
    diff.added.length > 0 ||
    diff.removed.length > 0 ||
    diff.dateChanges.length > 0 ||
    diff.notesChanges.length > 0 ||
    diff.locationChanges.length > 0 ||
    diff.rulesAdded.length > 0 ||
    diff.statusChanges.length > 0
  );
}

function formatTelegramAlert(diff: EventDiff, totalRows: number, year: number): string {
  const parts: string[] = [];
  parts.push(`<b>Обновление календарного плана РКФ ${year}</b>\n`);
  parts.push(`В официальном файле РКФ обнаружены изменения (всего стартов в плане: <b>${totalRows}</b>):`);

  const summaryItems: string[] = [];
  if (diff.added.length > 0) summaryItems.push(`• Новых стартов: <b>${diff.added.length}</b>`);
  if (diff.removed.length > 0) summaryItems.push(`• Отменено / удалено: <b>${diff.removed.length}</b>`);
  if (diff.dateChanges.length > 0) summaryItems.push(`• Перенос дат: <b>${diff.dateChanges.length}</b>`);
  if (diff.notesChanges.length > 0) summaryItems.push(`• Изменение статуса комиссии: <b>${diff.notesChanges.length}</b>`);
  if (diff.locationChanges.length > 0) summaryItems.push(`• Изменение места: <b>${diff.locationChanges.length}</b>`);
  if (diff.rulesAdded.length > 0) summaryItems.push(`• Опубликован регламент: <b>${diff.rulesAdded.length}</b>`);
  if (diff.statusChanges.length > 0) summaryItems.push(`• Изменение статусов комиссии: <b>${diff.statusChanges.length}</b>`);

  parts.push(summaryItems.join('\n'));
  parts.push('\n<blockquote expandable>');

  for (const a of diff.added) {
    parts.push(`[+] <b>${a.dateStart}</b>: ${a.rank} (${a.discipline}) — ${a.club} (${a.location})`);
  }
  for (const r of diff.removed) {
    parts.push(`[-] <b>${r.date_start}</b>: ${r.title} — ${r.host_club}`);
  }
  for (const d of diff.dateChanges) {
    parts.push(`[ДАТА] <b>${d.event.title}</b>: ${d.oldDate} -> <b>${d.newDate}</b>`);
  }
  for (const n of diff.notesChanges) {
    const oldStatus = n.oldNotes || 'утверждено';
    const newStatus = n.newNotes || 'утверждено';
    parts.push(`[СТАТУС] <b>${n.event.title}</b>: «${oldStatus}» -> <b>«${newStatus}»</b>`);
  }
  for (const l of diff.locationChanges) {
    parts.push(`[МЕСТО] <b>${l.event.title}</b>: ${l.oldLoc} -> <b>${l.newLoc}</b>`);
  }
  for (const ru of diff.rulesAdded) {
    parts.push(`[РЕГЛАМЕНТ] <b>${ru.event.title}</b>: прикреплен регламент`);
  }
  for (const sc of diff.statusChanges.slice(0, 30)) {
    parts.push(`[СТАТУС] <b>${sc.event.title}</b>: ${sc.diffs.join('; ')}`);
  }
  if (diff.statusChanges.length > 30) {
    parts.push(`…и ещё ${diff.statusChanges.length - 30} событий со сменой статуса`);
  }

  parts.push('</blockquote>\n');
  parts.push(`Для применения запустите: <code>yarn check-rkf-2027 --apply</code>`);
  return parts.join('\n');
}

async function sendTelegramMessage(token: string, chatId: string, text: string): Promise<boolean> {
  try {
    const url = `https://api.telegram.org/bot${token}/sendMessage`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      console.error(`[check-rkf-2027] Telegram sendMessage failed (${res.status}):`, errText);
      return false;
    }
    console.log('[check-rkf-2027] Telegram alert successfully sent to admin.');
    return true;
  } catch (err) {
    console.error('[check-rkf-2027] Failed to send Telegram alert:', err);
    return false;
  }
}

async function main() {
  const isForce = process.argv.includes('--force');
  const isApply = process.argv.includes('--apply');
  const enrichOnly = process.argv.includes('--enrich-only') || process.argv.includes('--merge');
  const yearArg = process.argv.find((a) => a.startsWith('--year='))?.split('=')[1]
    ?? (process.argv.includes('--year') ? process.argv[process.argv.indexOf('--year') + 1] : undefined);
  const YEAR = yearArg ? Number(yearArg) : 2027;
  if (!Number.isInteger(YEAR) || YEAR < 2000 || YEAR > 2100) {
    throw new Error(`Invalid --year value: ${yearArg}`);
  }

  const changelogPath = path.join(process.cwd(), `data/v1/calendar/${YEAR}-changelog.json`);
  const calendarPath = path.join(process.cwd(), `data/v1/calendar/${YEAR}.json`);
  const frontendChangelogPath = path.join(process.cwd(), `frontend/public/data/v1/calendar/${YEAR}-changelog.json`);
  const frontendCalendarPath = path.join(process.cwd(), `frontend/public/data/v1/calendar/${YEAR}.json`);

  if (!fs.existsSync(calendarPath)) {
    throw new Error(`Required calendar file not found: ${calendarPath}`);
  }
  if (!fs.existsSync(changelogPath)) {
    const skeleton: CalendarChangelog = {
      schema: 'coursing-stats/calendar-changelog-v1',
      season: YEAR,
      source_url: SOURCE_URL,
      attachment_url: '',
      last_checked_at: '',
      source_sha256: '',
      entries: [],
    };
    fs.writeFileSync(changelogPath, JSON.stringify(skeleton, null, 2), 'utf-8');
    console.log(`[check-rkf-2027] Created missing changelog: ${changelogPath}`);
  }

  const changelog: CalendarChangelog = JSON.parse(fs.readFileSync(changelogPath, 'utf-8'));
  const calendarData: { events: CalendarEvent2027[] } = JSON.parse(fs.readFileSync(calendarPath, 'utf-8'));

  const attachmentUrl = await resolveLatestAttachmentUrl(SOURCE_URL, YEAR);
  console.log(`[check-rkf-2027] Fetching RKF attachment: ${attachmentUrl}`);
  const res = await fetch(attachmentUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) CoursingStatsBot/1.0 (+https://coursing-stats.ru)',
    },
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch RKF attachment: HTTP ${res.status} ${res.statusText}`);
  }

  const arrayBuf = await res.arrayBuffer();
  const buffer = Buffer.from(arrayBuf);
  const currentSha256 = crypto.createHash('sha256').update(buffer).digest('hex');

  console.log(`[check-rkf-2027] Attachment downloaded (${buffer.length} bytes). SHA-256: ${currentSha256}`);
  console.log(`[check-rkf-2027] Previous known SHA-256: ${changelog.source_sha256}`);

  const shaChanged = currentSha256 !== changelog.source_sha256;
  if (!shaChanged && !isForce) {
    console.log('[check-rkf-2027] Attachment SHA-256 unchanged. Plan is up-to-date.');
    return;
  }

  const rawRows = parseRkfWorkbook(buffer);
  console.log(`[check-rkf-2027] Parsed ${rawRows.length} competition rows from RKF workbook.`);

  const diff = computeDiff(calendarData.events, rawRows);
  if (enrichOnly) {
    // Прошлые годы: национальный файл — подмножество календаря.
    // Добавляем недостающие события плана и обновляем статусы комиссии,
    // но НИКОГДА не удаляем и не перезаписываем существующие события
    // (они могут содержать данные архива результатов).
    diff.removed.length = 0;
    diff.dateChanges.length = 0;
    diff.notesChanges.length = 0;
    diff.locationChanges.length = 0;
    diff.rulesAdded.length = 0;
  }
  const hasDiffs = hasAnyChanges(diff);

  if (!hasDiffs) {
    console.log('[check-rkf-2027] No semantic differences found in competition rows.');
    if (shaChanged) {
      changelog.attachment_url = attachmentUrl;
      changelog.source_sha256 = currentSha256;
      changelog.last_checked_at = new Date().toISOString();
      fs.writeFileSync(changelogPath, JSON.stringify(changelog, null, 2), 'utf-8');
      if (fs.existsSync(frontendChangelogPath)) {
        fs.writeFileSync(frontendChangelogPath, JSON.stringify(changelog, null, 2), 'utf-8');
      }
      console.log('[check-rkf-2027] Updated source_sha256 and last_checked_at timestamp.');
    }
    return;
  }

  console.log(`[check-rkf-2027] Found differences in ${YEAR} calendar:`);
  console.log(`  Added: ${diff.added.length}`);
  console.log(`  Removed: ${diff.removed.length}`);
  console.log(`  Date changes: ${diff.dateChanges.length}`);
  console.log(`  Notes/Status changes: ${diff.notesChanges.length}`);
  console.log(`  Location changes: ${diff.locationChanges.length}`);
  console.log(`  Rules added: ${diff.rulesAdded.length}`);
  console.log(`  Commission status changes: ${diff.statusChanges.length}`);

  const tgMessage = formatTelegramAlert(diff, rawRows.length, YEAR);
  console.log('\n--- Telegram Alert Preview ---');
  console.log(tgMessage);
  console.log('------------------------------\n');

  // Send to Telegram if credentials available
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const adminChatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (botToken && adminChatId) {
    await sendTelegramMessage(botToken, adminChatId, tgMessage);
  } else {
    console.log('[check-rkf-2027] TELEGRAM_BOT_TOKEN or TELEGRAM_ADMIN_CHAT_ID not configured; skipped Telegram notification.');
  }

  if (isApply) {
    console.log('[check-rkf-2027] Applying changes (--apply flag set)...');

    // Apply notes changes
    for (const nc of diff.notesChanges) {
      nc.event.notes = nc.newNotes;
    }
    // Apply date changes
    for (const dc of diff.dateChanges) {
      const [start, end] = dc.newDate.split(' — ');
      dc.event.date_start = start;
      dc.event.date_end = end || start;
      const m = start.split('-')[1];
      if (m && MONTH_NAMES[m]) {
        dc.event.month = MONTH_NAMES[m];
      }
    }
    // Apply location changes
    for (const lc of diff.locationChanges) {
      lc.event.location = lc.newLoc;
    }
    // Apply rules added
    for (const ra of diff.rulesAdded) {
      ra.event.rules_file = ra.newRules;
    }
    // Apply commission/regulation status updates
    for (const sc of diff.statusChanges) {
      Object.assign(sc.event, sc.updates);
    }
    // Remove events dropped from the official RKF plan
    if (diff.removed.length > 0) {
      const removedIds = new Set(diff.removed.map((e) => e.id));
      calendarData.events = calendarData.events.filter((e) => !removedIds.has(e.id));
    }

    // Add new events with incremental IDs
    let maxId = Math.max(...calendarData.events.map((e) => e.id), 1400);
    for (const added of diff.added) {
      maxId++;
      const isCoursing = added.sheetName === 'Курсинг борзых';
      const m = added.dateStart.split('-')[1] || '01';
      const newEvent: CalendarEvent2027 = {
        id: maxId,
        year: YEAR,
        month: MONTH_NAMES[m] || '01-январь',
        date_start: added.dateStart,
        date_end: added.dateEnd,
        title: `${added.rank} по ${added.discipline} (${added.location})`,
        full_title: `${added.rank} по ${added.discipline} (${added.location}) — ${added.club}`,
        rank_label: `${added.rank}\n(${added.sheetName})`,
        event_type: isCoursing ? 'coursing' : 'racing',
        competition_kind: added.rank,
        competition_type: added.sheetName,
        host_club: added.club,
        region: added.location,
        location: added.location,
        results_url: null,
        catalog_url: null,
        confirmed: resolveApprovalStatus(added.regulation, added.summary, added.decision, added.notes) === 'APPROVED' ? 1 : 0,
        approval_status: resolveApprovalStatus(added.regulation, added.summary, added.decision, added.notes),
        commission_status: added.summary || null,
        regulation_status: added.regulation || null,
        commission_decision: added.decision || null,
        judges: null,
        has_results: false,
        results_file: null,
        result_count: 0,
        participants_count: 0,
        results_pdf_url: null,
        notes: added.notes || null,
        rules_file: added.rules || null,
        rules_url: null,
      };
      calendarData.events.push(newEvent);
    }

    // Sort events chronologically
    calendarData.events.sort((a, b) => a.date_start.localeCompare(b.date_start));

    // Update changelog
    const todayIso = new Date().toISOString().split('T')[0];
    const prevVersionNum = parseFloat(changelog.entries[0]?.version || '1.0');
    const newVersion = (prevVersionNum + 0.1).toFixed(1);

    const changeList: string[] = [];
    if (diff.added.length > 0) changeList.push(`Добавлено ${diff.added.length} новых состязаний`);
    if (diff.removed.length > 0) changeList.push(`Удалено ${diff.removed.length} состязаний`);
    if (diff.dateChanges.length > 0) changeList.push(`Обновлены даты проведения для ${diff.dateChanges.length} состязаний`);
    if (diff.notesChanges.length > 0) changeList.push(`Обновлен статус согласования комиссии для ${diff.notesChanges.length} состязаний`);
    if (diff.locationChanges.length > 0) changeList.push(`Уточнены локации для ${diff.locationChanges.length} состязаний`);
    if (diff.rulesAdded.length > 0) changeList.push(`Прикреплены регламенты для ${diff.rulesAdded.length} состязаний`);
    if (diff.statusChanges.length > 0) changeList.push(`Обновлены статусы комиссии для ${diff.statusChanges.length} состязаний`);

    changelog.entries.unshift({
      date: todayIso,
      version: newVersion,
      title: `Обновление утвержденного плана РКФ ${YEAR} (${todayIso})`,
      summary: `Синхронизация с официальным реестром РКФ. Изменений: ${changeList.length}.`,
      changes: changeList,
    });

    changelog.attachment_url = attachmentUrl;
    changelog.source_sha256 = currentSha256;
    changelog.last_checked_at = new Date().toISOString();

    // Write back files
    fs.writeFileSync(calendarPath, JSON.stringify(calendarData, null, 2), 'utf-8');
    fs.writeFileSync(changelogPath, JSON.stringify(changelog, null, 2), 'utf-8');
    if (fs.existsSync(frontendCalendarPath)) {
      fs.writeFileSync(frontendCalendarPath, JSON.stringify(calendarData, null, 2), 'utf-8');
    }
    if (fs.existsSync(frontendChangelogPath)) {
      fs.writeFileSync(frontendChangelogPath, JSON.stringify(changelog, null, 2), 'utf-8');
    }

    console.log(`[check-rkf-2027] Successfully applied updates (revision ${newVersion}).`);
  }
}

main().catch((err) => {
  console.error('[check-rkf-2027] Fatal error:', err);
  process.exit(1);
});
