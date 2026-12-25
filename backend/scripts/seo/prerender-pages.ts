function buildRedirectHtml(canonicalUrl: string): string {
  return `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="refresh" content="0; url=${canonicalUrl}" />
    <link rel="canonical" href="${canonicalUrl}" />
    <meta name="robots" content="noindex, follow" />
    <title>Перенаправление...</title>
    <script>window.location.replace('${canonicalUrl}');</script>
  </head>
  <body>
    <p>Страница перемещена. Перенаправление на <a href="${canonicalUrl}">${canonicalUrl}</a>...</p>
  </body>
</html>`
}

/**
 * CLI: after `cd frontend && npm run build`, clone dist/index.html into
 * hub + dog HTML files with real meta and crawlable #root content.
 *
 * Usage: npm run prerender-seo
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  HUB_PAGES,
  SITE_ORIGIN,
  applyMetaToSpaShell,
  breadcrumbJsonLd,
  build404Html,
  buildAssetLoaderScript,
  buildBreedsHubHtml,
  buildCompetitionsHubHtml,
  buildDoninoAnalyticsHubHtml,
  buildDoninoChampionshipHubHtml,
  buildHomeHubHtml,
  breedsHubJsonLd,
  type DoninoBreedAnalyticsRow,
  type DoninoChampionshipStageSummary,
  type ShowTopDogItem,
  buildDogBodyHtml,
  buildEntitySpaShell,
  buildGuideHubHtml,
  buildHubBodyHtml,
  buildShowsHubHtml,
  buildSpeedRecordsHubHtml,
  showsHubJsonLd,
  doninoChampionshipJsonLd,
  doninoAnalyticsJsonLd,
  buildNeutralSpaShell,
  buildSimpleEntityBodyHtml,
  breedHubMeta,
  competitionsJsonLd,
  extractBundleAssets,
  guideJsonLd,
  homepageJsonLd,
  DEFAULT_COMPETITION_FAQS,
  dogMetaFromProfile,
  dogMetaFromShowRanking,
  doninoDatasetJsonLd,
  doninoMeta,
  eventMetaFromEntry,
  type EventWinnerSummary,
  exhibitionMeta,
  showJudgeMeta,
  sportJudgeMeta,
} from './prerender-html.js'
import {
  EntityWriteTracker,
  loadSeoState,
  parseCliValue,
  saveSeoState,
  writeLineList,
} from './incremental-state.js'
import { CORE_BREED_HUBS } from '../../../frontend/src/lib/breed-hubs-data.js'
import {
  resolveShowJudgeNumericId,
  resolveSportJudgeNumericId,
} from '../../../frontend/src/lib/judgeIdMap.generated.js'
import { parseJudgeNames } from '../../src/lib/judge-names.js'
import type { CalendarJudgeEventSeo } from './entities/judge-seo.js'
import { loadExhibitionIdsForSitemap, saveAvailableExhibitionsIndex } from '../build-derived/sitemap.js'
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../../..')
const DIST = path.join(ROOT, 'frontend/dist')
const DIST_INDEX = path.join(DIST, 'index.html')
const DIST_PROFILES = path.join(DIST, 'data/v1/indexes/dog-profiles')
const FALLBACK_PROFILES = path.join(ROOT, 'data/v1/indexes/dog-profiles')
const SHOW_RANKING_GLOB_DIR = path.join(ROOT, 'data/v1/shows/indexes')
const SHOW_ONLY_ID_MIN = 1_000_000

function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true })
}

/** Path segment safe on Windows + Linux; S3 web server decodes percent-encoding, so keys must be decoded UTF-8. */
export function staticSeoPathSegment(value: string): string {
  return value
}

function isSafePathForPlatform(filePath: string): boolean {
  if (process.platform !== 'win32') return true
  const pathWithoutDrive = filePath.replace(/^[a-zA-Z]:[/\\]/, '')
  return !/[<>:"|?*]/.test(pathWithoutDrive)
}

function writeHubHtml(tracker: EntityWriteTracker, relPath: string, html: string): void {
  const outFile = path.join(DIST, ...relPath.split('/'))
  tracker.recordAndMaybeWrite(relPath, html, outFile, isSafePathForPlatform(outFile), 'hub')
}

function writeEntityHtml(tracker: EntityWriteTracker, relPath: string, html: string): void {
  const outFile = path.join(DIST, ...relPath.split('/'))
  tracker.recordAndMaybeWrite(relPath, html, outFile, isSafePathForPlatform(outFile), 'entity')
}

function resolveProfilesDir(): string {
  if (fs.existsSync(DIST_PROFILES)) return DIST_PROFILES
  if (fs.existsSync(FALLBACK_PROFILES)) {
    console.warn(
      `[prerender-seo] dist dog-profiles missing; falling back to ${FALLBACK_PROFILES}`,
    )
    return FALLBACK_PROFILES
  }
  console.warn('[prerender-seo] no dog-profiles directory found; skipping competition dogs')
  return ''
}

function listDogProfileEntries(dir: string): Array<{ id: string; profile: Parameters<typeof dogMetaFromProfile>[0] }> {
  if (!dir || !fs.existsSync(dir)) return []
  const out: Array<{ id: string; profile: Parameters<typeof dogMetaFromProfile>[0] }> = []
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    const raw = fs.readFileSync(path.join(dir, file), 'utf8')
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      console.warn(`[prerender-seo] skip invalid JSON: ${file}`)
      continue
    }
    const pack = parsed as { byId?: Record<string, Parameters<typeof dogMetaFromProfile>[0]> }
    if (pack?.byId && typeof pack.byId === 'object') {
      for (const [id, profile] of Object.entries(pack.byId)) {
        out.push({ id, profile })
      }
      continue
    }
    const legacy = parsed as Parameters<typeof dogMetaFromProfile>[0]
    const id = path.basename(file, '.json')
    out.push({ id, profile: legacy })
  }
  return out
}

function prerenderCompetitionDogs(
  spaHtml: string,
  profilesDir: string,
  tracker: EntityWriteTracker,
): number {
  const entries = listDogProfileEntries(profilesDir)
  let written = 0
  for (const { id: fileId, profile: rawProfile } of entries) {
    let profile = rawProfile
    const id = String(profile?.dog?.id ?? fileId)
    if (!profile.dog) {
      profile = { dog: { id }, competitions: profile.competitions || [] }
    } else if (profile.dog.id == null) {
      profile.dog.id = id
    }

    const meta = dogMetaFromProfile(profile)
    const html = applyMetaToSpaShell(spaHtml, {
      title: meta.title,
      description: meta.description,
      canonicalUrl: `${SITE_ORIGIN}/dog/${id}/`,
      bodyHtml: buildDogBodyHtml(meta.body),
      jsonLd: meta.jsonLd || breadcrumbJsonLd(meta.breadcrumbs),
    })
    writeEntityHtml(tracker, `dog/${id}/index.html`, html)
    written++
  }
  return written
}

function hubRelPath(hubPath: string): string {
  if (hubPath === '/') return 'index.html'
  const slug = hubPath.replace(/^\/|\/$/g, '')
  return `${slug}/index.html`
}

function loadBreedSpeedRows() {
  const map = new Map<string, { slug: string; nameRu: string; maxSpeed: number; dogs: number; starts: number }>()
  for (const b of CORE_BREED_HUBS) {
    map.set(b.slug, { slug: b.slug, nameRu: b.nameRu, maxSpeed: 0, dogs: 0, starts: 0 })
  }
  const placementPath = path.join(ROOT, 'data/v1/indexes/top-placement-all.json')
  if (fs.existsSync(placementPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(placementPath, 'utf8'))
      for (const item of parsed.items || []) {
        const bKey = String(item.breed || '').toUpperCase().trim()
        for (const b of CORE_BREED_HUBS) {
          if (bKey.includes(b.canonicalKey) || b.canonicalKey.includes(bKey)) {
            const row = map.get(b.slug)!
            row.dogs += 1
            row.starts += Number(item.total_starts || 0)
          }
        }
      }
    } catch {
      // ignore
    }
  }
  const speedPath = path.join(ROOT, 'data/v1/indexes/top-speed-all.json')
  if (fs.existsSync(speedPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(speedPath, 'utf8'))
      for (const item of parsed.items || []) {
        const bKey = String(item.breed || '').toUpperCase().trim()
        for (const b of CORE_BREED_HUBS) {
          if (bKey.includes(b.canonicalKey) || b.canonicalKey.includes(bKey)) {
            const row = map.get(b.slug)!
            const spd = Number(item.best_speed || 0)
            if (spd > row.maxSpeed) row.maxSpeed = spd
          }
        }
      }
    } catch {
      // ignore
    }
  }
  return Array.from(map.values()).sort((a, b) => b.maxSpeed - a.maxSpeed || b.dogs - a.dogs)
}

function loadDoninoAnalyticsRows(): DoninoBreedAnalyticsRow[] {
  const map = new Map<string, DoninoBreedAnalyticsRow>()

  const getOrCreate = (rawBreed: unknown): DoninoBreedAnalyticsRow | null => {
    const clean = String(rawBreed || '').trim()
    if (!clean) return null
    const key = clean.toUpperCase()
    let entry = map.get(key)
    if (!entry) {
      entry = { breed: clean, maxSpeedKmh: 0, speedCount: 0, bestTime350: null, timeCount: 0 }
      map.set(key, entry)
    }
    return entry
  }

  const speedPath = path.join(ROOT, 'data/v1/donino/speed_records.json')
  if (fs.existsSync(speedPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(speedPath, 'utf8'))
      const records = Array.isArray(parsed) ? parsed : parsed?.records || []
      for (const r of records) {
        const entry = getOrCreate(r.breed)
        if (!entry) continue
        const spd = Number(r.speed_km_h || 0)
        if (spd > 0) {
          entry.speedCount += 1
          if (spd > entry.maxSpeedKmh) entry.maxSpeedKmh = spd
        }
      }
    } catch {
      // ignore
    }
  }

  const coursingPath = path.join(ROOT, 'data/v1/donino/coursing_records.json')
  if (fs.existsSync(coursingPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(coursingPath, 'utf8'))
      const records = Array.isArray(parsed) ? parsed : parsed?.records || []
      for (const r of records) {
        const entry = getOrCreate(r.breed)
        if (!entry) continue
        const t = Number(r.time_seconds || 0)
        if (t > 0) {
          entry.timeCount += 1
          if (entry.bestTime350 === null || t < entry.bestTime350) {
            entry.bestTime350 = t
          }
        }
      }
    } catch {
      // ignore
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    if (b.maxSpeedKmh !== a.maxSpeedKmh) return b.maxSpeedKmh - a.maxSpeedKmh
    if (a.bestTime350 !== null && b.bestTime350 !== null) return a.bestTime350 - b.bestTime350
    if (a.bestTime350 !== null) return -1
    if (b.bestTime350 !== null) return 1
    return b.speedCount + b.timeCount - (a.speedCount + a.timeCount)
  })
}

function extractHubYearKey(hubPath: string): string {
  if (hubPath.endsWith('/all')) return 'all'
  const m = hubPath.match(/\/(20\d\d)$/)
  return m ? m[1] : '2026'
}

function createTopPlacementLoader() {
  const cache = new Map<string, any[]>()
  return (yearKey: string): any[] => {
    if (cache.has(yearKey)) return cache.get(yearKey)!
    const filePath = path.join(ROOT, `data/v1/indexes/top-placement-${yearKey}.json`)
    let items: any[] = []
    if (fs.existsSync(filePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'))
        if (Array.isArray(parsed.items)) items = parsed.items
      } catch {
        // ignore
      }
    }
    cache.set(yearKey, items)
    return items
  }
}

function createShowTopDogsLoader() {
  const cache = new Map<string, ShowTopDogItem[]>()
  return (yearKey: string): ShowTopDogItem[] => {
    if (cache.has(yearKey)) return cache.get(yearKey)!
    const fileKey = yearKey === 'all' ? 'all-time' : yearKey
    const filePath = path.join(ROOT, `data/v1/shows/indexes/dog-ranking-${fileKey}-page0.json`)
    const items: ShowTopDogItem[] = []
    if (fs.existsSync(filePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'))
        for (const d of parsed.dogs || []) {
          const compId = d.competition_dog_id ? Number(d.competition_dog_id) : 0
          const rawId = Number(d.id)
          const profileId = compId > 0 ? compId : rawId >= SHOW_ONLY_ID_MIN ? rawId : 0
          if (profileId <= 0) continue
          items.push({
            profileId,
            name_ru: d.name_ru,
            name_lat: d.name_lat,
            breed: d.breed,
            total_shows: typeof d.total_shows === 'number' ? d.total_shows : undefined,
            rank_score: typeof d.rank_score === 'number' ? d.rank_score : undefined,
            best_award: typeof d.best_award === 'string' ? d.best_award : undefined,
          })
          if (items.length >= 10) break
        }
      } catch {
        // ignore
      }
    }
    cache.set(yearKey, items)
    return items
  }
}

function loadDoninoChampionshipStages(): DoninoChampionshipStageSummary[] {
  const filePath = path.join(ROOT, 'data/v1/donino/championship.json')
  if (!fs.existsSync(filePath)) return []
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    return Array.isArray(parsed?.stages) ? parsed.stages : []
  } catch {
    return []
  }
}

const HUB_CANONICAL_OVERRIDES: Record<string, string> = {
  '/shows': '/shows/ranking/2026/',
  '/shows/ranking': '/shows/ranking/2026/',
  '/shows/archive': '/shows/archive/2026/',
  '/shows/judges': '/shows/judges/2026/',
}

function prerenderHubs(
  homeSpaHtml: string,
  hubSpaHtml: string,
  tracker: EntityWriteTracker,
): number {
  const loadTopPlacementForYear = createTopPlacementLoader()
  const loadShowTopDogsForYear = createShowTopDogsLoader()
  const breedSpeedRows = loadBreedSpeedRows()

  for (const hub of HUB_PAGES) {
    const canonicalPath =
      HUB_CANONICAL_OVERRIDES[hub.path] ??
      (hub.path === '/' ? '/' : hub.path.replace(/\/?$/, '/'))
    const canonicalUrl = `${SITE_ORIGIN}${canonicalPath}`
    let bodyHtml = buildHubBodyHtml(hub)
    let jsonLd: Record<string, unknown> | undefined

    if (hub.path === '/') {
      bodyHtml = buildHomeHubHtml(hub, loadTopPlacementForYear('2026'), breedSpeedRows)
      jsonLd = homepageJsonLd()
    } else if (hub.path === '/competitions' || hub.path.startsWith('/competitions/')) {
      const isRankingHub =
        hub.path === '/competitions' ||
        hub.path === '/competitions/ranking' ||
        hub.path.startsWith('/competitions/ranking/')
      const topDogs = isRankingHub ? loadTopPlacementForYear(extractHubYearKey(hub.path)) : []
      bodyHtml = buildCompetitionsHubHtml(hub, topDogs)
      jsonLd = competitionsJsonLd(DEFAULT_COMPETITION_FAQS)
    } else if (hub.path === '/shows' || hub.path.startsWith('/shows/')) {
      const isShowRankingHub =
        hub.path === '/shows' ||
        hub.path === '/shows/ranking' ||
        hub.path.startsWith('/shows/ranking/')
      const showTopDogs = isShowRankingHub ? loadShowTopDogsForYear(extractHubYearKey(hub.path)) : []
      bodyHtml = buildShowsHubHtml(hub, showTopDogs)
      jsonLd = showsHubJsonLd()
    } else if (hub.path === '/speed-records' || hub.path.startsWith('/speed-records/')) {
      bodyHtml = buildSpeedRecordsHubHtml(hub)
      jsonLd = doninoDatasetJsonLd()
    } else if (hub.path === '/donino/championship') {
      bodyHtml = buildDoninoChampionshipHubHtml(hub, loadDoninoChampionshipStages())
      jsonLd = doninoChampionshipJsonLd()
    } else if (hub.path === '/donino/analytics') {
      bodyHtml = buildDoninoAnalyticsHubHtml(hub, loadDoninoAnalyticsRows())
      jsonLd = doninoAnalyticsJsonLd()
    } else if (hub.path === '/guide') {
      bodyHtml = buildGuideHubHtml(hub)
      jsonLd = guideJsonLd()
    } else if (hub.path === '/breeds') {
      bodyHtml = buildBreedsHubHtml(
        hub,
        breedSpeedRows,
        CORE_BREED_HUBS.map((b) => ({ slug: b.slug, nameRu: b.nameRu })),
      )
      jsonLd = breedsHubJsonLd()
    }

    const targetShell =
      hub.path === '/'
        ? homeSpaHtml.replace(
            /<\/head>/i,
            [
              '  <!-- Homepage LCP hero preload (sync with SEASONAL_THEME in frontend/src/lib/seasonalTheme.ts) -->',
              '  <link rel="preload" as="image" type="image/webp" href="/assets/hero/background-winter-mobile-480.webp" media="(max-width: 480px)" fetchpriority="high" />',
              '  <link rel="preload" as="image" type="image/webp" href="/assets/hero/background-winter-mobile.webp" media="(min-width: 481px) and (max-width: 768px)" fetchpriority="high" />',
              '  <link rel="preload" as="image" type="image/webp" href="/assets/hero/background-winter.webp" media="(min-width: 1024px)" fetchpriority="high" />',
              '</head>',
            ].join('\n'),
          )
        : hubSpaHtml
    const html = applyMetaToSpaShell(targetShell, {
      title: hub.title,
      description: hub.description,
      canonicalUrl,
      bodyHtml,
      jsonLd,
      isHub: true,
    })
    writeHubHtml(tracker, hubRelPath(hub.path), html)
  }
  return HUB_PAGES.length
}

type ShowRankingEntry = {
  id?: string | number
  name_lat?: string | null
  name_ru?: string | null
  breed?: string | null
  total_shows?: number | null
  best_award?: string | null
  competition_dog_id?: number | string | null
}

/**
 * Show-only dogs from ranking JSON. Off by default: full dump is 100k+ HTML files
 * and exceeds Cloudflare Pages file limits. Enable with PRERENDER_SHOW_ONLY=1.
 * Optional PRERENDER_SHOW_ONLY_MAX (default 2000) caps how many extra pages to write.
 */
function loadDetailsAliasMap(): Map<string, string> {
  const aliasMap = new Map<string, string>()
  const detailsDir = path.join(ROOT, 'data/v1/shows/indexes/dog-details')
  if (!fs.existsSync(detailsDir)) return aliasMap
  for (let i = 0; i < 256; i++) {
    const shard = String(i).padStart(3, '0')
    const file = path.join(detailsDir, `${shard}.json`)
    if (!fs.existsSync(file)) continue
    try {
      const pack = JSON.parse(fs.readFileSync(file, 'utf8'))
      for (const [id, dog] of Object.entries(pack)) {
        if ((dog as any).alias_to) {
          aliasMap.set(id, String((dog as any).alias_to))
        }
      }
    } catch {}
  }
  return aliasMap
}

function collectShowOnlyDogs(): Map<string, ShowRankingEntry> {
  const map = new Map<string, ShowRankingEntry>()
  if (process.env.PRERENDER_SHOW_ONLY === '0') return map
  if (!fs.existsSync(SHOW_RANKING_GLOB_DIR)) return map

  const aliasMap = loadDetailsAliasMap()
  function resolveCanonical(id: string): string {
    let curr = String(id)
    let depth = 0
    while (aliasMap.has(curr) && depth < 5) {
      curr = aliasMap.get(curr)!
      depth++
    }
    return curr
  }

  const files = fs
    .readdirSync(SHOW_RANKING_GLOB_DIR)
    .filter((f) => /^dog-ranking-.*\.json$/i.test(f) || /^show-ranking-.*\.json$/i.test(f))
    .sort()

  for (const file of files) {
    const full = path.join(SHOW_RANKING_GLOB_DIR, file)
    let data: unknown
    try {
      data = JSON.parse(fs.readFileSync(full, 'utf8'))
    } catch {
      console.warn(`[prerender-seo] skip invalid show ranking: ${file}`)
      continue
    }
    const items = Array.isArray(data)
      ? data
      : data && typeof data === 'object' && Array.isArray((data as { items?: unknown }).items)
        ? (data as { items: unknown[] }).items
        : []

    for (const raw of items) {
      if (!raw || typeof raw !== 'object') continue
      const entry = raw as ShowRankingEntry
      if (entry.competition_dog_id != null && entry.competition_dog_id !== '') continue
      const idNum = Number(entry.id)
      if (!Number.isFinite(idNum) || idNum < SHOW_ONLY_ID_MIN) continue
      const origId = String(entry.id)
      const id = resolveCanonical(origId)
      const prev = map.get(id)
      if (!prev || (entry.total_shows || 0) > (prev.total_shows || 0)) {
        map.set(id, { ...entry, id })
      }
    }
  }
  return map
}

function prerenderShowOnlyDogs(spaHtml: string, tracker: EntityWriteTracker): number {
  const dogs = collectShowOnlyDogs()
  if (dogs.size === 0) return 0

  const maxExtra = Math.max(0, Number(process.env.PRERENDER_SHOW_ONLY_MAX || 15000) || 15000)
  // Prefer dogs with more shows
  const ranked = [...dogs.entries()].sort(
    (a, b) => (b[1].total_shows || 0) - (a[1].total_shows || 0),
  )

  let written = 0
  let skippedExisting = 0
  const writtenIds = new Set<string>()

  for (const [id, entry] of ranked) {
    if (written >= maxExtra) break
    const relPath = `dog/${id}/index.html`
    if (tracker.has(relPath)) {
      skippedExisting++
      writtenIds.add(id)
      continue
    }

    const meta = dogMetaFromShowRanking({ ...entry, id })
    const html = applyMetaToSpaShell(spaHtml, {
      title: meta.title,
      description: meta.description,
      canonicalUrl: `${SITE_ORIGIN}/dog/${id}/`,
      bodyHtml: buildDogBodyHtml(meta.body),
      jsonLd: meta.jsonLd || breadcrumbJsonLd(meta.breadcrumbs),
    })
    writeEntityHtml(tracker, relPath, html)
    written++
    writtenIds.add(id)
  }

  // Generate lightweight HTML redirects for aliases pointing to canonical dogs
  const rawMaxAliases = process.env.PRERENDER_ALIASES_MAX
  const maxAliases =
    rawMaxAliases !== undefined && rawMaxAliases !== ''
      ? Math.max(0, Number(rawMaxAliases) || 0)
      : 0
  let aliasWritten = 0

  // 1. Process known ID migrations first
  const migrationsPath = path.join(ROOT, 'data/v1/shows/id-migrations.json')
  if (fs.existsSync(migrationsPath)) {
    try {
      const migrations = JSON.parse(fs.readFileSync(migrationsPath, 'utf8')) as Array<{ old_id: string; new_id: string }>
      for (const m of migrations) {
        if (m.old_id && m.new_id) {
          const aliasRel = `dog/${m.old_id}/index.html`
          if (!tracker.has(aliasRel)) {
            const canonicalUrl = `${SITE_ORIGIN}/dog/${m.new_id}/`
            writeEntityHtml(tracker, aliasRel, buildRedirectHtml(canonicalUrl))
            aliasWritten++
          }
        }
      }
    } catch {}
  }

  // 2. Process show-dog deduplication aliases only when PRERENDER_ALIASES_MAX > 0 (SPA fallback handles the rest)
  if (maxAliases > 0) {
    const aliasMap = loadDetailsAliasMap()
    let bulkAliasWritten = 0
    for (const [aliasId, rawTarget] of aliasMap.entries()) {
      if (bulkAliasWritten >= maxAliases) break
      let targetId = rawTarget
      let depth = 0
      while (aliasMap.has(targetId) && depth < 5) {
        targetId = aliasMap.get(targetId)!
        depth++
      }
      if (writtenIds.has(targetId) || dogs.has(targetId)) {
        const canonicalTarget = dogs.get(targetId)?.competition_dog_id != null
          ? String(dogs.get(targetId)!.competition_dog_id)
          : targetId
        const aliasRel = `dog/${aliasId}/index.html`
        if (!tracker.has(aliasRel)) {
          const canonicalUrl = `${SITE_ORIGIN}/dog/${canonicalTarget}/`
          writeEntityHtml(tracker, aliasRel, buildRedirectHtml(canonicalUrl))
          aliasWritten++
          bulkAliasWritten++
        }
      }
    }
  }
  console.log(`[prerender-seo] Generated ${aliasWritten} dog alias redirects`)
  if (dogs.size > written + skippedExisting) {
    console.warn(
      `[prerender-seo] show-only capped: candidates=${dogs.size} written=${written} already=${skippedExisting} max=${maxExtra} (set PRERENDER_SHOW_ONLY_MAX to raise)`,
    )
  }
  return written
}

function readJsonFile<T>(filePath: string): T | null {
  if (!fs.existsSync(filePath)) return null
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T
  } catch {
    return null
  }
}

function prerenderEvents(spaHtml: string, tracker: EntityWriteTracker): number {
  const index = readJsonFile<
    Record<
      string,
      {
        results_file?: string | null
        has_results?: boolean
        date_start?: string | null
        title?: string | null
      }
    >
  >(path.join(ROOT, 'data/v1/indexes/events-by-id.json'))
  if (!index) return 0

  const calendar = readJsonFile<
    Array<{
      id?: number | string
      title?: string | null
      location?: string | null
      event_type?: string | null
      competition_kind?: string | null
      result_count?: number | null
      date_start?: string | null
    }>
  >(path.join(ROOT, 'data/v1/indexes/calendar-index.json'))
  const calById = new Map<
    string,
    {
      id?: number | string
      title?: string | null
      location?: string | null
      event_type?: string | null
      competition_kind?: string | null
      result_count?: number | null
      date_start?: string | null
    }
  >()
  for (const row of calendar || []) {
    if (row?.id != null) calById.set(String(row.id), row)
  }

  let written = 0
  for (const [id, entry] of Object.entries(index)) {
    if (!entry?.results_file) continue
    const cal = calById.get(id)
    let resultCount = cal?.result_count ?? null
    let location = cal?.location ?? null
    let title = entry.title || cal?.title || null
    let eventType = cal?.event_type ?? null
    let kind = cal?.competition_kind ?? null

    const comp = readJsonFile<{
      event?: {
        title?: string | null
        location?: string | null
        event_type?: string | null
        competition_kind?: string | null
      }
      results?: Array<{
        placement?: number | null
        total_score?: number | null
        speed_kmh?: number | null
        average_speed?: number | null
        vc?: string | null
        qualification?: string | null
        dog?: {
          name_ru?: string | null
          name_lat?: string | null
          breed?: string | null
        } | null
      }>
    }>(path.join(ROOT, 'data/v1', entry.results_file))
    if (comp?.event) {
      title = title || comp.event.title || null
      location = location || comp.event.location || null
      eventType = eventType || comp.event.event_type || null
      kind = kind || comp.event.competition_kind || null
    }
    const winners: EventWinnerSummary[] = []
    if (Array.isArray(comp?.results)) {
      resultCount = comp.results.length
      for (const r of comp.results) {
        if (r.placement === 1 && (r.dog?.name_ru || r.dog?.name_lat)) {
          winners.push({
            dogId: (r as any).dog_id || r.dog?.id || null,
            name: r.dog.name_ru || r.dog.name_lat || '',
            breed: r.dog.breed || null,
            score: r.total_score || null,
            speed_kmh: r.speed_kmh || r.average_speed || null,
            title: [r.vc, r.qualification].filter(Boolean).join(', ') || null,
          })
        }
      }
      if (winners.length < 15) {
        for (const r of comp.results) {
          if (
            (r.placement === 2 || r.placement === 3) &&
            (r.dog?.name_ru || r.dog?.name_lat)
          ) {
            winners.push({
              dogId: (r as any).dog_id || r.dog?.id || null,
              name: r.dog.name_ru || r.dog.name_lat || '',
              breed: r.dog.breed || null,
              score: r.total_score || null,
              speed_kmh: r.speed_kmh || r.average_speed || null,
              title: [r.vc, r.qualification].filter(Boolean).join(', ') || null,
            })
            if (winners.length >= 15) break
          }
        }
      }
    }

    const meta = eventMetaFromEntry({
      id,
      title,
      date_start: entry.date_start || cal?.date_start || null,
      location,
      result_count: resultCount,
      event_type: eventType,
      competition_kind: kind,
      winners,
    })
    const html = applyMetaToSpaShell(spaHtml, {
      title: meta.title,
      description: meta.description,
      canonicalUrl: `${SITE_ORIGIN}/event/${id}/`,
      bodyHtml: buildSimpleEntityBodyHtml(meta),
      jsonLd: meta.jsonLd || breadcrumbJsonLd(meta.breadcrumbs),
    })
    writeEntityHtml(tracker, `event/${id}/index.html`, html)
    written++
  }
  return written
}

function loadCalendarOnlySportJudges(renderedIds: Set<string>): Map<string, CalendarJudgeEventSeo[]> {
  const calendar = readJsonFile<
    Array<{
      id?: number | string
      title?: string | null
      date_start?: string | null
      location?: string | null
      competition_type?: string | null
      judges?: string | null
      result_count?: number | null
      participants_count?: number | null
    }>
  >(path.join(ROOT, 'data/v1/indexes/calendar-index.json'))
  const byJudge = new Map<string, CalendarJudgeEventSeo[]>()
  if (!calendar) return byJudge

  for (const ev of calendar) {
    if (!ev?.id || !ev.judges) continue
    const names = parseJudgeNames(ev.judges)
    for (const judgeName of names) {
      if (renderedIds.has(judgeName)) continue
      const list = byJudge.get(judgeName) ?? []
      if (!list.some((item) => String(item.id) === String(ev.id))) {
        list.push({
          id: ev.id,
          title: ev.title || 'Состязание',
          date: ev.date_start || null,
          location: ev.location || null,
          competitionType: ev.competition_type || null,
          participantsCount: ev.result_count ?? ev.participants_count ?? null,
        })
      }
      byJudge.set(judgeName, list)
    }
  }
  return byJudge
}

function prerenderSportJudges(spaHtml: string, tracker: EntityWriteTracker): number {
  const summary = readJsonFile<{
    judges?: Array<{
      id?: string
      numeric_id?: number
      name?: string
      unique_events?: number
      unique_breeds?: number
      unique_dogs?: number
    }>
  }>(path.join(ROOT, 'data/v1/indexes/judges-summary.json'))
  const judges = summary?.judges || []
  const renderedIds = new Set<string>()
  let written = 0

  const writeSportJudgePage = (
    id: string,
    metaInput: Parameters<typeof sportJudgeMeta>[0],
  ): void => {
    const numericId = metaInput.numeric_id
    const judgeSlug = numericId != null ? String(numericId) : encodeURIComponent(id)
    const canonicalUrl = `${SITE_ORIGIN}/judges/${judgeSlug}/`
    const meta = sportJudgeMeta(metaInput)
    const html = applyMetaToSpaShell(spaHtml, {
      title: meta.title,
      description: meta.description,
      canonicalUrl,
      bodyHtml: buildSimpleEntityBodyHtml(meta),
      jsonLd: meta.jsonLd || breadcrumbJsonLd(meta.breadcrumbs),
      isHub: true,
    })
    writeEntityHtml(tracker, `judges/${judgeSlug}/index.html`, html)
    written++

    if (numericId != null && String(numericId) !== id) {
      const legacyRel = `judges/${staticSeoPathSegment(id)}/index.html`
      if (!tracker.has(legacyRel)) {
        writeEntityHtml(tracker, legacyRel, buildRedirectHtml(canonicalUrl))
      }
    }
  }

  for (const j of judges) {
    const id = j.id || j.name
    if (!id) continue
    renderedIds.add(id)
    const numericId = j.numeric_id ?? resolveSportJudgeNumericId(id)
    writeSportJudgePage(id, {
      id,
      numeric_id: numericId,
      name: j.name || id,
      unique_events: j.unique_events,
      unique_breeds: j.unique_breeds,
      unique_dogs: j.unique_dogs,
    })
  }

  // Fallback for judges appearing in event judge brigades / racing / team protocols without per-heat score sheets
  for (const [id, events] of loadCalendarOnlySportJudges(renderedIds).entries()) {
    const sorted = [...events].sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    const numericId = resolveSportJudgeNumericId(id)
    writeSportJudgePage(id, {
      id,
      numeric_id: numericId,
      name: id,
      unique_events: sorted.length,
      calendarEvents: sorted,
    })
  }
  return written
}

function prerenderDoninoDogs(spaHtml: string, tracker: EntityWriteTracker): number {
  const pairs = new Map<string, { name: string; breed: string }>()
  for (const file of ['donino/speed_records.json', 'donino/coursing_records.json']) {
    const doc = readJsonFile<
      | Array<{ name?: string; breed?: string }>
      | { records?: Array<{ name?: string; breed?: string }> }
    >(path.join(ROOT, 'data/v1', file))
    const rows = Array.isArray(doc) ? doc : doc?.records || []
    for (const row of rows) {
      if (!row?.name || !row?.breed) continue
      const key = `${row.name}\0${row.breed}`
      pairs.set(key, { name: row.name, breed: row.breed })
    }
  }
  let written = 0
  for (const dog of pairs.values()) {
    const meta = doninoMeta(dog)
    const html = applyMetaToSpaShell(spaHtml, {
      title: meta.title,
      description: meta.description,
      canonicalUrl: `${SITE_ORIGIN}/donino-dog/${encodeURIComponent(dog.name)}/${encodeURIComponent(dog.breed)}/`,
      bodyHtml: buildSimpleEntityBodyHtml(meta),
      jsonLd: meta.jsonLd || breadcrumbJsonLd(meta.breadcrumbs),
    })
    writeEntityHtml(
      tracker,
      `donino-dog/${staticSeoPathSegment(dog.name)}/${staticSeoPathSegment(dog.breed)}/index.html`,
      html,
    )
    written++
  }
  return written
}

function buildCalendarExhibitionLookup(): Map<
  string,
  {
    title?: string | null
    date?: string | null
    city?: string | null
    club?: string | null
    ranks?: string | null
    breeds?: string | null
  }
> {
  const map = new Map<
    string,
    {
      title?: string | null
      date?: string | null
      city?: string | null
      club?: string | null
      ranks?: string | null
      breeds?: string | null
    }
  >()
  const dir = path.join(ROOT, 'data/v1/shows/calendar-rkf')
  if (!fs.existsSync(dir)) return map
  for (const file of fs.readdirSync(dir)) {
    if (!/^\d{4}\.json$/.test(file)) continue
    const doc = readJsonFile<{
      exhibitions?: Array<{
        id?: number | string
        lc_exhibition_id?: number | string | null
        title?: string | null
        date?: string | null
        city?: string | null
        club?: string | null
        ranks?: string | null
        breeds?: string | null
      }>
    }>(path.join(dir, file))
    for (const e of doc?.exhibitions || []) {
      const info = {
        title: e.title,
        date: e.date,
        city: e.city,
        club: e.club,
        ranks: e.ranks,
        breeds: e.breeds,
      }
      if (e.id != null) {
        map.set(String(e.id), info)
      }
      if (e.lc_exhibition_id != null) {
        map.set(String(e.lc_exhibition_id), info)
      }
    }
  }
  return map
}

function prerenderExhibitions(spaHtml: string, tracker: EntityWriteTracker): number {
  // On by default after CDN slim/packs (~15k files est. with full set; under Pages 20k).
  // Disable with PRERENDER_EXHIBITIONS=0; optional PRERENDER_EXHIBITIONS_MAX.
  if (process.env.PRERENDER_EXHIBITIONS === '0') return 0

  const ids = loadExhibitionIdsForSitemap()
  const max =
    process.env.PRERENDER_EXHIBITIONS_MAX != null && process.env.PRERENDER_EXHIBITIONS_MAX !== ''
      ? Math.max(0, Number(process.env.PRERENDER_EXHIBITIONS_MAX) || 0)
      : Number.POSITIVE_INFINITY
  const cal = buildCalendarExhibitionLookup()
  const index = readJsonFile<Record<string, string>>(path.join(ROOT, 'data/v1/shows/index.json')) || {}
  let written = 0
  for (const id of ids) {
    if (written >= max) break
    const calMeta = cal.get(id)
    let dogCount: number | null = null
    let title = calMeta?.title || null
    let date = calMeta?.date || null
    let city = calMeta?.city || null
    let club = calMeta?.club || null

    let judges: string[] = []
    let breeds: string[] = []
    if (calMeta?.breeds) {
      breeds.push(calMeta.breeds)
    }

    const type1 = readJsonFile<{ dogs?: Array<{ show_date?: string; judge?: string; breed?: string }>; dogs_count?: number }>(
      path.join(ROOT, 'data/v1/shows/exhibitions', `${id}-type1.json`),
    )
    if (type1) {
      dogCount = Array.isArray(type1.dogs) ? type1.dogs.length : type1.dogs_count ?? null
      if (Array.isArray(type1.dogs)) {
        const firstDog = type1.dogs[0]
        if (!date && firstDog?.show_date) date = firstDog.show_date
        const jSet = new Set<string>()
        const bSet = new Set<string>()
        for (const d of type1.dogs) {
          if (d.judge) jSet.add(d.judge.replace(/[\-\s]+/g, ' ').trim())
          if (d.breed) bSet.add(d.breed.trim())
        }
        judges = Array.from(jSet)
        breeds = Array.from(new Set([...breeds, ...bSet]))
      }
    } else if (index[id]) {
      const fileEx = readJsonFile<{
        title?: string
        date?: string
        city?: string
        club?: string
        dogs?: Array<{ judge?: string; breed?: string }>
        results?: Array<{ judge?: string; breed?: string }>
      }>(path.join(ROOT, 'data/v1/shows', index[id]))
      if (fileEx) {
        title = title || fileEx.title || null
        date = date || fileEx.date || null
        city = city || fileEx.city || null
        club = club || fileEx.club || null
        dogCount =
          (Array.isArray(fileEx.dogs) && fileEx.dogs.length) ||
          (Array.isArray(fileEx.results) && fileEx.results.length) ||
          null
        const items = (Array.isArray(fileEx.dogs) && fileEx.dogs) || (Array.isArray(fileEx.results) && fileEx.results) || []
        const jSet = new Set<string>()
        const bSet = new Set<string>()
        for (const it of items) {
          if (it.judge) jSet.add(it.judge.replace(/[\-\s]+/g, ' ').trim())
          if (it.breed) bSet.add(it.breed.trim())
        }
        judges = Array.from(jSet)
        breeds = Array.from(new Set([...breeds, ...bSet]))
      }
    }

    if (!date && title) {
      const match = title.match(/(?:^|[^\d])(\d{2}\.\d{2}\.(?:\d{4}|\d{2}))(?:[^\d]|$)/)
      if (match) date = match[1]
    }
    if (!date && index[id]) {
      const matchFile = index[id].match(/(?:^|[^\d])(\d{2})(\d{2})(\d{2})(?:[^\d]|$)/)
      if (matchFile) {
        const [, d, m, y] = matchFile
        date = `${d}.${m}.20${y}`
      }
    }

    const meta = exhibitionMeta({
      id,
      title,
      date,
      city,
      dogCount,
      club,
      ranks: calMeta?.ranks,
      judges,
      breeds,
    })
    const html = applyMetaToSpaShell(spaHtml, {
      title: meta.title,
      description: meta.description,
      canonicalUrl: `${SITE_ORIGIN}/shows/exhibition/${id}/`,
      bodyHtml: buildSimpleEntityBodyHtml(meta),
      jsonLd: meta.jsonLd || breadcrumbJsonLd(meta.breadcrumbs),
    })
    writeEntityHtml(tracker, `shows/exhibition/${id}/index.html`, html)
    written++
  }
  if (ids.length > written) {
    console.warn(
      `[prerender-seo] exhibitions capped/skipped: candidates=${ids.length} written=${written} (optional PRERENDER_EXHIBITIONS_MAX; disable with PRERENDER_EXHIBITIONS=0)`,
    )
  }
  return written
}

function prerenderShowJudges(spaHtml: string, tracker: EntityWriteTracker): number {
  // On by default after CDN slim/packs. Disable with PRERENDER_SHOW_JUDGES=0.
  if (process.env.PRERENDER_SHOW_JUDGES === '0') return 0

  const raw = readJsonFile<
    | Array<{
        id?: string
        numeric_id?: number
        name?: string
        display_name?: string
        total_judged?: number
        unique_breeds?: number
        excellent_rate?: number
        city?: string
        cert_number?: number | string
        ranks?: string
        total_dogs?: number
        breeds?: string[]
        by_year?: Record<string, number>
        konura_url?: string
        photo_url?: string
      }>
    | {
        judges?: Array<{
          id?: string
          numeric_id?: number
          name?: string
          display_name?: string
          total_judged?: number
          unique_breeds?: number
          excellent_rate?: number
          city?: string
          cert_number?: number | string
          ranks?: string
          total_dogs?: number
          breeds?: string[]
          by_year?: Record<string, number>
          konura_url?: string
          photo_url?: string
        }>
      }
  >(path.join(ROOT, 'data/v1/shows/indexes/judges.json'))
  const judges = Array.isArray(raw) ? raw : raw?.judges || []
  const max =
    process.env.PRERENDER_SHOW_JUDGES_MAX != null && process.env.PRERENDER_SHOW_JUDGES_MAX !== ''
      ? Math.max(0, Number(process.env.PRERENDER_SHOW_JUDGES_MAX) || 0)
      : Number.POSITIVE_INFINITY

  const ranked = [...judges].sort((a, b) => (b.total_judged || 0) - (a.total_judged || 0))
  let written = 0
  for (const j of ranked) {
    if (written >= max) break
    const id = j.id
    if (!id) continue
    const numericId = j.numeric_id ?? resolveShowJudgeNumericId(id)
    const judgeSlug = numericId != null ? String(numericId) : encodeURIComponent(id)
    const canonicalUrl = `${SITE_ORIGIN}/shows/judges/${judgeSlug}/`

    const meta = showJudgeMeta({
      id,
      numeric_id: numericId,
      name: j.name,
      display_name: j.display_name,
      total_judged: j.total_judged,
      unique_breeds: j.unique_breeds,
      excellent_rate: j.excellent_rate,
      city: j.city,
      cert_number: j.cert_number,
      ranks: j.ranks,
      total_dogs: j.total_dogs,
      breeds: j.breeds,
      by_year: j.by_year,
      konura_url: j.konura_url,
      photo_url: j.photo_url,
    })
    const html = applyMetaToSpaShell(spaHtml, {
      title: meta.title,
      description: meta.description,
      canonicalUrl,
      bodyHtml: buildSimpleEntityBodyHtml(meta),
      jsonLd: meta.jsonLd || breadcrumbJsonLd(meta.breadcrumbs),
      isHub: true,
    })

    // Write canonical page under numeric slug (e.g. /shows/judges/1001/)
    writeEntityHtml(tracker, `shows/judges/${judgeSlug}/index.html`, html)
    written++

    // If numeric slug is used, write 301 static redirect at legacy path (/shows/judges/гаврилова|я|а/)
    if (numericId != null && String(numericId) !== id) {
      const legacyRel = `shows/judges/${staticSeoPathSegment(id)}/index.html`
      if (!tracker.has(legacyRel)) {
        writeEntityHtml(tracker, legacyRel, buildRedirectHtml(canonicalUrl))
      }
    }
  }
  if (judges.length > written) {
    console.warn(
      `[prerender-seo] show judges capped/skipped: candidates=${judges.length} written=${written} (optional PRERENDER_SHOW_JUDGES_MAX; disable with PRERENDER_SHOW_JUDGES=0)`,
    )
  }
  return written
}

function matchesPrerenderDoninoBreed(recordBreed: unknown, targetBreed: string): boolean {
  if (!recordBreed || !targetBreed) return false
  const r = String(recordBreed).toUpperCase().replace(/['"`’\-]/g, ' ').replace(/\s+/g, ' ').trim()
  const t = targetBreed.toUpperCase().replace(/['"`’\-]/g, ' ').replace(/\s+/g, ' ').trim()
  if (r === t) return true
  if ((r.includes('ИТАЛЬЯНСКАЯ') || r.includes('ЛЕВРЕТК')) && (t.includes('ИТАЛЬЯНСКАЯ') || t.includes('ЛЕВРЕТК'))) {
    return true
  }
  if (r.includes('ЧИРНЕКО') && t.includes('ЧИРНЕКО')) {
    return true
  }
  return r.includes(t) || t.includes(r)
}

function prerenderBreedHubs(spaHtml: string, tracker: EntityWriteTracker): number {
  const topPlacementPath = path.join(ROOT, 'data/v1/indexes/top-placement-2026.json')
  let topDogs: Array<{
    dog_id: number
    name_ru?: string | null
    name_lat?: string | null
    breed: string
    gold: number
    silver: number
    bronze: number
    total_starts: number
  }> = []
  if (fs.existsSync(topPlacementPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(topPlacementPath, 'utf8'))
      if (Array.isArray(parsed.items)) topDogs = parsed.items
    } catch {}
  }

  const speedDoc = readJsonFile<
    Array<{ name?: string; breed?: string; speed_km_h?: number; date?: string }>
  >(path.join(ROOT, 'data/v1/donino/speed_records.json'))
  const speedRows = Array.isArray(speedDoc) ? speedDoc : (speedDoc as any)?.records || []

  let written = 0
  for (const b of CORE_BREED_HUBS) {
    const breedUpper = b.canonicalKey.toUpperCase()
    const breedTop = topDogs
      .filter(
        (d) =>
          (d.breed || '').toUpperCase().includes(breedUpper) ||
          (d.breed || '').toUpperCase() === breedUpper,
      )
      .slice(0, 5)
      .map((d) => ({
        id: d.dog_id,
        name: d.name_ru || d.name_lat || 'Собака',
        starts: d.total_starts || 0,
        gold: d.gold || 0,
        silver: d.silver || 0,
        bronze: d.bronze || 0,
      }))

    const breedSpeeds = speedRows
      .filter((r) => matchesPrerenderDoninoBreed(r.breed, breedUpper))
      .slice(0, 3)
      .map((r) => ({
        name: r.name || '',
        speed_kmh: r.speed_km_h || 0,
        date: r.date,
      }))

    const meta = breedHubMeta({
      ...b,
      topDogs: breedTop,
      speedRecords: breedSpeeds,
    })

    const canonicalUrl = `${SITE_ORIGIN}/breeds/${b.slug}/`
    const html = applyMetaToSpaShell(spaHtml, {
      title: meta.title,
      description: meta.description,
      canonicalUrl,
      bodyHtml: buildSimpleEntityBodyHtml(meta),
      jsonLd: meta.jsonLd || breadcrumbJsonLd(meta.breadcrumbs),
      isHub: true,
    })

    writeHubHtml(tracker, `breeds/${b.slug}/index.html`, html)
    const redirectHtml = buildRedirectHtml(canonicalUrl)
    writeHubHtml(tracker, `breed/${b.slug}/index.html`, redirectHtml)
    writeHubHtml(tracker, `rating/${b.slug}/index.html`, redirectHtml)
    written++
  }
  return written
}

function prerenderStaticRedirects(tracker: EntityWriteTracker): number {
  const redirects: Array<{ path: string; target: string }> = [
    { path: '/procoursing', target: '/competitions/ranking/2026/' },
    { path: '/top', target: '/competitions/ranking/2026/' },
    { path: '/top-dogs', target: '/competitions/ranking/2026/' },
    { path: '/judges', target: '/competitions/judges/2026/' },
    { path: '/shows/champions', target: '/shows/ranking/2026/' },
    { path: '/shows/calendar', target: '/shows/archive/2026/' },
    { path: '/competitions/calendar', target: '/competitions/archive/2026/' },
    { path: '/competitions/2027', target: '/competitions/archive/2027/' },
    { path: '/calendar/2027', target: '/competitions/archive/2027/' },
    { path: '/coursing-records', target: '/speed-records/2026/' },
    { path: '/donino/records', target: '/speed-records/2026/' },
    { path: '/donino-championship', target: '/donino/championship/' },
    { path: '/donino/championship/standings', target: '/donino/championship/' },
    { path: '/donino/championship/analytics', target: '/donino/analytics/' },
    { path: '/breed', target: '/breeds/' },
  ]

  for (const r of redirects) {
    const canonicalUrl = `${SITE_ORIGIN}${r.target}`
    const html = buildRedirectHtml(canonicalUrl)
    const relPath = `${r.path.replace(/^\/|\/$/g, '')}/index.html`
    writeHubHtml(tracker, relPath, html)
  }
  return redirects.length
}

function main(): void {
  const started = Date.now()

  if (!fs.existsSync(DIST_INDEX)) {
    console.error(
      `[prerender-seo] Missing ${DIST_INDEX}. Run \`cd frontend && npm run build\` first.`,
    )
    process.exit(1)
  }

  const spaHtml = fs.readFileSync(DIST_INDEX, 'utf8')
  if (!spaHtml.includes('id="root"') && !spaHtml.includes("id='root'")) {
    console.error('[prerender-seo] frontend/dist/index.html has no #root — unexpected shell')
    process.exit(1)
  }

  // Stable asset loader script decoupled from Vite chunk hashes for ~25k long-tail entity pages.
  const bundleAssets = extractBundleAssets(spaHtml)
  const loaderScript = buildAssetLoaderScript(bundleAssets)
  const loaderOutPath = path.join(DIST, 'assets', 'loader.js')
  ensureDir(path.dirname(loaderOutPath))
  fs.writeFileSync(loaderOutPath, loaderScript, 'utf8')
  console.log(
    `[prerender-seo] Generated assets/loader.js (${Buffer.byteLength(loaderScript, 'utf8')} bytes, scripts=${bundleAssets.scripts.length}, css=${bundleAssets.css.length})`,
  )

  const argv = process.argv.slice(2)
  const hubsOnly = argv.includes('--hubs-only')
  const forceEntities = argv.includes('--force-entities')
  const stateInPath = parseCliValue(argv, '--state-in')
  const stateOutPath = parseCliValue(argv, '--state-out')
  const deltaOutPath = parseCliValue(argv, '--delta-out')
  const deleteOutPath = parseCliValue(argv, '--delete-out')
  const hubsOutPath = parseCliValue(argv, '--hubs-out')

  if (hubsOnly) {
    console.log('[prerender-seo] Running in --hubs-only mode (saving S3 storage & request billing)...')
  }

  const { map: prevState } = loadSeoState(stateInPath)
  const tracker = new EntityWriteTracker({
    prevState,
    forceAll: forceEntities,
    skipUnchangedDiskWrites: Boolean((deltaOutPath || stateOutPath) && !hubsOnly),
  })

  // Neutral shell kept for homepage, 404, and SPA fallback; other hubs & entities use /assets/loader.js.
  const shellForPages = buildNeutralSpaShell(spaHtml)
  const shellForEntities = buildEntitySpaShell(spaHtml)
  writeHubHtml(tracker, 'spa-shell/index.html', shellForPages)

  // Standalone 404 for Yandex Object Storage (error_document: 404.html)
  const html404 = build404Html(spaHtml)
  writeHubHtml(tracker, '404.html', html404)
  const public404 = path.join(ROOT, 'frontend/public/404.html')
  fs.writeFileSync(public404, html404, 'utf8')
  console.log(`[prerender-seo] Generated 404.html (${Buffer.byteLength(html404, 'utf8')} bytes)`)

  const hubs = prerenderHubs(shellForPages, shellForEntities, tracker)
  const breedHubs = prerenderBreedHubs(shellForEntities, tracker)
  const redirects = prerenderStaticRedirects(tracker)

  let competitionDogs = 0
  let showOnlyDogs = 0
  let events = 0
  let judges = 0
  let donino = 0
  let exhibitions = 0
  let showJudges = 0

  if (!hubsOnly) {
    const profilesDir = resolveProfilesDir()
    competitionDogs = prerenderCompetitionDogs(shellForEntities, profilesDir, tracker)
    showOnlyDogs = prerenderShowOnlyDogs(shellForEntities, tracker)
    events = prerenderEvents(shellForEntities, tracker)
    judges = prerenderSportJudges(shellForEntities, tracker)
    donino = prerenderDoninoDogs(shellForEntities, tracker)
    exhibitions = prerenderExhibitions(shellForEntities, tracker)
    showJudges = prerenderShowJudges(shellForEntities, tracker)
  }
  const dogs = competitionDogs + showOnlyDogs

  const deletedPaths = hubsOnly ? [] : tracker.getDeletedPaths()
  if (stateOutPath && !hubsOnly) {
    saveSeoState(stateOutPath, tracker.nextState)
  }
  if (deltaOutPath) {
    writeLineList(deltaOutPath, tracker.deltaPaths)
  }
  if (deleteOutPath) {
    writeLineList(deleteOutPath, deletedPaths)
  }
  if (hubsOutPath) {
    writeLineList(hubsOutPath, Array.from(new Set(tracker.hubDeltaPaths)))
  }

  // Ensure available-exhibitions.json is generated and placed into dist
  saveAvailableExhibitionsIndex()
  const availSrc = path.join(ROOT, 'data/v1/shows/indexes/available-exhibitions.json')
  const availDst = path.join(DIST, 'data/v1/shows/indexes/available-exhibitions.json')
  if (fs.existsSync(availSrc)) {
    ensureDir(path.dirname(availDst))
    fs.copyFileSync(availSrc, availDst)
  }

  // Ensure all sitemap*.xml and robots.txt are copied to dist for deployment
  const publicDir = path.join(ROOT, 'frontend/public')
  for (const file of fs.readdirSync(publicDir)) {
    if (file.startsWith('sitemap') && file.endsWith('.xml')) {
      const src = path.join(publicDir, file)
      const dst = path.join(DIST, file)
      fs.copyFileSync(src, dst)
      console.log(`[prerender-seo] Copied ${file} to dist (${fs.statSync(dst).size} bytes)`)
    }
  }

  const robotsSrc = path.join(ROOT, 'frontend/public/robots.txt')
  const robotsDst = path.join(DIST, 'robots.txt')
  if (fs.existsSync(robotsSrc)) {
    fs.copyFileSync(robotsSrc, robotsDst)
    console.log(`[prerender-seo] Copied robots.txt to dist (${fs.statSync(robotsDst).size} bytes)`)
  }

  const elapsed = Date.now() - started

  console.log(
    `[prerender-seo] hubs=${hubs} breedHubs=${breedHubs} redirects=${redirects} hubsDelta=${tracker.hubDeltaPaths.length} dogs=${dogs} (competition=${competitionDogs}, show-only=${showOnlyDogs}) events=${events} judges=${judges} donino=${donino} exhibitions=${exhibitions} showJudges=${showJudges} delta=${tracker.deltaPaths.length} unchanged=${tracker.unchangedCount} deleted=${deletedPaths.length} elapsed=${elapsed}ms`,
  )
}

main()
