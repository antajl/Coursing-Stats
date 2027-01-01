// Live RKF Competition Calendar reader (Cloudflare KV -> static fallback).
// XLSX parsing runs outside the Worker via backend/scripts/competitions/sync-tracker-calendar-kv.ts.
import competitions2026 from '../data/competitions-2026.json';
import type { CompetitionEvent } from './competition-tracker.js';

const CALENDAR_KV_KEY = 'calendar:2026:v1';
const TARGET_SEASON_YEAR = 2026;

export function detectDominantSeasonYear(events: CompetitionEvent[]): number | null {
  const counts = new Map<number, number>();
  for (const ev of events) {
    const match = String(ev.dateRaw || '').match(/\b(20\d{2})\b/);
    if (!match) continue;
    const y = Number(match[1]);
    counts.set(y, (counts.get(y) ?? 0) + 1);
  }
  let bestYear: number | null = null;
  let bestCount = 0;
  for (const [year, count] of counts.entries()) {
    if (count > bestCount) {
      bestYear = year;
      bestCount = count;
    }
  }
  return bestYear;
}

export function isValidSeasonSnapshot(events: CompetitionEvent[], expectedYear = TARGET_SEASON_YEAR): boolean {
  if (!Array.isArray(events) || events.length === 0) return false;
  const dominant = detectDominantSeasonYear(events);
  if (dominant !== null && dominant !== expectedYear) {
    return false;
  }
  return true;
}

interface StoredCalendarSnapshot {
  events: CompetitionEvent[];
  updatedAt: string;
  count: number;
}

export async function getLiveCompetitions(kv?: KVNamespace): Promise<{
  events: CompetitionEvent[];
  updatedAt: string | null;
  source: 'kv' | 'static';
}> {
  if (kv) {
    try {
      const raw = await kv.get(CALENDAR_KV_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredCalendarSnapshot;
        if (Array.isArray(parsed?.events) && isValidSeasonSnapshot(parsed.events, TARGET_SEASON_YEAR)) {
          return {
            events: parsed.events,
            updatedAt: parsed.updatedAt || null,
            source: 'kv',
          };
        }
      }
    } catch {
      // Fallback to static snapshot
    }
  }
  const staticEvents = competitions2026 as CompetitionEvent[];
  return {
    events: staticEvents,
    updatedAt: staticEvents[0]?.updatedAt || null,
    source: 'static',
  };
}
