import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

describe('seasonalTheme', () => {
  const origWindow = globalThis.window
  const origDocument = globalThis.document

  let mockStore: Record<string, string>
  let dataset: Record<string, string | undefined>
  let metaContent: string

  beforeEach(() => {
    vi.resetModules()
    mockStore = {}
    dataset = {}
    metaContent = '#F5F1E8'

    const mockLocalStorage = {
      getItem: (key: string) => mockStore[key] ?? null,
      setItem: (key: string, value: string) => {
        mockStore[key] = String(value)
      },
      removeItem: (key: string) => {
        delete mockStore[key]
      },
      clear: () => {
        mockStore = {}
      },
    }

    globalThis.window = {
      localStorage: mockLocalStorage as unknown as Storage,
      matchMedia: () => ({ matches: false }) as MediaQueryList,
    } as unknown as Window & typeof globalThis

    globalThis.document = {
      documentElement: { dataset },
      querySelector: (selector: string) => {
        if (selector === 'meta[name="theme-color"]') {
          return {
            setAttribute: (_attr: string, value: string) => {
              metaContent = value
            },
          } as unknown as Element
        }
        return null
      },
    } as unknown as Document
  })

  afterEach(() => {
    globalThis.window = origWindow
    globalThis.document = origDocument
  })

  it('exposes winter as active seasonal theme and resolves winter assets', async () => {
    const mod = await import('./seasonalTheme')
    expect(mod.SEASONAL_THEME).toBe('winter')

    expect(mod.heroImageUrl('desktop', 'winter')).toBe('/assets/hero/background-winter.webp')
    expect(mod.heroImageUrl('mobile', 'winter')).toBe('/assets/hero/background-winter-mobile.webp')
    expect(mod.heroImageUrl('mobile-480', 'winter')).toBe('/assets/hero/background-winter-mobile-480.webp')

    expect(mod.heroImageUrl('desktop', 'default')).toBe('/assets/hero/background.webp')
    expect(mod.heroImageUrl('mobile', 'default')).toBe('/assets/hero/background-mobile.webp')
    expect(mod.heroImageUrl('mobile-480', 'default')).toBe('/assets/hero/background-mobile-480.webp')

    expect(mod.brandLogoUrl('full', 'winter')).toBe('/assets/brand/logo-winter.svg')
    expect(mod.brandLogoUrl('badge', 'winter')).toBe('/assets/brand/logo-badge-winter.svg')
    expect(mod.brandLogoUrl('full', 'default')).toBe('/assets/brand/logo.svg')
    expect(mod.brandLogoUrl('badge', 'default')).toBe('/assets/brand/logo-badge.svg')
  })

  it('initializes winter theme on DOM when storage has no opt-out', async () => {
    const mod = await import('./seasonalTheme')
    mod.initSeasonalTheme()

    expect(dataset.theme).toBe('winter')
    expect(metaContent).toBe('#EDF2F7')
  })

  it('toggles cleanly between winter and default theme and persists choice', async () => {
    const mod = await import('./seasonalTheme')
    mod.initSeasonalTheme()
    expect(dataset.theme).toBe('winter')

    mod.setWinterThemeEnabled(false)
    expect(dataset.theme).toBeUndefined()
    expect(metaContent).toBe('#F5F1E8')
    expect(mockStore['cs:winter-theme']).toBe('0')

    mod.toggleWinterTheme()
    expect(dataset.theme).toBe('winter')
    expect(metaContent).toBe('#EDF2F7')
    expect(mockStore['cs:winter-theme']).toBe('1')
  })

  it('respects stored opt-out on module initialization', async () => {
    mockStore['cs:winter-theme'] = '0'
    const mod = await import('./seasonalTheme')
    mod.initSeasonalTheme()

    expect(dataset.theme).toBeUndefined()
    expect(metaContent).toBe('#F5F1E8')
  })
})
