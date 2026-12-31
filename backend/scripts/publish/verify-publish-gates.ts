/**
 * Publish gates — fail before Pages deploy if CDN payload would be empty or oversized.
 *
 * Usage:
 *   npx tsx backend/scripts/publish/verify-publish-gates.ts
 *   npm run publish-gates
 *
 * Checks (against data/v1 by default, or --public for frontend/public/data/v1 after copy):
 * 1. competitions/*.json contain results_total > 0
 * 2. Key indexes are non-empty (placement/score/judges/years)
 * 3. Current-season top-placement has items if the year file exists
 * 4. No publishable file exceeds Cloudflare Pages ~25 MiB limit
 * 5. Writes data/v1/publish-manifest.json (summary + gates)
 *
 * See docs/21-DATA-ARCHITECTURE-RECOMMENDATIONS.md → R3
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { countDuplicateCompetitionGroups } from '../../lib/competition-fingerprint'
import {
  PUBLISH_EXCLUDE_PATTERNS,
  shouldExcludePublishPath,
} from './publish-exclude.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')

/** Cloudflare Pages soft limit per file; stay under with margin. */
export const MAX_PUBLISH_FILE_BYTES = Math.floor(24.5 * 1024 * 1024)

export { PUBLISH_EXCLUDE_PATTERNS }

type GateOk = { ok: true; label: string; detail: string }
type GateFail = { ok: false; label: string; detail: string }
type Gate = GateOk | GateFail

function shouldExclude(relativePath: string): boolean {
  return shouldExcludePublishPath(relativePath)
}

function walkFiles(dir: string, baseRel = ''): string[] {
  if (!fs.existsSync(dir)) return []
  const out: string[] = []
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = baseRel ? `${baseRel}/${ent.name}` : ent.name
    const full = path.join(dir, ent.name)
    if (ent.isDirectory()) {
      if (shouldExclude(rel)) continue
      out.push(...walkFiles(full, rel))
    } else if (ent.isFile()) {
      if (shouldExclude(rel)) continue
      out.push(rel)
    }
  }
  return out
}

function readJson(filePath: string): unknown {
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'))
}

function countCompetitionResults(dataRoot: string): { files: number; withResults: number; resultsTotal: number } {
  const comps = path.join(dataRoot, 'competitions')
  let files = 0
  let withResults = 0
  let resultsTotal = 0

  function walk(dir: string) {
    if (!fs.existsSync(dir)) return
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name)
      if (ent.isDirectory()) walk(full)
      else if (ent.name.endsWith('.json')) {
        files += 1
        try {
          const doc = readJson(full) as { results?: unknown[] }
          const n = Array.isArray(doc.results) ? doc.results.length : 0
          if (n > 0) {
            withResults += 1
            resultsTotal += n
          }
        } catch {
          // count as file; gate will still see resultsTotal
        }
      }
    }
  }
  walk(comps)
  return { files, withResults, resultsTotal }
}

function indexArrayLength(dataRoot: string, relPath: string, arrayKey: string): number | null {
  const full = path.join(dataRoot, relPath)
  if (!fs.existsSync(full)) return null
  const doc = readJson(full) as Record<string, unknown>
  if (arrayKey === '' && Array.isArray(doc)) return doc.length
  const arr = doc[arrayKey]
  if (Array.isArray(arr)) return arr.length
  if (typeof doc.count === 'number') return doc.count
  return null
}

function currentSeasonYear(): number {
  return new Date().getFullYear()
}

function sha256File(filePath: string): string {
  const hash = createHash('sha256')
  hash.update(fs.readFileSync(filePath))
  return hash.digest('hex')
}

function main() {
  const usePublic = process.argv.includes('--public')
  const dataRoot = usePublic
    ? path.join(ROOT, 'frontend/public/data/v1')
    : path.join(ROOT, 'data/v1')

  const labelRoot = usePublic ? 'frontend/public/data/v1' : 'data/v1'
  console.log(`\nPublish gates on ${labelRoot}…`)

  if (!fs.existsSync(dataRoot)) {
    console.error(`FATAL: missing ${labelRoot}`)
    process.exit(1)
  }

  const gates: Gate[] = []
  const results = countCompetitionResults(dataRoot)

  if (results.resultsTotal > 0) {
    gates.push({
      ok: true,
      label: 'competition_results',
      detail: `${results.resultsTotal} results in ${results.withResults}/${results.files} competition files`,
    })
  } else {
    gates.push({
      ok: false,
      label: 'competition_results',
      detail: `results_total=0 (${results.files} competition files) — indexes would be empty on CDN`,
    })
  }

  // Only when checking canonical data/v1 (not public copy) — competitions tree is source
  if (!usePublic) {
    const dupGroups = countDuplicateCompetitionGroups(path.join(dataRoot, 'competitions'))
    if (dupGroups === 0) {
      gates.push({
        ok: true,
        label: 'duplicate_events',
        detail: 'no duplicate protocol fingerprints',
      })
    } else {
      gates.push({
        ok: false,
        label: 'duplicate_events',
        detail: `${dupGroups} duplicate fingerprint group(s) — run npm run audit-duplicate-events`,
      })
    }
  }

  const requiredIndexes: Array<{ rel: string; key: string; label: string }> = [
    { rel: 'indexes/years.json', key: 'years', label: 'years' },
    { rel: 'indexes/top-placement-all.json', key: 'items', label: 'top-placement-all' },
    { rel: 'indexes/top-score-all.json', key: 'items', label: 'top-score-all' },
    { rel: 'indexes/judges-summary.json', key: 'judges', label: 'judges-summary' },
  ]

  for (const req of requiredIndexes) {
    const n = indexArrayLength(dataRoot, req.rel, req.key)
    if (n == null) {
      gates.push({ ok: false, label: req.label, detail: `missing ${req.rel}` })
    } else if (n <= 0) {
      gates.push({ ok: false, label: req.label, detail: `empty ${req.rel} (${req.key}.length=0)` })
    } else {
      gates.push({ ok: true, label: req.label, detail: `${req.rel}: ${n}` })
    }
  }

  const season = currentSeasonYear()
  const seasonRel = `indexes/top-placement-${season}.json`
  const seasonFull = path.join(dataRoot, seasonRel)
  const seasonCompsDir = path.join(dataRoot, 'competitions', String(season))
  const hasSeasonCompetitions =
    fs.existsSync(seasonCompsDir) &&
    fs.readdirSync(seasonCompsDir).some((f) => f.endsWith('.json'))
  if (fs.existsSync(seasonFull)) {
    const n = indexArrayLength(dataRoot, seasonRel, 'items')
    if ((n == null || n <= 0) && hasSeasonCompetitions) {
      gates.push({
        ok: false,
        label: `top-placement-${season}`,
        detail: `${seasonRel} exists but is empty while competitions/${season} has results — current season ranking broken`,
      })
    } else if (n == null || n <= 0) {
      gates.push({
        ok: true,
        label: `top-placement-${season}`,
        detail: `${seasonRel} empty (no competitions/${season} results yet)`,
      })
    } else {
      gates.push({ ok: true, label: `top-placement-${season}`, detail: `${n} dogs` })
    }
  } else {
    gates.push({
      ok: true,
      label: `top-placement-${season}`,
      detail: `file absent (ok early in a new year); all-time gate still applies`,
    })
  }

  // Shows: lean ranking for season should be non-empty if present
  const showSeasonRel = `shows/indexes/dog-ranking-${season}.json`
  if (fs.existsSync(path.join(dataRoot, showSeasonRel))) {
    const raw = readJson(path.join(dataRoot, showSeasonRel))
    let n = 0
    if (Array.isArray(raw)) n = raw.length
    else if (raw && typeof raw === 'object') {
      const o = raw as { dogs?: unknown[]; shards?: string[]; count?: number }
      if (typeof o.count === 'number') n = o.count
      else if (Array.isArray(o.dogs)) n = o.dogs.length
      else if (Array.isArray(o.shards)) n = o.shards.length > 0 ? 1 : 0 // shards present = ok structure
    }
    if (n <= 0) {
      gates.push({ ok: false, label: `show-ranking-${season}`, detail: `${showSeasonRel} empty` })
    } else {
      gates.push({ ok: true, label: `show-ranking-${season}`, detail: `entries/shards signal=${n}` })
    }
  }

  // Show ranking canonical integrity: no ranking file should contain alias IDs
  const showDetailsDir = path.join(dataRoot, 'shows/indexes/dog-details')
  const showIndexesDir = path.join(dataRoot, 'shows/indexes')
  if (fs.existsSync(showDetailsDir) && fs.existsSync(showIndexesDir)) {
    const aliasSet = new Set<string>()
    const readErrors: string[] = []
    for (let i = 0; i < 256; i++) {
      const shard = String(i).padStart(3, '0')
      const file = path.join(showDetailsDir, `${shard}.json`)
      if (!fs.existsSync(file)) continue
      try {
        const pack = readJson(file) as Record<string, unknown>
        for (const [id, val] of Object.entries(pack)) {
          if ((val as any).alias_to) aliasSet.add(id)
        }
      } catch (err) {
        readErrors.push(`dog-details/${shard}.json: ${err instanceof Error ? err.message : String(err)}`)
      }
    }

    let aliasRankingViolations = 0
    const rankingFiles = fs.readdirSync(showIndexesDir).filter((f) => /^dog-ranking-.*\.json$/.test(f))
    for (const f of rankingFiles) {
      try {
        const raw = readJson(path.join(showIndexesDir, f))
        const dogs: any[] = Array.isArray(raw) ? raw : (raw as any).dogs || (raw as any).items || []
        for (const d of dogs) {
          if (d.id && aliasSet.has(String(d.id))) {
            aliasRankingViolations++
          }
        }
      } catch (err) {
        readErrors.push(`${f}: ${err instanceof Error ? err.message : String(err)}`)
      }
    }

    if (readErrors.length > 0) {
      gates.push({
        ok: false,
        label: 'show_ranking_canonical_integrity',
        detail: `${readErrors.length} JSON read/parse errors (first: ${readErrors[0]})`,
      })
    } else if (aliasRankingViolations === 0) {
      gates.push({
        ok: true,
        label: 'show_ranking_canonical_integrity',
        detail: `all ${rankingFiles.length} show ranking files use 100% canonical dog IDs (0 aliases)`,
      })
    } else {
      gates.push({
        ok: false,
        label: 'show_ranking_canonical_integrity',
        detail: `found ${aliasRankingViolations} alias ID(s) inside show ranking files; run yarn enrich-show-dog-details`,
      })
    }
  }

  // Judges integrity: summary must match individual detail files
  const judgesSummaryRel = 'indexes/judges-summary.json'
  if (fs.existsSync(path.join(dataRoot, judgesSummaryRel))) {
    const summaryDoc = readJson(path.join(dataRoot, judgesSummaryRel)) as {
      judges?: Array<{ name: string; total_evaluations: number }>
    }
    const judgesList = summaryDoc?.judges || []
    let mismatches = 0
    for (const j of judgesList) {
      const key = Buffer.from(j.name, 'utf8')
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '')
      const detailPath = path.join(dataRoot, `indexes/judge-details/${key}.json`)
      if (!fs.existsSync(detailPath)) {
        mismatches++
        continue
      }
      const detailDoc = readJson(detailPath) as { total_evaluations?: number }
      if (detailDoc.total_evaluations !== j.total_evaluations) {
        mismatches++
      }
    }
    if (mismatches === 0) {
      gates.push({
        ok: true,
        label: 'judge_integrity',
        detail: `all ${judgesList.length} sport judges match detail files`,
      })
    } else {
      gates.push({
        ok: false,
        label: 'judge_integrity',
        detail: `${mismatches} judge(s) have mismatch between summary and detail`,
      })
    }
  }

  // Show judges cleanliness: judges.json must not contain breed names or variety fragments
  const showJudgesRel = 'shows/indexes/judges.json'
  if (fs.existsSync(path.join(dataRoot, showJudgesRel))) {
    const showJudges = readJson(path.join(dataRoot, showJudgesRel)) as Array<{ name?: string }>
    const suspectBreeds = [
      'овчарка', 'терьер', 'ретривер', 'бульдог', 'корги', 'шпиц', 'пудель', 'хаски', 'доберман',
      'ротвейлер', 'мопс', 'бигль', 'колли', 'шелти', 'мальтезе', 'басенджи', 'сиба', 'пинчер',
      'спаниель', 'такса', 'собака', 'мастиф', 'болонка', 'борзая', 'боксер', 'гриффон', 'дог',
      'зенненхунд', 'маламут', 'самоед', 'акита', 'шнауцер', 'булли', 'выжла', 'курцхаар'
    ]
    let corruptShowJudges = 0
    for (const j of showJudges) {
      const name = (j.name || '').toLowerCase()
      if (suspectBreeds.some((b) => name.includes(b))) {
        corruptShowJudges++
      }
    }
    if (corruptShowJudges === 0) {
      gates.push({
        ok: true,
        label: 'show_judges_cleanliness',
        detail: `all ${showJudges.length} show judges verified clean (0 breed fragments / noise)`,
      })
    } else {
      gates.push({
        ok: false,
        label: 'show_judges_cleanliness',
        detail: `found ${corruptShowJudges} corrupt breed entries in show judges; run backend/scripts/repair/purge-corrupted-judges.ts`,
      })
    }
  }

  // Gate: ensure zero non-empty owner PII in dog-profiles packs and consistent 1x show titles
  const dogProfilesDir = path.join(dataRoot, 'indexes/dog-profiles')
  if (fs.existsSync(dogProfilesDir)) {
    let ownerLeaks = 0
    for (const name of fs.readdirSync(dogProfilesDir)) {
      if (!name.endsWith('.json')) continue
      const pack = readJson(path.join(dogProfilesDir, name)) as { byId?: Record<string, { dog?: { owner?: unknown } }> }
      const entries = pack.byId ? Object.values(pack.byId) : [pack as { dog?: { owner?: unknown } }]
      for (const entry of entries) {
        const own = entry?.dog?.owner
        if (own != null && String(own).trim() !== '') ownerLeaks++
      }
    }
    gates.push(
      ownerLeaks === 0
        ? { ok: true, label: 'no_owner_pii', detail: '0 non-empty owner fields in dog-profiles' }
        : { ok: false, label: 'no_owner_pii', detail: `found ${ownerLeaks} non-empty owner values in dog-profiles` },
    )
  }

  const oversized: Array<{ path: string; bytes: number }> = []
  const fileEntries: Array<{ path: string; bytes: number; sha256?: string }> = []
  const relFiles = walkFiles(dataRoot)
  for (const rel of relFiles) {
    const full = path.join(dataRoot, rel)
    const st = fs.statSync(full)
    fileEntries.push({ path: rel.replace(/\\/g, '/'), bytes: st.size })
    if (st.size > MAX_PUBLISH_FILE_BYTES) {
      oversized.push({ path: rel.replace(/\\/g, '/'), bytes: st.size })
    }
  }

  if (oversized.length === 0) {
    gates.push({
      ok: true,
      label: 'max_file_size',
      detail: `all ${relFiles.length} publishable files ≤ ${MAX_PUBLISH_FILE_BYTES} bytes`,
    })
  } else {
    const list = oversized
      .map((f) => `${f.path} (${(f.bytes / (1024 * 1024)).toFixed(1)} MB)`)
      .join('; ')
    gates.push({
      ok: false,
      label: 'max_file_size',
      detail: `files exceed Pages limit (~24.5 MB): ${list}`,
    })
  }

  // Sample checksums for a few critical files (not all — keep CI fast)
  const criticalForHash = [
    'indexes/top-placement-all.json',
    'indexes/judges-summary.json',
    'manifest.json',
  ]
  const hashed = criticalForHash
    .filter((rel) => fs.existsSync(path.join(dataRoot, rel)))
    .map((rel) => ({
      path: rel,
      bytes: fs.statSync(path.join(dataRoot, rel)).size,
      sha256: sha256File(path.join(dataRoot, rel)),
    }))

  const failed = gates.filter((g): g is GateFail => !g.ok)
  for (const g of gates) {
    console.log(`  ${g.ok ? '✓' : '✗'} ${g.label}: ${g.detail}`)
  }

  const manifest = {
    schema: 'coursing-stats/publish-manifest-v1',
    built_at: new Date().toISOString(),
    root: labelRoot,
    gates: Object.fromEntries(gates.map((g) => [g.label, { ok: g.ok, detail: g.detail }])),
    competition_results: results,
    critical_files: hashed,
    publishable_file_count: relFiles.length,
    oversized,
    max_file_bytes: MAX_PUBLISH_FILE_BYTES,
    exclude_patterns: [...PUBLISH_EXCLUDE_PATTERNS],
  }

  // Always write manifest next to canonical data/v1 (even when checking --public)
  const manifestPath = path.join(ROOT, 'data/v1/publish-manifest.json')
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf-8')
  console.log(`  wrote data/v1/publish-manifest.json`)

  if (failed.length > 0) {
    console.error(`\nFATAL: ${failed.length} publish gate(s) failed — do not deploy`)
    process.exit(1)
  }

  console.log('\n✓ publish gates passed')
}

main()
