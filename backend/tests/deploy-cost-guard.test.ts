import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import { shouldExcludePublishPath } from '../scripts/publish/publish-exclude.js'

const ROOT = path.resolve(__dirname, '../..')

describe('Yandex S3 deploy cost guard invariants', () => {
  const deployYml = fs.readFileSync(path.join(ROOT, '.github/workflows/deploy.yml'), 'utf8')
  const speedYml = fs.readFileSync(path.join(ROOT, '.github/workflows/update-speed-records.yml'), 'utf8')
  const applyDeltaPy = fs.readFileSync(path.join(ROOT, 'backend/scripts/ops/s3_apply_delta.py'), 'utf8')

  it('checks _seo-state.json.gz via head-object before downloading so transient errors fail closed', () => {
    expect(deployYml).toContain('aws s3api head-object --bucket "${S3_BUCKET}" --key "_seo-state.json.gz"')
    expect(deployYml).toContain('Aborting to prevent full entity re-upload')
  })

  it('enforces S3 Cost Guard circuit breaker before any S3 upload step', () => {
    const guardIdx = deployYml.indexOf('name: S3 Cost Guard (Verify Blast Radius)')
    const dataIncIdx = deployYml.indexOf('name: Deploy changed data files (Incremental)')
    const dataFullIdx = deployYml.indexOf('name: Deploy all data (Full Sync)')
    const frontendIdx = deployYml.indexOf('name: Deploy frontend to Yandex Object Storage')

    expect(guardIdx).toBeGreaterThan(-1)
    expect(guardIdx).toBeLessThan(dataIncIdx)
    expect(guardIdx).toBeLessThan(dataFullIdx)
    expect(guardIdx).toBeLessThan(frontendIdx)
    expect(deployYml).toContain('MAX_SAFE_SEO_DELTA=5000')
    expect(deployYml).toContain('[allow large seo]')
  })

  it('ignores non-production paths on push and tracks _frontend-deploy-sha.txt fail-closed', () => {
    expect(deployYml).toContain("'docs/**'")
    expect(deployYml).toContain("'backend/tests/**'")
    expect(deployYml).toContain('aws s3api head-object --bucket "${S3_BUCKET}" --key "_frontend-deploy-sha.txt"')
    expect(deployYml).toContain('aws s3api head-object --bucket "${S3_BUCKET}" --key "_data-deploy-sha.txt"')
  })

  it('routes both incremental and full data uploads through s3_apply_delta.py with --gzip-json (zero aws s3 sync data/v1/)', () => {
    const fullSyncSection = deployYml.slice(
      deployYml.indexOf('name: Deploy all data (Full Sync)'),
      deployYml.indexOf('name: Record deployed data SHA on S3'),
    )
    expect(fullSyncSection).toContain('s3_apply_delta.py')
    expect(fullSyncSection).toContain('--gzip-json')
    expect(fullSyncSection).toContain('publish-exclude.js')
    expect(fullSyncSection).toContain('shouldExcludePublishPath')
    expect(fullSyncSection).not.toContain('aws s3 sync data/v1/')

    expect(shouldExcludePublishPath('shows/protocols/1.json')).toBe(true)
    expect(shouldExcludePublishPath('shows/indexes/show-dog-lookup/0.json')).toBe(true)
    expect(shouldExcludePublishPath('shows/indexes/dog-ranking-2026.json')).toBe(false)
    expect(shouldExcludePublishPath('shows/indexes/dog-ranking-01.json')).toBe(true)

    const incSyncSection = deployYml.slice(
      deployYml.indexOf('name: Deploy changed data files (Incremental)'),
      deployYml.indexOf('name: Deploy all data (Full Sync)'),
    )
    expect(incSyncSection).toContain('s3_apply_delta.py')
    expect(incSyncSection).toContain('--gzip-json')
  })

  it('uses single list-objects-v2 --prefix "assets/" and s3_apply_delta.py --precompressed-gzip for frontend chunks', () => {
    const feSection = deployYml.slice(
      deployYml.indexOf('name: Deploy frontend to Yandex Object Storage'),
      deployYml.indexOf('name: Dry-run plan summary'),
    )
    expect(feSection).toContain('--prefix "assets/"')
    expect(feSection).toContain('--precompressed-gzip')
    expect(feSection).not.toContain('aws s3 sync frontend/dist/assets/')
  })

  it('uploads only git-changed files in update-speed-records workflow with gzip encoding', () => {
    expect(speedYml).toContain('git diff-tree --no-commit-id --name-only -r HEAD')
    expect(speedYml).toContain('--content-encoding gzip')
    expect(speedYml).not.toContain('--recursive')
  })

  it('maps JSON and web asset content-types and supports gzip flags + archive cache in s3_apply_delta.py', () => {
    expect(applyDeltaPy).toContain('".json": "application/json; charset=utf-8"')
    expect(applyDeltaPy).toContain('".html": "text/html; charset=utf-8"')
    expect(applyDeltaPy).toContain('guess_content_type')
    expect(applyDeltaPy).toContain('--gzip-json')
    expect(applyDeltaPy).toContain('--gzip-html')
    expect(applyDeltaPy).toContain('--precompressed-gzip')
    expect(applyDeltaPy).toContain('--archive-cache-control')
    expect(applyDeltaPy).toContain('UNCOMPRESSED_HTML_KEYS = {"index.html", "404.html", "spa-shell/index.html"}')
  })

  it('uses --gzip-html, 1h entity HTML cache, archive cache control, and stable content-hashed Vite chunk names', () => {
    const viteConfig = fs.readFileSync(path.join(ROOT, 'frontend/vite.config.ts'), 'utf8')
    expect(viteConfig).not.toMatch(/chunkFileNames:.*Date\.now/)
    expect(viteConfig).not.toMatch(/chunkFileNames:.*GITHUB_SHA/)
    expect(viteConfig).toContain('assets/[name]${cacheBust}-[hash].js')

    expect(deployYml).toContain('--gzip-html')
    expect(deployYml).toContain('--archive-cache-control "public, max-age=604800"')
    expect(deployYml).toContain('public, max-age=3600, stale-while-revalidate=86400')
    expect(deployYml).toContain('relKey.endsWith(".json")')
  })

  it('enforces CI timeouts, sparse-checkout, health checks, and removes dead tracker webhook registration', () => {
    const botYml = fs.readFileSync(path.join(ROOT, '.github/workflows/deploy-bot.yml'), 'utf8')
    const trackerYml = fs.readFileSync(path.join(ROOT, '.github/workflows/deploy-tracker-bot.yml'), 'utf8')

    for (const yml of [deployYml, botYml, trackerYml, speedYml]) {
      expect(yml).toContain('timeout-minutes:')
    }

    expect(deployYml).toContain('allow_large_seo:')
    expect(deployYml).toContain('inputs.allow_large_seo')
    expect(deployYml).toContain('--frozen-lockfile')

    for (const yml of [botYml, trackerYml]) {
      expect(yml).toContain('sparse-checkout:')
      expect(yml).toContain('concurrency:')
      expect(yml).toContain('/health')
    }

    expect(trackerYml).not.toContain('TRACKER_BOT_TOKEN')
    expect(trackerYml).not.toContain('setWebhook')

    expect(speedYml).toContain("steps.rkf_2027.outcome == 'failure'")
    expect(speedYml).toContain("steps.rkf_2026.outcome == 'failure'")
    expect(speedYml).toContain('public, max-age=3600, must-revalidate')
  })
})
