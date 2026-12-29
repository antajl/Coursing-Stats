import type { CoursingRecord, SpeedRecord, SpeedRecordExtended } from './types';

/** Exact inline phrases that open Donino records (not dog search). Case-insensitive. */
export const DONINO_INLINE_KEYWORDS = new Set(['донино', 'donino']);

/** Speed measurement (км/ч) — «курсинг» in Donino naming. */
export const DONINO_SPEED_KEYWORDS = new Set(['курсинг', 'coursing', 'скорость']);

/** 350m flat (сек) — «рейсинг» in Donino naming. */
export const DONINO_RACING_KEYWORDS = new Set(['рейсинг', 'racing', '350', '350м']);

export type DoninoDiscipline = 'speed' | 'racing';

export function parseDoninoDiscipline(term: string): { discipline: DoninoDiscipline; rest?: string } | null {
  const parts = term.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return null;

  const first = parts[0].toLowerCase();
  let discipline: DoninoDiscipline | null = null;
  if (DONINO_SPEED_KEYWORDS.has(first)) discipline = 'speed';
  else if (DONINO_RACING_KEYWORDS.has(first)) discipline = 'racing';
  if (!discipline) return null;

  const rest = parts.slice(1).join(' ').trim();
  return rest.length >= 2 ? { discipline, rest } : { discipline };
}

export function parseDoninoInlineQuery(query: string): { term?: string } | null {
  const trimmed = query.trim();
  const normalized = trimmed.toLowerCase();

  if (DONINO_INLINE_KEYWORDS.has(normalized)) {
    return {};
  }

  for (const keyword of DONINO_INLINE_KEYWORDS) {
    if (normalized.startsWith(`${keyword} `)) {
      const term = trimmed.slice(keyword.length).trim();
      if (term.length >= 2) {
        return { term };
      }
      return {};
    }
  }

  return null;
}

export function isDoninoInlineQuery(query: string): boolean {
  return parseDoninoInlineQuery(query) !== null;
}

export function collectDoninoBreeds(speed: SpeedRecord[], coursing: CoursingRecord[]): string[] {
  const breeds = new Set<string>();
  for (const record of speed) {
    if (record.breed) breeds.add(record.breed);
  }
  for (const record of coursing) {
    if (record.breed) breeds.add(record.breed);
  }
  return [...breeds].sort((a, b) => a.localeCompare(b, 'ru'));
}

export function matchDoninoBreeds(breedQuery: string, breeds: string[]): string[] {
  const q = breedQuery.toLowerCase().trim();
  if (!q) return [];

  const exact = breeds.filter((b) => b.toLowerCase() === q);
  if (exact.length) return exact;

  const starts = breeds.filter((b) => b.toLowerCase().startsWith(q));
  if (starts.length) return starts;

  return breeds.filter((b) => b.toLowerCase().includes(q));
}

export function matchExactDoninoBreeds(breedQuery: string, breeds: string[]): string[] {
  const q = breedQuery.toLowerCase().trim();
  return breeds.filter((b) => b.toLowerCase() === q);
}

export type DoninoDogHit = {
  name: string;
  breed: string;
  sex?: string;
  /** Best personal speed record (max km/h). */
  speed?: SpeedRecord | SpeedRecordExtended;
  /** Best personal 350m record (min seconds). */
  coursing?: CoursingRecord;
  /** Full speed timeline by date (like site «История»), newest first. */
  speedTimeline?: Array<SpeedRecord | SpeedRecordExtended>;
  /** Full 350m timeline by date, newest first. */
  coursingTimeline?: CoursingRecord[];
};

export function getSpeedKmh(record: SpeedRecord | SpeedRecordExtended): number {
  const ext = record as SpeedRecordExtended;
  return Number(ext.speed_km_h || ext.speed_kmh || ext.speed || ext.max_speed || ext.speed_value || 0);
}

function dogKey(name: string, breed: string) {
  return `${name}\0${breed}`;
}

function doninoDateKey(dateString: string | undefined): string {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return String(dateString);
  return date.toISOString().slice(0, 10);
}

function compareDoninoDatesDesc(a: string | undefined, b: string | undefined): number {
  return new Date(b || 0).getTime() - new Date(a || 0).getTime();
}

/** Like site uniqueSpeedRecords: one row per date, prefer faster, newest first. */
export function buildDoninoSpeedTimeline(records: SpeedRecord[]): SpeedRecord[] {
  const byDate = new Map<string, SpeedRecord>();
  for (const record of records) {
    const key = doninoDateKey(record.date);
    if (!key) continue;
    const existing = byDate.get(key);
    if (!existing || getSpeedKmh(record) > getSpeedKmh(existing)) {
      byDate.set(key, record);
    }
  }
  return [...byDate.values()].sort((a, b) => compareDoninoDatesDesc(a.date, b.date));
}

/** Like site coursing timeline: current rows + nested history, one per date, prefer faster (lower sec). */
export function buildDoninoCoursingTimeline(records: CoursingRecord[]): CoursingRecord[] {
  const points: CoursingRecord[] = [];
  for (const record of records) {
    points.push(record);
    for (const entry of record.history ?? []) {
      points.push({
        name: record.name,
        breed: record.breed,
        time_seconds: entry.time_seconds,
        date: entry.date,
      });
    }
  }

  const byDate = new Map<string, CoursingRecord>();
  for (const record of points) {
    const key = doninoDateKey(record.date);
    if (!key) continue;
    const existing = byDate.get(key);
    if (!existing || record.time_seconds < existing.time_seconds) {
      byDate.set(key, record);
    }
  }
  return [...byDate.values()].sort((a, b) => compareDoninoDatesDesc(a.date, b.date));
}

/** One best speed row per dog (highest km/h), like the site. */
export function bestDoninoSpeedRecords(speed: SpeedRecord[], limit?: number): SpeedRecord[] {
  const sorted = [...speed].sort((a, b) => getSpeedKmh(b) - getSpeedKmh(a));
  const seen = new Set<string>();
  const out: SpeedRecord[] = [];
  for (const record of sorted) {
    const key = dogKey(record.name, record.breed);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(record);
    if (limit != null && out.length >= limit) break;
  }
  return out;
}

/** One best 350m row per dog (lowest seconds), like the site. */
export function bestDoninoCoursingRecords(coursing: CoursingRecord[], limit?: number): CoursingRecord[] {
  const sorted = [...coursing].sort((a, b) => a.time_seconds - b.time_seconds);
  const seen = new Set<string>();
  const out: CoursingRecord[] = [];
  for (const record of sorted) {
    const key = dogKey(record.name, record.breed);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(record);
    if (limit != null && out.length >= limit) break;
  }
  return out;
}

export function findDoninoDogsByName(
  nameQuery: string,
  speed: SpeedRecord[],
  coursing: CoursingRecord[],
  limit = 5,
): DoninoDogHit[] {
  const q = nameQuery.toLowerCase().trim();
  if (q.length < 2) return [];

  type Acc = DoninoDogHit & {
    speedRows: SpeedRecord[];
    coursingRows: CoursingRecord[];
  };
  const map = new Map<string, Acc>();

  for (const record of speed) {
    if (!record.name?.toLowerCase().includes(q)) continue;
    const key = dogKey(record.name, record.breed);
    const hit = map.get(key) ?? { name: record.name, breed: record.breed, speedRows: [], coursingRows: [] };
    hit.speedRows.push(record);
    if (record.sex) hit.sex = record.sex;
    map.set(key, hit);
  }

  for (const record of coursing) {
    if (!record.name?.toLowerCase().includes(q)) continue;
    const key = dogKey(record.name, record.breed);
    const hit = map.get(key) ?? { name: record.name, breed: record.breed, speedRows: [], coursingRows: [] };
    hit.coursingRows.push(record);
    map.set(key, hit);
  }

  const rank = (dog: DoninoDogHit) => {
    const name = dog.name.toLowerCase();
    if (name === q) return 0;
    if (name.startsWith(q)) return 1;
    return 2;
  };

  return [...map.values()]
    .map((hit) => {
      const speedTimeline = buildDoninoSpeedTimeline(hit.speedRows);
      const coursingTimeline = buildDoninoCoursingTimeline(hit.coursingRows);
      const speedBest =
        speedTimeline.length > 0
          ? [...speedTimeline].sort((a, b) => getSpeedKmh(b) - getSpeedKmh(a))[0]
          : undefined;
      const coursingBest =
        coursingTimeline.length > 0
          ? [...coursingTimeline].sort((a, b) => a.time_seconds - b.time_seconds)[0]
          : undefined;
      return {
        name: hit.name,
        breed: hit.breed,
        sex: hit.sex || speedBest?.sex,
        speed: speedBest,
        coursing: coursingBest,
        speedTimeline,
        coursingTimeline,
      };
    })
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'ru'))
    .slice(0, limit);
}

export function formatDoninoDate(dateString: string | undefined): string {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function formatDoninoSex(sex: string | undefined): string {
  if (!sex) return '';
  const s = sex.trim().toUpperCase();
  if (s === 'С' || s === 'F' || s === 'СУКА') return 'сука';
  if (s === 'К' || s === 'M' || s === 'КОБЕЛЬ') return 'кобель';
  return sex;
}
