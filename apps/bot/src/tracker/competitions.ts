import type { KVNamespace } from '../handlers/context';
import { escapeHtml } from '../handlers/utils/helpers';
import competitionsData from './competitions-2026.json';
import type { CompetitionSubscription } from './types';

export interface TrackerCompetitionEvent {
  id: string;
  dateRaw: string;
  discipline: string;
  rank: string;
  location: string;
  club: string;
  status: 'APPROVED' | 'PENDING' | 'DELAYED' | string;
  reglament?: string;
  summary?: string;
  decision?: string;
  judges?: string;
  notes?: string;
}

export const STATUS_RUSSIAN: Record<string, string> = {
  APPROVED: 'Утверждено',
  PENDING: 'На согласовании',
  DELAYED: 'Задерживается',
  CANCELLED: 'Отменено',
};

const CALENDAR_KV_KEY = 'calendar:2026:v1';
const ALL_EVENTS = (Array.isArray(competitionsData) ? competitionsData : []) as TrackerCompetitionEvent[];

export function getTrackerCompetitions(): TrackerCompetitionEvent[] {
  return ALL_EVENTS;
}

function is2026CalendarSnapshot(events: unknown): events is TrackerCompetitionEvent[] {
  if (!Array.isArray(events) || events.length === 0) return false;
  let y2026 = 0;
  let other = 0;
  for (const ev of events) {
    const m = String((ev as TrackerCompetitionEvent)?.dateRaw || '').match(/\b(20\d{2})\b/);
    if (!m) continue;
    if (Number(m[1]) === 2026) y2026++;
    else other++;
  }
  return y2026 > 0 && y2026 >= other;
}

export async function getLiveTrackerCompetitionsMeta(kv?: KVNamespace): Promise<{
  events: TrackerCompetitionEvent[];
  updatedAt: string | null;
  source: 'kv' | 'static';
}> {
  if (kv) {
    try {
      const raw = await kv.get(CALENDAR_KV_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { events?: unknown; updatedAt?: string };
        if (is2026CalendarSnapshot(parsed?.events)) {
          return {
            events: parsed.events,
            updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
            source: 'kv',
          };
        }
      }
    } catch {
      // Fallback to static snapshot
    }
  }
  return { events: ALL_EVENTS, updatedAt: null, source: 'static' };
}

export async function getLiveTrackerCompetitions(kv?: KVNamespace): Promise<TrackerCompetitionEvent[]> {
  return (await getLiveTrackerCompetitionsMeta(kv)).events;
}

export function findTrackerCompetitionById(
  id: string,
  events: TrackerCompetitionEvent[] = ALL_EVENTS,
): TrackerCompetitionEvent | undefined {
  return events.find((e) => e.id === id);
}

export function getTrackerDisciplineCounts(events: TrackerCompetitionEvent[] = ALL_EVENTS) {
  let coursing = 0;
  let racing = 0;
  let bzmp = 0;
  let approved = 0;
  let pending = 0;
  let delayed = 0;

  for (const ev of events) {
    const d = (ev.discipline || '').toLowerCase();
    if (d.includes('курсинг')) coursing++;
    else if (d.includes('приманк') || d.includes('бзмп')) bzmp++;
    else if (d.includes('бега')) racing++;

    if (ev.status === 'APPROVED') approved++;
    else if (ev.status === 'DELAYED') delayed++;
    else if (ev.status === 'PENDING') pending++;
  }

  return { total: events.length, coursing, racing, bzmp, approved, pending, delayed };
}

export function filterTrackerCompetitions(
  discKey: string,
  events: TrackerCompetitionEvent[] = ALL_EVENTS,
): TrackerCompetitionEvent[] {
  if (discKey === 'approved') return events.filter((e) => e.status === 'APPROVED');
  if (discKey === 'delayed') return events.filter((e) => e.status === 'DELAYED');
  if (discKey === 'coursing') return events.filter((e) => (e.discipline || '').toLowerCase().includes('курсинг'));
  if (discKey === 'racing') return events.filter((e) => (e.discipline || '').toLowerCase().includes('бега борзых'));
  if (discKey === 'bzmp') return events.filter((e) => (e.discipline || '').toLowerCase().includes('приманк'));
  return events;
}

export function buildTrackerSubscriptionsText(subs: CompetitionSubscription[]): string {
  if (subs.length === 0) {
    return (
      `⭐ <b>Подписки на состязания РКФ 2026</b>\n\n` +
      `У вас пока нет активных подписок на согласование РКФ.\n\n` +
      `Откройте график состязаний ниже и выберите турнир.`
    );
  }
  let text = `⭐ <b>Отслеживаемые состязания (${subs.length})</b>\n\n`;
  subs.forEach((s, idx) => {
    const city = s.city ? `, ${escapeHtml(s.city)}` : '';
    const date = s.date ? ` (${escapeHtml(s.date)})` : '';
    const st = escapeHtml(STATUS_RUSSIAN[s.lastStatus] || s.lastStatus);
    text += `${idx + 1}. <b>${escapeHtml(s.title)}</b>${city}${date}\n   Статус: ${st}\n\n`;
  });
  text += 'Нажмите кнопку ниже, чтобы отписаться:';
  return text;
}
