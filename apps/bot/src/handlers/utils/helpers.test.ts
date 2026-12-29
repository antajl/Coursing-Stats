import { describe, it, expect } from 'vitest';
import { plural, escapeHtml } from './helpers';
import { formatShowTitlesInline, formatShowAward } from './showBadges';

describe('helpers', () => {
  it('pluralizes Russian nouns correctly', () => {
    expect(plural(1, 'забег', 'забега', 'забегов')).toBe('забег');
    expect(plural(2, 'забег', 'забега', 'забегов')).toBe('забега');
    expect(plural(5, 'забег', 'забега', 'забегов')).toBe('забегов');
    expect(plural(11, 'забег', 'забега', 'забегов')).toBe('забегов');
    expect(plural(21, 'забег', 'забега', 'забегов')).toBe('забег');
    expect(plural(24, 'забег', 'забега', 'забегов')).toBe('забега');
    expect(plural(0, 'ринг', 'ринга', 'рингов')).toBe('рингов');
  });

  it('escapes HTML special characters', () => {
    expect(escapeHtml('<a href="x">&</a>')).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
  });
});

describe('showBadges', () => {
  it('translates English title keys to Russian badges in prestige order', () => {
    expect(formatShowAward('CHRKF')).toBe('ЧРКФ');
    expect(formatShowAward('P_RUSSIA')).toBe('П «России»');
    expect(
      formatShowTitlesInline({ KCHK: 2, CHRKF: 3, BIS: 1, LYU: 1 }),
    ).toBe('BIS, ЛЮ, ЧРКФ ×3, КЧК ×2');
  });

  it('truncates titles when maxItems is exceeded', () => {
    expect(
      formatShowTitlesInline({ BIS: 1, BIG: 2, BOB: 3, CAC: 4 }, 2),
    ).toBe('BIS, BIG ×2…');
  });

  it('returns dash for empty titles', () => {
    expect(formatShowTitlesInline(null)).toBe('—');
    expect(formatShowTitlesInline({})).toBe('—');
  });
});
