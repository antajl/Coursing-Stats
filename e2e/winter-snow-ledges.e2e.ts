import { expect, test } from '@playwright/test'

test.describe('Winter snow ledges', () => {
  test('stay locked to cards during scroll and clear cleanly across route transitions', async ({ page }) => {
    await page.goto('/dog/5727/', { waitUntil: 'domcontentloaded' })
    const isWinterTheme = await page.evaluate(() => document.documentElement.dataset.theme === 'winter')
    test.skip(!isWinterTheme, 'Winter seasonal theme is disabled')
    await page.waitForSelector('[data-snow-frost="1"]', { timeout: 10_000 })
    await page.waitForFunction(() => {
      const layer = document.getElementById('winter-snow-ledge-layer')
      return Boolean(layer && layer.children.length > 0)
    }, { timeout: 10_000 })

    const checkAlignment = () => {
      const layer = document.getElementById('winter-snow-ledge-layer')
      if (!layer) return { ok: false, reason: 'missing layer', maxDiff: 999, cardsCount: 0, capsCount: 0 }
      const pos = window.getComputedStyle(layer).position
      const cardRects = Array.from(document.querySelectorAll('[data-snow-frost="1"]')).map((el) =>
        el.getBoundingClientRect(),
      )
      const capRects = Array.from(layer.children).map((el) => el.getBoundingClientRect())

      let maxDiff = 0
      for (const cap of capRects) {
        let best = 999
        for (const card of cardRects) {
          const dx = Math.abs(cap.left - card.left)
          const dy = Math.abs(cap.top + 12 - card.top)
          best = Math.min(best, Math.max(dx, dy))
        }
        maxDiff = Math.max(maxDiff, best)
      }

      return {
        ok: pos === 'absolute' && cardRects.length > 0 && capRects.length === cardRects.length && maxDiff <= 1.5,
        position: pos,
        maxDiff,
        cardsCount: cardRects.length,
        capsCount: capRects.length,
      }
    }

    const initialCheck = await page.evaluate(checkAlignment)
    expect(initialCheck.ok, JSON.stringify(initialCheck)).toBe(true)

    // Scroll down and verify alignment synchronously before any async timers
    const scrollCheck = await page.evaluate(() => {
      window.scrollTo(0, 600)
      const layer = document.getElementById('winter-snow-ledge-layer')!
      const cardRects = Array.from(document.querySelectorAll('[data-snow-frost="1"]')).map((el) =>
        el.getBoundingClientRect(),
      )
      const capRects = Array.from(layer.children).map((el) => el.getBoundingClientRect())

      let maxDiff = 0
      for (const cap of capRects) {
        let best = 999
        for (const card of cardRects) {
          const dx = Math.abs(cap.left - card.left)
          const dy = Math.abs(cap.top + 12 - card.top)
          best = Math.min(best, Math.max(dx, dy))
        }
        maxDiff = Math.max(maxDiff, best)
      }

      return { maxDiff, cardsCount: cardRects.length, capsCount: capRects.length }
    })
    expect(scrollCheck.capsCount).toBe(scrollCheck.cardsCount)
    expect(scrollCheck.maxDiff).toBeLessThanOrEqual(1.5)

    // Client-side navigation to breed page
    await page.evaluate(() => window.scrollTo(0, 0))
    const breedsLink = page.locator('a[href="/breeds/"]').first()
    if (await breedsLink.isVisible()) {
      await breedsLink.click()
    } else {
      const firstBreedLink = page.locator('main a[href*="/breed"]').first()
      await firstBreedLink.click()
    }

    await page.waitForURL(/\/breed/, { timeout: 10_000 })
    await page.waitForSelector('[data-snow-frost="1"]', { timeout: 10_000 })
    await page.waitForFunction(() => {
      const layer = document.getElementById('winter-snow-ledge-layer')
      const cards = document.querySelectorAll('[data-snow-frost="1"]')
      return Boolean(layer && cards.length > 0 && layer.children.length === cards.length)
    }, { timeout: 10_000 })

    const postNavCheck = await page.evaluate(checkAlignment)
    expect(postNavCheck.ok, JSON.stringify(postNavCheck)).toBe(true)
  })
})
