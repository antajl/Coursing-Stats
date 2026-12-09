import { expect, test } from '@playwright/test'
import { auditPage, type ViewportPreset } from './helpers/pageAudit'

const CORE_ROUTES = [
  '/',
  '/competitions/ranking/2026/',
  '/shows/ranking/2026/',
  '/speed-records/2026/',
  '/breeds/',
]

for (const route of CORE_ROUTES) {
  test(`smoke audit ${route}`, async ({ page }, testInfo) => {
    const viewport = (testInfo.project.name === 'mobile' ? 'mobile' : 'desktop') as ViewportPreset
    const result = await auditPage(page, route, { viewport })

    expect(result.pageErrors, `pageErrors on ${route}`).toEqual([])
    expect(result.consoleErrors, `consoleErrors on ${route}`).toEqual([])
    expect(result.localFailedRequests, `localFailedRequests on ${route}`).toEqual([])
    expect(result.overflowPx, `horizontal overflow on ${route}`).toBeLessThanOrEqual(1)
    expect(result.mainTextLength, `main text length on ${route}`).toBeGreaterThan(20)
    expect(result.isNotFound, `unexpected 404 on ${route}`).toBe(false)
    await expect(page.locator('main')).toBeVisible()

    if (route === '/') {
      await expect(page.locator('nav').first()).toBeVisible()
    }
  })
}
