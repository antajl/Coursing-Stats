import { parseRecordDate } from '../../lib/recordDates'
import { canonicalBreed } from '../../lib/breedMapping'
import type { DogsIndexEntry } from '../../lib/competingBreeds'

export function matchesSexSearch(sex: string | undefined, searchLower: string): boolean {
  const sexNorm = (sex || '').toLowerCase()
  if (sexNorm && sexNorm.includes(searchLower)) return true
  if (
    searchLower.includes('сука') ||
    searchLower.includes('сук') ||
    searchLower.includes('самка') ||
    searchLower.includes('самки')
  ) {
    return sex === 'С'
  }
  if (
    searchLower.includes('кабель') ||
    searchLower.includes('кобель') ||
    searchLower.includes('каб') ||
    searchLower.includes('самец') ||
    searchLower.includes('самцы')
  ) {
    return sex === 'К'
  }
  return false
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function compareRecordsByField(
  a: any,
  b: any,
  sortField: string,
  sortDirection: string,
  resultValue: (record: any) => number,
  resultOrder: 'higher-is-better' | 'lower-is-better'
): number {
  if (sortField === 'result') {
    const aVal = resultValue(a)
    const bVal = resultValue(b)
    if (resultOrder === 'higher-is-better') {
      return sortDirection === 'desc' ? bVal - aVal : aVal - bVal
    }
    return sortDirection === 'desc' ? aVal - bVal : bVal - aVal
  }

  if (sortField === 'date') {
    const aVal = parseRecordDate(String(a.date))?.getTime() ?? 0
    const bVal = parseRecordDate(String(b.date))?.getTime() ?? 0
    return sortDirection === 'desc' ? bVal - aVal : aVal - bVal
  }

  if (sortField === 'name') {
    const cmp = String(a.name || '').toLowerCase().localeCompare(String(b.name || '').toLowerCase(), 'ru')
    return sortDirection === 'desc' ? -cmp : cmp
  }

  return 0
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function extractUniqueBreeds(speedRecords: any[], coursingRecords: any[]): string[] {
  const counts = new Map<string, number>()
  for (const r of speedRecords) if (r.breed) counts.set(r.breed, (counts.get(r.breed) || 0) + 1)
  for (const r of coursingRecords) if (r.breed) counts.set(r.breed, (counts.get(r.breed) || 0) + 1)
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ru'))
    .map(([b]) => b)
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function buildDoninoDogIndex(speedRecords: any[], coursingRecords: any[]): DogsIndexEntry[] {
  const dogMap = new Map<string, string>()
  for (const r of speedRecords) {
    if (r.name && r.breed) {
      const canon = canonicalBreed(r.breed)
      const key = `${r.name.trim()}_${canon}`.toLowerCase()
      dogMap.set(key, canon)
    }
  }
  for (const r of coursingRecords) {
    if (r.name && r.breed) {
      const canon = canonicalBreed(r.breed)
      const key = `${r.name.trim()}_${canon}`.toLowerCase()
      dogMap.set(key, canon)
    }
  }
  return Array.from(dogMap.values()).map((breed) => ({
    breed,
    competition_count: 1,
  }))
}
