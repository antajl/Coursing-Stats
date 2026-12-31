/**
 * Ядро слоя `/data/v1`: fetch + кэш + общие типы.
 * См. `frontend/src/lib/staticData/index.ts`.
 */

export const DATA_BASE = '/data/v1'

export type ApiResult<T> =
  | { success: true; data: T; source?: string }
  | { success: false; error: string; data?: undefined }

const MAX_CACHE_ENTRIES = 256
const jsonCache = new Map<string, Promise<unknown>>()

/** Сброс кэша JSON (после локального rebuild индексов — иначе SPA держит старые titles). */
export function clearStaticJsonCache(): void {
  jsonCache.clear()
}

/** Загружает JSON с /data/v1 (в prod кэш на сессию; в DEV — всегда свежий диск). */
export function fetchJson<T>(relativePath: string): Promise<T | null> {
  const load = () =>
    fetch(`${DATA_BASE}/${relativePath}`, {
      cache: import.meta.env.DEV ? 'no-store' : 'default',
    })
      .then(async (res) => {
        if (!res.ok) return null
        // SPA fallback на S3/Pages отдаёт index.html с 200 — не парсим как JSON
        const ct = res.headers.get('content-type') || ''
        if (!ct.includes('application/json') && !ct.includes('text/json')) return null
        return res.json() as Promise<T>
      })
      .catch(() => null)

  // В DEV не кэшируем в памяти: build-show-indexes / parse часто обновляют JSON на диске.
  if (import.meta.env.DEV) return load()

  const cached = jsonCache.get(relativePath)
  if (cached) {
    // Refresh insertion order for basic LRU eviction
    jsonCache.delete(relativePath)
    jsonCache.set(relativePath, cached)
    return cached as Promise<T | null>
  }

  const pending = load().then((data) => {
    if (data === null) {
      jsonCache.delete(relativePath)
    }
    return data
  })
  jsonCache.set(relativePath, pending)
  if (jsonCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = jsonCache.keys().next().value
    if (oldestKey !== undefined) jsonCache.delete(oldestKey)
  }
  return pending
}

export { sortPlacementItems, sortScoreItems } from '../../../../backend/lib/data-logic/sort-top'

export function paginateItems<T>(
  items: T[],
  limit: number | null,
  offset: number,
): { items: T[]; total: number } | T[] {
  if (limit === null) return items
  const total = items.length
  return { items: items.slice(offset, offset + limit), total }
}

export function wrapPaginated(
  sorted: Record<string, unknown>[],
  pagination: { limit: number; offset: number } | null,
): ApiResult<unknown> {
  if (!pagination) return { success: true, data: sorted }
  const page = paginateItems(sorted, pagination.limit, pagination.offset)
  if (Array.isArray(page)) return { success: true, data: page }
  return {
    success: true,
    data: { items: page.items, total: page.total, limit: pagination.limit, offset: pagination.offset },
  }
}

export function toPagination(
  limit: number | null,
  offset: number,
): { limit: number; offset: number } | null {
  if (limit === null) return null
  return { limit, offset }
}

/** Порт backend/src/lib/static-api.ts judgeDetailKey — та же кодировка на клиенте. */
export function judgeDetailKey(name: string): string {
  const bytes = new TextEncoder().encode(name)
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
