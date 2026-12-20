import { describe, it, expect, beforeEach } from 'vitest'
import { parseBreedsTabParam, BREEDS_TAB_IDS } from './useBreedsTab'
import { getLastSectionTab, setLastSectionTab, getSectionLink } from '../../lib/navState'

describe('parseBreedsTabParam', () => {
  it('returns the requested tab for valid values', () => {
    expect(parseBreedsTabParam('catalog')).toBe('catalog')
    expect(parseBreedsTabParam('analytics')).toBe('analytics')
  })

  it('falls back to catalog for missing or invalid values', () => {
    expect(parseBreedsTabParam(null)).toBe('catalog')
    expect(parseBreedsTabParam('')).toBe('catalog')
    expect(parseBreedsTabParam('nonexistent')).toBe('catalog')
  })

  it('covers every declared tab id', () => {
    for (const id of BREEDS_TAB_IDS) {
      expect(parseBreedsTabParam(id)).toBe(id)
    }
  })
})

describe('navState breeds section', () => {
  let mockStore: Record<string, string> = {}

  beforeEach(() => {
    mockStore = {}
    globalThis.window = {
      localStorage: {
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
      } as unknown as Storage,
    } as unknown as Window & typeof globalThis
  })

  it('defaults breeds tab to catalog', () => {
    expect(getLastSectionTab('breeds')).toBe('catalog')
    expect(getSectionLink('breeds')).toBe('/breeds/?tab=catalog')
  })

  it('persists the last breeds tab and drives the nav link', () => {
    setLastSectionTab('breeds', 'analytics')
    expect(getLastSectionTab('breeds')).toBe('analytics')
    expect(getSectionLink('breeds')).toBe('/breeds/?tab=analytics')
  })

  it('ignores invalid breeds tab values', () => {
    setLastSectionTab('breeds', 'charts')
    expect(getLastSectionTab('breeds')).toBe('catalog')
  })
})