import fs from 'node:fs'
import path from 'node:path'
import type { Page } from '@playwright/test'

export type ViewportPreset = 'desktop' | 'mobile'

export const VIEWPORTS: Record<ViewportPreset, { width: number; height: number }> = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
}

export interface AuditOptions {
  viewport: ViewportPreset
  inspectSelector?: string
  aria?: boolean
  ariaSelector?: string
  shot?: boolean
  shotSelector?: string
  fullPage?: boolean
  shotDir?: string
  routeSlug?: string
}

export interface OverflowOffender {
  tag: string
  selector: string
  text: string
  overflowRightPx: number
}

export interface SmallTouchTarget {
  tag: string
  text: string
  width: number
  height: number
}

export interface ElementInspectInfo {
  selector: string
  found: boolean
  rect?: { x: number; y: number; width: number; height: number }
  fontSize?: string
  color?: string
  backgroundColor?: string
  padding?: string
  margin?: string
  gap?: string
  display?: string
  overflow?: string
  zIndex?: string
  childCount?: number
}

export interface PageAuditResult {
  viewport: ViewportPreset
  width: number
  height: number
  requestedUrl: string
  finalUrl: string
  title: string
  mainTextLength: number
  isNotFound: boolean
  pageErrors: string[]
  consoleErrors: string[]
  localFailedRequests: string[]
  externalFailedRequests: string[]
  scrollWidth: number
  innerWidth: number
  overflowPx: number
  overflowOffenders: OverflowOffender[]
  smallTouchCount: number
  smallTouchSamples: SmallTouchTarget[]
  inspect?: ElementInspectInfo
  ariaSnapshot?: string
  screenshotPath?: string
  durationMs: number
  ok: boolean
}

const IGNORED_CONSOLE_PATTERNS = [/mc\.yandex\.ru/i, /metrika/i, /ERR_BLOCKED_BY_CLIENT/i]

function isLocalOrigin(targetUrl: string): boolean {
  try {
    const parsed = new URL(targetUrl)
    return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'
  } catch {
    return false
  }
}

function sanitizeSlug(routeSlug: string): string {
  const cleaned = routeSlug
    .replace(/^https?:\/\/[^/]+/i, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return cleaned || 'home'
}

function capLines(text: string, maxLines: number): string {
  const lines = text.split(/\r?\n/)
  if (lines.length <= maxLines) return text
  return [...lines.slice(0, maxLines), `... (+${lines.length - maxLines} more lines)`].join('\n')
}

export async function auditPage(
  page: Page,
  url: string,
  options: AuditOptions,
): Promise<PageAuditResult> {
  const startedAt = Date.now()
  const vp = VIEWPORTS[options.viewport]
  await page.setViewportSize(vp)

  const pageErrors: string[] = []
  const consoleErrors: string[] = []
  const localFailedRequests: string[] = []
  const externalFailedRequests: string[] = []

  const onPageError = (err: Error) => {
    pageErrors.push(err.message || String(err))
  }
  const onConsole = (msg: { type: () => string; text: () => string }) => {
    if (msg.type() !== 'error') return
    const text = msg.text()
    if (IGNORED_CONSOLE_PATTERNS.some((re) => re.test(text))) return
    consoleErrors.push(text.slice(0, 240))
  }
  const onResponse = (res: { status: () => number; url: () => string }) => {
    const status = res.status()
    if (status < 400) return
    const reqUrl = res.url()
    const entry = `${status} ${reqUrl}`
    if (isLocalOrigin(reqUrl)) {
      localFailedRequests.push(entry)
    } else {
      externalFailedRequests.push(entry)
    }
  }

  page.on('pageerror', onPageError)
  page.on('console', onConsole)
  page.on('response', onResponse)

  try {
    try {
      await page.goto(url, { waitUntil: 'networkidle', timeout: 25000 })
    } catch {
      await page.waitForLoadState('domcontentloaded', { timeout: 10000 }).catch(() => {})
    }

    await page
      .waitForFunction(
        () => {
          const main = document.querySelector('main')
          if (!main) return false
          const text = (main.innerText || '').trim()
          return text.length > 0 && !/^(Загрузка|Loading)\.{0,3}$/i.test(text)
        },
        undefined,
        { timeout: 8000 },
      )
      .catch(() => {})

    const domData = await page.evaluate((viewportWidth: number) => {
      const main = document.querySelector('main')
      const mainText = (main?.textContent || '').trim()
      const h1Text = (document.querySelector('h1')?.textContent || '').trim()
      const isNotFound =
        /404|страница не найдена|not found/i.test(h1Text) ||
        /страница не найдена/i.test(mainText.slice(0, 200))

      const innerWidth = window.innerWidth
      const scrollWidth = document.documentElement.scrollWidth
      const overflowPx = Math.max(0, scrollWidth - innerWidth)

      const overflowOffenders: OverflowOffender[] = []
      if (overflowPx > 1) {
        const all = document.querySelectorAll('main *, header *, nav *')
        for (const el of all) {
          if (overflowOffenders.length >= 5) break
          const style = window.getComputedStyle(el)
          if (style.display === 'none' || style.visibility === 'hidden') continue
          const rect = el.getBoundingClientRect()
          if (rect.width === 0 || rect.height === 0) continue
          const over = Math.round(rect.right - innerWidth)
          if (over > 1) {
            const cls = typeof el.className === 'string'
              ? el.className.trim().split(/\s+/).slice(0, 2).join('.')
              : ''
            overflowOffenders.push({
              tag: el.tagName.toLowerCase(),
              selector: cls ? `${el.tagName.toLowerCase()}.${cls}` : el.tagName.toLowerCase(),
              text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40),
              overflowRightPx: over,
            })
          }
        }
      }

      let smallTouchCount = 0
      const smallTouchSamples: SmallTouchTarget[] = []
      if (viewportWidth <= 480) {
        const targets = document.querySelectorAll(
          'header a, header button, nav a, nav button, main a, main button, main [role="button"], main input:not([type="hidden"]), main select',
        )
        for (const el of targets) {
          const style = window.getComputedStyle(el)
          if (style.display === 'none' || style.visibility === 'hidden') continue
          const rect = el.getBoundingClientRect()
          if (rect.width === 0 || rect.height === 0) continue
          let effW = rect.width
          let effH = rect.height
          const before = window.getComputedStyle(el, '::before')
          if (before.content && before.content !== 'none' && before.position === 'absolute' && before.pointerEvents !== 'none') {
            const bw = Number.parseFloat(before.width)
            const bh = Number.parseFloat(before.height)
            if (Number.isFinite(bw) && bw > 0) effW = Math.max(effW, bw)
            if (Number.isFinite(bh) && bh > 0) effH = Math.max(effH, bh)
          }
          const w = Math.round(effW)
          const h = Math.round(effH)
          if (w < 44 || h < 44) {
            smallTouchCount += 1
            if (smallTouchSamples.length < 5) {
              const label =
                (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 32) ||
                el.tagName.toLowerCase()
              smallTouchSamples.push({ tag: el.tagName.toLowerCase(), text: label, width: w, height: h })
            }
          }
        }
      }

      return {
        title: document.title,
        finalUrl: window.location.href,
        mainTextLength: mainText.length,
        isNotFound,
        scrollWidth,
        innerWidth,
        overflowPx,
        overflowOffenders,
        smallTouchCount,
        smallTouchSamples,
      }
    }, vp.width)

    let inspect: ElementInspectInfo | undefined
    if (options.inspectSelector) {
      const sel = options.inspectSelector
      inspect = await page.evaluate((selector: string) => {
        const el = document.querySelector(selector)
        if (!el) return { selector, found: false }
        const r = el.getBoundingClientRect()
        const cs = window.getComputedStyle(el)
        return {
          selector,
          found: true,
          rect: {
            x: Math.round(r.x),
            y: Math.round(r.y),
            width: Math.round(r.width),
            height: Math.round(r.height),
          },
          fontSize: cs.fontSize,
          color: cs.color,
          backgroundColor: cs.backgroundColor,
          padding: cs.padding,
          margin: cs.margin,
          gap: cs.gap,
          display: cs.display,
          overflow: cs.overflow,
          zIndex: cs.zIndex,
          childCount: el.children.length,
        }
      }, sel)
    }

    let ariaSnapshot: string | undefined
    if (options.aria) {
      const target = options.ariaSelector ? page.locator(options.ariaSelector).first() : page.locator('main').first()
      if ((await target.count()) > 0) {
        const rawAria = await target.ariaSnapshot()
        ariaSnapshot = capLines(rawAria, 120)
      }
    }

    let screenshotPath: string | undefined
    if (options.shot) {
      const dir = options.shotDir || path.resolve(process.cwd(), '.tmp/ui-verify')
      fs.mkdirSync(dir, { recursive: true })
      const slug = sanitizeSlug(options.routeSlug || new URL(url).pathname)
      const filePath = path.join(dir, `${slug}-${options.viewport}.png`)
      if (options.shotSelector) {
        const loc = page.locator(options.shotSelector).first()
        if ((await loc.count()) === 0) {
          throw new Error(`--shot selector not found on page: ${options.shotSelector}`)
        }
        await loc.scrollIntoViewIfNeeded({ timeout: 5000 })
        await loc.screenshot({ path: filePath, timeout: 10000 })
      } else {
        await page.screenshot({ path: filePath, fullPage: Boolean(options.fullPage) })
      }
      screenshotPath = path.relative(process.cwd(), filePath).replace(/\\/g, '/')
    }

    const ok =
      pageErrors.length === 0 &&
      consoleErrors.length === 0 &&
      localFailedRequests.length === 0 &&
      domData.overflowPx <= 1 &&
      domData.mainTextLength > 0

    return {
      viewport: options.viewport,
      width: vp.width,
      height: vp.height,
      requestedUrl: url,
      ...domData,
      pageErrors,
      consoleErrors,
      localFailedRequests,
      externalFailedRequests,
      inspect,
      ariaSnapshot,
      screenshotPath,
      durationMs: Date.now() - startedAt,
      ok,
    }
  } finally {
    page.off('pageerror', onPageError)
    page.off('console', onConsole)
    page.off('response', onResponse)
  }
}
