import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')

function walkMarkdown(dir: string): string[] {
  if (!fs.existsSync(dir)) return []
  const out: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walkMarkdown(fullPath))
    else if (entry.name.endsWith('.md')) out.push(fullPath)
  }
  return out
}

describe('documentation consistency and size guard', () => {
  it('keeps AGENTS.md under 20 KB', () => {
    const size = fs.statSync(path.join(ROOT, 'AGENTS.md')).size
    expect(size).toBeLessThan(20 * 1024)
  })

  it('keeps all markdown files in docs/ and .agents/ under 40 KB', () => {
    const files = [
      ...walkMarkdown(path.join(ROOT, 'docs')),
      ...walkMarkdown(path.join(ROOT, '.agents')),
    ]
    const oversized = files
      .map((f) => ({ file: path.relative(ROOT, f), size: fs.statSync(f).size }))
      .filter((x) => x.size >= 40 * 1024)

    expect(oversized).toEqual([])
  })

  it('lists every project skill from .agents/skills/ in docs/sheets/12-agent-skills.md', () => {
    const skillsDir = path.join(ROOT, '.agents/skills')
    if (!fs.existsSync(skillsDir)) return
    const skillNames = fs
      .readdirSync(skillsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)

    const sheetText = fs.readFileSync(
      path.join(ROOT, 'docs/sheets/12-agent-skills.md'),
      'utf8',
    )

    const missing = skillNames.filter((name) => !sheetText.includes(`\`${name}\``))
    expect(missing).toEqual([])
  })

  it('resolves all relative markdown links in core docs and skills', () => {
    const files = [
      path.join(ROOT, 'AGENTS.md'),
      path.join(ROOT, 'docs/MAP.md'),
      path.join(ROOT, 'docs/README.md'),
      path.join(ROOT, 'docs/ROADMAP.md'),
      path.join(ROOT, 'docs/GLOSSARY.md'),
      ...walkMarkdown(path.join(ROOT, 'docs/invariants')),
      ...walkMarkdown(path.join(ROOT, 'docs/sheets')),
      ...walkMarkdown(path.join(ROOT, 'docs/specs')),
      ...walkMarkdown(path.join(ROOT, '.agents/skills')),
    ]

    const agentsRoot = path.join(ROOT, '.agents')
    const hasAgentsSkills = fs.existsSync(path.join(agentsRoot, 'skills'))
    const broken: string[] = []
    const linkRe = /(?<!!)\[[^\]]*\]\(([^)]+)\)/g

    for (const file of files) {
      const raw = fs.readFileSync(file, 'utf8')
      const stripped = raw
        .replace(/```[\s\S]*?```/g, '')
        .replace(/`[^`]*`/g, '')
      let match: RegExpExecArray | null
      while ((match = linkRe.exec(stripped)) !== null) {
        const rawTarget = match[1].trim().split(/\s+/)[0]
        if (/^(https?:|mailto:|file:|#|conversation:)/i.test(rawTarget)) continue
        const target = rawTarget.split('#')[0]
        if (!target) continue
        const resolved = path.resolve(path.dirname(file), target)
        if (
          !hasAgentsSkills &&
          (resolved === agentsRoot || resolved.startsWith(agentsRoot + path.sep))
        ) {
          continue
        }
        if (!fs.existsSync(resolved)) {
          broken.push(`${path.relative(ROOT, file)} -> ${rawTarget}`)
        }
      }
    }

    expect(broken).toEqual([])
  })
})
