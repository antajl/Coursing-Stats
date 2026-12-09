import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { chromium } from '@playwright/test'
import { auditPage, type PageAuditResult, type ViewportPreset } from '../../../e2e/helpers/pageAudit.js'

interface CliConfig {
  route: string
  baseUrl: string
  viewports: ViewportPreset[]
  inspectSelector?: string
  aria: boolean
  ariaSelector?: string
  shot: boolean
  shotSelector?: string
  fullPage: boolean
  strictTouch: boolean
  json: boolean
}

function parseArgs(argv: string[]): CliConfig {
  let route = '/'
  let baseUrl = 'http://localhost:5173'
  let viewportArg = 'both'
  let inspectSelector: string | undefined
  let aria = false
  let ariaSelector: string | undefined
  let shot = false
  let shotSelector: string | undefined
  let fullPage = false
  let strictTouch = false
  let json = false

  for (const arg of argv) {
    if (arg.startsWith('--viewport=')) {
      viewportArg = arg.slice('--viewport='.length).toLowerCase()
    } else if (arg.startsWith('--inspect=')) {
      inspectSelector = arg.slice('--inspect='.length)
    } else if (arg === '--aria') {
      aria = true
    } else if (arg.startsWith('--aria=')) {
      aria = true
      ariaSelector = arg.slice('--aria='.length)
    } else if (arg === '--shot') {
      shot = true
    } else if (arg.startsWith('--shot=')) {
      shot = true
      shotSelector = arg.slice('--shot='.length)
    } else if (arg === '--full') {
      fullPage = true
    } else if (arg === '--strict-touch') {
      strictTouch = true
    } else if (arg === '--json') {
      json = true
    } else if (arg.startsWith('--url=')) {
      baseUrl = arg.slice('--url='.length).replace(/\/+$/, '')
    } else if (!arg.startsWith('-')) {
      route = arg
    }
  }

  if (!route.startsWith('http://') && !route.startsWith('https://')) {
    if (!route.startsWith('/')) route = `/${route}`
  }

  const viewports: ViewportPreset[] =
    viewportArg === 'desktop'
      ? ['desktop']
      : viewportArg === 'mobile'
        ? ['mobile']
        : ['desktop', 'mobile']

  return {
    route,
    baseUrl,
    viewports,
    inspectSelector,
    aria,
    ariaSelector,
    shot,
    shotSelector,
    fullPage,
    strictTouch,
    json,
  }
}

async function isServerUp(url: string): Promise<boolean> {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 1500)
    const res = await fetch(url, { signal: controller.signal })
    clearTimeout(timer)
    return res.status < 500
  } catch {
    return false
  }
}

async function waitForServer(url: string, timeoutMs = 25000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (await isServerUp(url)) return
    await new Promise((r) => setTimeout(r, 400))
  }
  throw new Error(`Timed out waiting for Vite server at ${url}`)
}

function stopProcessTree(child: ChildProcess | null): void {
  if (!child || !child.pid) return
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  } else {
    try {
      process.kill(-child.pid, 'SIGKILL')
    } catch {
      child.kill('SIGKILL')
    }
  }
}

function formatReport(
  config: CliConfig,
  serverMode: string,
  results: PageAuditResult[],
  strictTouch: boolean,
): { text: string; allOk: boolean } {
  const allOk = results.every((r) => r.ok && (!strictTouch || r.smallTouchCount === 0))
  const status = allOk ? '[PASS]' : '[FAIL]'
  const lines: string[] = [
    `${status} route=${config.route} | server=${serverMode} (${config.baseUrl})`,
  ]

  for (const r of results) {
    const vpOk = r.ok && (!strictTouch || r.smallTouchCount === 0)
    const tag = vpOk ? 'OK' : 'FAIL'
    const parts = [
      `pageErr=${r.pageErrors.length}`,
      `consoleErr=${r.consoleErrors.length}`,
      `local4xx=${r.localFailedRequests.length}`,
      `overflow=${r.overflowPx}px`,
      `text=${r.mainTextLength}ch`,
      `time=${r.durationMs}ms`,
    ]
    if (r.viewport === 'mobile') parts.push(`smallTouch=${r.smallTouchCount}`)
    if (r.isNotFound) parts.push('NOT_FOUND=true')
    lines.push(`- ${r.viewport} (${r.width}x${r.height}) [${tag}]: ${parts.join(' ')}`)

    for (const err of r.pageErrors.slice(0, 3)) lines.push(`  pageError: ${err}`)
    for (const err of r.consoleErrors.slice(0, 3)) lines.push(`  consoleError: ${err}`)
    for (const req of r.localFailedRequests.slice(0, 3)) lines.push(`  localFailed: ${req}`)
    if (r.overflowOffenders.length > 0) {
      for (const off of r.overflowOffenders) {
        lines.push(`  overflow: ${off.selector} (+${off.overflowRightPx}px) "${off.text}"`)
      }
    }
    if (r.smallTouchSamples.length > 0) {
      const sampleStr = r.smallTouchSamples
        .map((s) => `${s.tag} "${s.text}" (${s.width}x${s.height})`)
        .join('; ')
      lines.push(`  touchWarn(<44px): ${sampleStr}`)
    }
    if (r.inspect) {
      if (!r.inspect.found) {
        lines.push(`  inspect(${r.inspect.selector}): NOT FOUND`)
      } else {
        const rect = r.inspect.rect!
        lines.push(
          `  inspect(${r.inspect.selector}): ${rect.width}x${rect.height} at (${rect.x},${rect.y}) display=${r.inspect.display} font=${r.inspect.fontSize} pad=${r.inspect.padding} gap=${r.inspect.gap} bg=${r.inspect.backgroundColor} color=${r.inspect.color}`,
        )
      }
    }
    if (r.screenshotPath) lines.push(`  shot: ${r.screenshotPath}`)
    if (r.ariaSnapshot) {
      lines.push(`  ariaSnapshot:`)
      for (const l of r.ariaSnapshot.split('\n')) lines.push(`    ${l}`)
    }
  }

  return { text: lines.join('\n'), allOk }
}

async function main(): Promise<void> {
  const config = parseArgs(process.argv.slice(2))
  const targetUrl = config.route.startsWith('http')
    ? config.route
    : `${config.baseUrl}${config.route}`

  let spawnedServer: ChildProcess | null = null
  let serverMode = 'reused'

  try {
    const alreadyRunning = await isServerUp(config.baseUrl)
    if (!alreadyRunning) {
      const parsed = new URL(config.baseUrl)
      const port = parsed.port || '5173'
      serverMode = 'spawned'
      spawnedServer = spawn(`yarn --cwd frontend dev --port ${port} --strictPort`, {
        shell: true,
        stdio: 'ignore',
        detached: process.platform !== 'win32',
      })
      await waitForServer(config.baseUrl)
    }

    const browser = await chromium.launch({ headless: true })
    const results: PageAuditResult[] = []

    try {
      for (const viewport of config.viewports) {
        const context = await browser.newContext()
        const page = await context.newPage()
        try {
          const res = await auditPage(page, targetUrl, {
            viewport,
            inspectSelector: config.inspectSelector,
            aria: config.aria,
            ariaSelector: config.ariaSelector,
            shot: config.shot,
            shotSelector: config.shotSelector,
            fullPage: config.fullPage,
            routeSlug: config.route,
          })
          results.push(res)
        } finally {
          await context.close()
        }
      }
    } finally {
      await browser.close()
    }

    if (config.json) {
      console.log(JSON.stringify({ route: config.route, serverMode, results }, null, 2))
      const allOk = results.every((r) => r.ok && (!config.strictTouch || r.smallTouchCount === 0))
      process.exitCode = allOk ? 0 : 1
    } else {
      const report = formatReport(config, serverMode, results, config.strictTouch)
      console.log(report.text)
      process.exitCode = report.allOk ? 0 : 1
    }
  } finally {
    stopProcessTree(spawnedServer)
  }
}

main().catch((err) => {
  console.error('[FAIL] check-page error:', err instanceof Error ? err.message : String(err))
  process.exit(1)
})
