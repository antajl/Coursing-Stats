/** Короткие бейджи наград как на сайте (SHOW_AWARD_BADGE). */
export const SHOW_AWARD_BADGE: Record<string, string> = {
  BIS: 'BIS',
  BIG: 'BIG',
  BIS_JUNIOR: 'BIS-Ю',
  BIS_VETERAN: 'BIS-В',
  BIS_PUPPY: 'BIS-Щ',
  BIS_BABY: 'BIS-Б',
  BOB: 'BOB',
  BOS: 'BOS',
  LB: 'ЛБ',
  LSH: 'ЛЩ',
  LYU: 'ЛЮ',
  LV: 'ЛВ',
  CACIB: 'CACIB',
  CAC: 'CAC',
  JCAC: 'JCAC',
  VCAC: 'VCAC',
  CW: 'CW',
  R_CACIB: 'R.CACIB',
  R_CAC: 'R.CAC',
  R_JCAC: 'R.JCAC',
  R_VCAC: 'R.VCAC',
  CHRKF: 'ЧРКФ',
  YCHRKF: 'ЮЧРКФ',
  VCHRKF: 'ВЧРКФ',
  KCHK: 'КЧК',
  YKCHK: 'ЮКЧК',
  VKCHK: 'ВКЧК',
  KCHP: 'КЧП',
  YKCHP: 'ЮКЧП',
  VKCHP: 'ВКЧП',
  P_RUSSIA: 'П «России»',
  P_MOSCOW: 'П Москвы',
  YP_RUSSIA: 'ЮП «России»',
  YP_MOSCOW: 'ЮП Москвы',
  VP_RUSSIA: 'ВП «России»',
  VP_MOSCOW: 'ВП Москвы',
  SS: 'СС',
  YSS: 'ЮСС',
  VSS: 'ВСС',
};

/** Порядок как SHOW_AWARD_ORDER на сайте — от крутых к менее крутым. */
export const SHOW_AWARD_ORDER = [
  'BIS',
  'BIG',
  'BIS_JUNIOR',
  'BIS_VETERAN',
  'BIS_PUPPY',
  'BIS_BABY',
  'BOB',
  'BOS',
  'LYU',
  'LV',
  'LSH',
  'LB',
  'CACIB',
  'R_CACIB',
  'CAC',
  'JCAC',
  'VCAC',
  'CHRKF',
  'YCHRKF',
  'VCHRKF',
  'P_RUSSIA',
  'P_MOSCOW',
  'YP_RUSSIA',
  'YP_MOSCOW',
  'VP_RUSSIA',
  'VP_MOSCOW',
  'KCHK',
  'KCHP',
  'YKCHK',
  'YKCHP',
  'VKCHK',
  'VKCHP',
  'CW',
  'R_CAC',
  'R_JCAC',
  'R_VCAC',
  'SS',
  'YSS',
  'VSS',
] as const;

export function formatShowAward(award: string | null | undefined): string {
  if (!award) return '—';
  return SHOW_AWARD_BADGE[award] || award;
}

/**
 * Форматирует титулы выставок в читаемый список русских бейджей в порядке престижа.
 */
export function formatShowTitlesInline(titles: unknown, maxItems?: number): string {
  if (!titles) return '—';

  if (Array.isArray(titles)) {
    if (titles.length === 0) return '—';
    const rawKeys = titles
      .map((t: any) => (typeof t === 'string' ? t : t?.title || String(t)))
      .filter(Boolean);
    if (rawKeys.length === 0) return '—';
    const parts = rawKeys.map((key) => SHOW_AWARD_BADGE[key] || key);
    if (maxItems && parts.length > maxItems) {
      return `${parts.slice(0, maxItems).join(', ')}…`;
    }
    return parts.join(', ');
  }

  if (typeof titles === 'object') {
    const counts = titles as Record<string, unknown>;
    const positiveKeys = Object.keys(counts).filter((key) => {
      const n = Number(counts[key]);
      return Number.isFinite(n) && n > 0;
    });
    if (positiveKeys.length === 0) return '—';

    const known = SHOW_AWARD_ORDER.filter((key) => positiveKeys.includes(key));
    const extras = positiveKeys.filter((key) => !(SHOW_AWARD_ORDER as readonly string[]).includes(key));
    const ordered = [...known, ...extras];

    const parts = ordered.map((key) => {
      const badge = SHOW_AWARD_BADGE[key] || key;
      const count = Number(counts[key]);
      return Number.isFinite(count) && count > 1 ? `${badge} ×${count}` : badge;
    });

    if (maxItems && parts.length > maxItems) {
      return `${parts.slice(0, maxItems).join(', ')}…`;
    }
    return parts.join(', ');
  }

  return '—';
}
