/**
 * Syncs live RKF competition calendar (XLSX) into Cloudflare KV so the tracker
 * Worker never bundles or runs `xlsx@0.18.5`.
 * Usage: npx tsx backend/scripts/competitions/sync-tracker-calendar-kv.ts [--dry-run]
 * Env (unless --dry-run): CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN
 */
import { createRequire } from 'node:module'

const XLSX = createRequire(import.meta.url)('xlsx') as typeof import('xlsx')

const DEFAULT_ARTICLE_URL = 'https://info.rkf.online/article/fb2b53ca-bdf2-5e35-bea2-2e973592e2d7'
const TRACKER_KV_NAMESPACE_ID = 'dc8298e10534438898ab1f56c6ffc0c6'
const CALENDAR_KV_KEY = 'calendar:2026:v1'
const TARGET_SEASON_YEAR = 2026

interface CompetitionEvent {
  id: string
  sheetName: string
  dateRaw: string
  discipline: string
  rank: string
  location: string
  club: string
  status: string
  reglament: string
  summary: string
  decision?: string
  judges?: string
  notes?: string
  updatedAt?: string
}

interface StoredCalendarSnapshot {
  events: CompetitionEvent[]
  updatedAt: string
  count: number
}

const HEADER_MAP: Record<string, string[]> = {
  startDate: ['дата начала', 'дата', 'период', 'сроки', 'date'],
  endDate: ['дата окончания', 'по'],
  rank: ['ранг', 'статус состязания', 'ранг мероприятия'],
  discipline: ['дисциплина', 'вид состязаний', 'вид спорта', 'вид'],
  location: ['место проведения', 'город', 'место', 'субъект', 'регион'],
  club: ['организация', 'организатор', 'клуб', 'федерация', 'наименование клуба'],
  reglament: ['регламент', 'согласован'],
  summary: ['сводка', 'статус', 'входящий', 'вх.№', 'вх.'],
  decision: ['решения комиссии', 'решение'],
  notes: ['примечания', 'примечание', 'прим', 'прим.', 'особые отметки', 'комментарии', 'комментарий'],
  judges: ['руководитель', 'судья', 'судьи', 'эксперт'],
}

function detectDominantSeasonYear(events: CompetitionEvent[]): number | null {
  const counts = new Map<number, number>()
  for (const ev of events) {
    const m = String(ev.dateRaw || '').match(/\b(20\d{2})\b/)
    if (m) counts.set(Number(m[1]), (counts.get(Number(m[1])) ?? 0) + 1)
  }
  let bestYear: number | null = null
  let bestCount = 0
  for (const [year, count] of counts.entries()) {
    if (count > bestCount) { bestYear = year; bestCount = count }
  }
  return bestYear
}

function isValidSeasonSnapshot(events: CompetitionEvent[], expectedYear = TARGET_SEASON_YEAR): boolean {
  if (!Array.isArray(events) || events.length === 0) return false
  const dominant = detectDominantSeasonYear(events)
  return dominant === null || dominant === expectedYear
}

function extractFirstAttachmentUrl(html: string): string | null {
  const match = html.match(/\/attachment\/[a-zA-Z0-9_-]+/)
  return match ? `https://info.rkf.online${match[0]}` : null
}

function formatExcelDate(val: unknown): string {
  if (val === undefined || val === null || val === '') return ''
  const num = Number(val)
  if (typeof val === 'number' || (!Number.isNaN(num) && num > 40000 && num < 60000)) {
    const parsed = XLSX.SSF.parse_date_code(num)
    if (parsed) return `${String(parsed.d).padStart(2, '0')}.${String(parsed.m).padStart(2, '0')}.${parsed.y}`
  }
  return String(val).trim()
}

function buildDisplayDate(startVal: unknown, endVal: unknown): string {
  const s = formatExcelDate(startVal)
  const e = formatExcelDate(endVal)
  if (!s && !e) return ''
  if (!e || s === e) return s
  const sp = s.split('.')
  const ep = e.split('.')
  if (sp.length === 3 && ep.length === 3 && sp[1] === ep[1] && sp[2] === ep[2]) {
    return `${sp[0]}-${ep[0]}.${sp[1]}.${sp[2]}`
  }
  return `${s} — ${e}`
}

function resolveApprovalStatus(reglament = '', summary = '', decision = ''): string {
  const text = `${reglament} ${summary} ${decision}`.toLowerCase()
  if (text.includes('отклон') || text.includes('отказ')) return 'REJECTED'
  if (text.includes('отмен')) return 'CANCELLED'
  if (text.includes('задержан')) return 'DELAYED'
  if (text.includes('утвержден') || text.includes('в графике') || text.includes('согласован')) return 'APPROVED'
  return 'PENDING'
}

function generateEventId(date: string, discipline: string, club: string, location: string): string {
  const seed = `${date}|${discipline}|${club}|${location}`.toLowerCase().replace(/\s+/g, '_')
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i)
    hash |= 0
  }
  return 'ev_' + Math.abs(hash).toString(36)
}

function matchHeaderColumns(row: unknown[]): Record<string, number> {
  const result: Record<string, number> = {}
  for (let c = 0; c < row.length; c++) {
    const cell = String(row[c] || '').toLowerCase().trim()
    if (!cell) continue
    for (const [key, synonyms] of Object.entries(HEADER_MAP)) {
      if (result[key] === undefined && synonyms.some((s) => cell.includes(s))) result[key] = c
    }
  }
  return result
}

function parseRkfCalendarBuffer(data: ArrayBuffer): CompetitionEvent[] {
  const workbook = XLSX.read(data, { type: 'array' })
  const allEvents: CompetitionEvent[] = []
  const allowed = ['курсинг', 'бега']
  const nowIso = new Date().toISOString()

  for (const sheetName of workbook.SheetNames) {
    if (!allowed.some((d) => sheetName.toLowerCase().includes(d))) continue
    const sheet = workbook.Sheets[sheetName]
    if (!sheet || !sheet['!ref']) continue

    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' })
    if (!rows || rows.length < 2) continue

    let headerIndex = -1
    let cols: Record<string, number> | null = null
    for (let r = 0; r < Math.min(rows.length, 6); r++) {
      if (!Array.isArray(rows[r])) continue
      const mapping = matchHeaderColumns(rows[r])
      if (mapping.startDate !== undefined || mapping.club !== undefined) {
        headerIndex = r; cols = mapping; break
      }
    }
    if (headerIndex === -1 || !cols) continue

    for (let r = headerIndex + 1; r < rows.length; r++) {
      const row = rows[r]
      if (!Array.isArray(row) || row.length === 0) continue
      const dateRaw = buildDisplayDate(row[cols.startDate], cols.endDate !== undefined ? row[cols.endDate] : '')
      const club = String(row[cols.club] || '').trim()
      const location = String(row[cols.location] || '').trim()
      if (!dateRaw && !club && !location) continue

      const discipline = cols.discipline !== undefined && row[cols.discipline] ? String(row[cols.discipline]).trim() : sheetName
      const reglament = cols.reglament !== undefined ? String(row[cols.reglament] || '').trim() : ''
      const summary = cols.summary !== undefined ? String(row[cols.summary] || '').trim() : ''
      const decision = cols.decision !== undefined ? String(row[cols.decision] || '').trim() : ''

      allEvents.push({
        id: generateEventId(dateRaw, discipline, club, location),
        sheetName,
        dateRaw,
        discipline,
        rank: cols.rank !== undefined ? String(row[cols.rank] || '').trim() : '',
        location,
        club,
        status: resolveApprovalStatus(reglament, summary, decision),
        reglament,
        summary,
        decision,
        judges: cols.judges !== undefined ? String(row[cols.judges] || '').trim() : '',
        notes: cols.notes !== undefined ? String(row[cols.notes] || '').trim() : '',
        updatedAt: nowIso,
      })
    }
  }
  return allEvents
}

async function kvGet(accountId: string, apiToken: string, key: string): Promise<string | null> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/storage/kv/namespaces/${TRACKER_KV_NAMESPACE_ID}/values/${encodeURIComponent(key)}`
  const res = await fetch(url, { headers: { Authorization: `Bearer ${apiToken}` } })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Cloudflare KV GET ${key} failed: HTTP ${res.status}`)
  return res.text()
}

async function kvPut(accountId: string, apiToken: string, key: string, value: string): Promise<void> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/storage/kv/namespaces/${TRACKER_KV_NAMESPACE_ID}/values/${encodeURIComponent(key)}`
  const res = await fetch(url, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${apiToken}`, 'Content-Type': 'application/json' },
    body: value,
  })
  if (!res.ok) throw new Error(`Cloudflare KV PUT ${key} failed: HTTP ${res.status}`)
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes('--dry-run')
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim() || ''
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim() || ''
  if (!dryRun && (!accountId || !apiToken)) {
    throw new Error('CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN are required (or pass --dry-run)')
  }

  const pageRes = await fetch(DEFAULT_ARTICLE_URL, { headers: { 'User-Agent': 'CoursingStats-Tracker/1.0' } })
  if (!pageRes.ok) throw new Error(`HTTP ${pageRes.status}: Failed to load RKF calendar article`)
  const attachmentUrl = extractFirstAttachmentUrl(await pageRes.text())
  if (!attachmentUrl) throw new Error('RKF calendar attachment URL not found')

  const fileRes = await fetch(attachmentUrl, { headers: { 'User-Agent': 'CoursingStats-Tracker/1.0' } })
  if (!fileRes.ok) throw new Error(`HTTP ${fileRes.status}: Failed to download RKF calendar`)
  const events = parseRkfCalendarBuffer(await fileRes.arrayBuffer())
  if (events.length === 0) throw new Error('Parsed 0 events from RKF calendar')

  const dominantYear = detectDominantSeasonYear(events)
  const snapshot: StoredCalendarSnapshot = { events, updatedAt: new Date().toISOString(), count: events.length }
  console.log(`[sync-tracker-calendar-kv] parsed ${events.length} events (dominantYear=${dominantYear})`)
  if (dryRun) return

  if (dominantYear !== null && dominantYear !== TARGET_SEASON_YEAR) {
    await kvPut(accountId, apiToken, `calendar:${dominantYear}:v1`, JSON.stringify(snapshot))
    console.log(`[sync-tracker-calendar-kv] stored calendar:${dominantYear}:v1 (preserved ${TARGET_SEASON_YEAR})`)
    return
  }

  const existingRaw = await kvGet(accountId, apiToken, CALENDAR_KV_KEY)
  if (existingRaw) {
    try {
      const prev = JSON.parse(existingRaw) as StoredCalendarSnapshot
      if (
        Array.isArray(prev?.events) &&
        prev.events.length >= 30 &&
        isValidSeasonSnapshot(prev.events, TARGET_SEASON_YEAR) &&
        events.length < Math.floor(prev.events.length * 0.5)
      ) {
        throw new Error(`Blocked destructive ${TARGET_SEASON_YEAR} calendar overwrite: ${events.length} < 50% of ${prev.events.length}`)
      }
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('Blocked destructive')) throw err
    }
  }

  await kvPut(accountId, apiToken, CALENDAR_KV_KEY, JSON.stringify(snapshot))
  console.log(`[sync-tracker-calendar-kv] updated ${CALENDAR_KV_KEY} (${events.length} events)`)
}

main().catch((err) => {
  console.error('[sync-tracker-calendar-kv]', err instanceof Error ? err.message : String(err))
  process.exit(1)
})
