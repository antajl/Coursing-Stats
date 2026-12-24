import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const robotsPath = path.join(ROOT, 'frontend/public/robots.txt')

describe('robots.txt', () => {
  it('exists in frontend/public', () => {
    expect(fs.existsSync(robotsPath)).toBe(true)
  })

  it('allows crawl, points to sitemap, blocks admin/auth', () => {
    const text = fs.readFileSync(robotsPath, 'utf8')
    expect(text).toMatch(/User-agent:\s*\*/i)
    expect(text).toMatch(/Allow:\s*\//i)
    expect(text).toContain('Sitemap: https://coursing-stats.ru/sitemap-index.xml')
    expect(text).toMatch(/Disallow:\s*\/admin/i)
    expect(text).toMatch(/Disallow:\s*\/login/i)
    expect(text).toMatch(/Disallow:\s*\/account/i)
  })

  it('declares Yandex Clean-param and omits deprecated Host directive', () => {
    const text = fs.readFileSync(robotsPath, 'utf8')
    expect(text).toMatch(/^Clean-param:\s+.*utm_source.*_csrb.*name\s+\/$/m)
    expect(text).not.toMatch(/^Host:/mi)
  })

  it('allows AI search, blocks SEO scrapers, and allowlists hubs for AI training crawlers', () => {
    const text = fs.readFileSync(robotsPath, 'utf8')
    expect(text).toMatch(/User-agent:\s*Google-Extended\s+Allow:\s*\//i)
    expect(text).toMatch(/User-agent:\s*ChatGPT-User\s+Allow:\s*\//i)
    for (const bot of ['Bytespider', 'AhrefsBot', 'SemrushBot', 'CCBot']) {
      expect(text).toMatch(new RegExp(`User-agent:\\s*${bot}\\s+Disallow:\\s*\\/`, 'i'))
    }
    const aiTrainingBlock = text.match(
      /User-agent:\s*GPTBot[\s\S]*?Disallow:\s*\//i,
    )?.[0]
    expect(aiTrainingBlock).toBeTruthy()
    for (const bot of ['GPTBot', 'ClaudeBot', 'anthropic-ai', 'Applebot-Extended', 'meta-externalagent']) {
      expect(aiTrainingBlock).toMatch(new RegExp(`User-agent:\\s*${bot}\\b`, 'i'))
    }
    for (const path of ['/$', '/llms.txt', '/llms-full.txt', '/guide/', '/breeds/', '/competitions/ranking/']) {
      expect(aiTrainingBlock).toContain(`Allow: ${path}`)
    }
    expect(aiTrainingBlock).not.toMatch(/Allow:\s*\/(?:\r?\n|$)/)
    expect(aiTrainingBlock).toMatch(/Disallow:\s*\/\s*$/m)
  })
})
