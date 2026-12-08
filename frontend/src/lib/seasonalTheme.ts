import { useEffect, useState } from 'react'

export type SeasonalTheme = 'default' | 'winter'
export type HeroVariant = 'desktop' | 'mobile' | 'mobile-480'
export type BrandLogoVariant = 'full' | 'badge'

/**
 * Единый рубильник сезонной темы сайта.
 * Чтобы полностью вернуть эталонную кремовую тему (#f5f1e8, см. docs/invariants/references/ui-shell-and-themes.md)
 * и скрыть переключатель, достаточно поменять значение на 'default' (и убрать early-init скрипт в frontend/index.html).
 */
export const SEASONAL_THEME: SeasonalTheme = 'winter'

const THEME_STORAGE_KEY = 'cs:winter-theme'

const THEME_META_COLOR: Record<SeasonalTheme, string> = {
  default: '#F5F1E8',
  winter: '#EDF2F7',
}

const HERO_FILES: Record<SeasonalTheme, Record<HeroVariant, string>> = {
  default: {
    desktop: '/assets/hero/background.webp',
    mobile: '/assets/hero/background-mobile.webp',
    'mobile-480': '/assets/hero/background-mobile-480.webp',
  },
  winter: {
    desktop: '/assets/hero/background-winter.webp',
    mobile: '/assets/hero/background-winter-mobile.webp',
    'mobile-480': '/assets/hero/background-winter-mobile-480.webp',
  },
}

const BRAND_LOGOS: Record<SeasonalTheme, Record<BrandLogoVariant, string>> = {
  default: {
    full: '/assets/brand/logo.svg',
    badge: '/assets/brand/logo-badge.svg',
  },
  winter: {
    full: '/assets/brand/logo-winter.svg',
    badge: '/assets/brand/logo-badge-winter.svg',
  },
}

const listeners = new Set<() => void>()

function readInitialWinterEnabled(): boolean {
  if (SEASONAL_THEME !== 'winter' || typeof window === 'undefined') return false
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (stored === '0') return false
    if (stored === '1') return true
  } catch {
    // Ignore storage access restrictions
  }
  return true
}

let winterEnabledState = readInitialWinterEnabled()

function getActiveTheme(): SeasonalTheme {
  return SEASONAL_THEME === 'winter' && winterEnabledState ? 'winter' : 'default'
}

function getSnowEnabled(): boolean {
  if (getActiveTheme() !== 'winter') return false
  if (typeof window === 'undefined') return true
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

function applyThemeToDom(theme: SeasonalTheme): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (theme === 'winter') {
    root.dataset.theme = 'winter'
  } else {
    delete root.dataset.theme
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]')
  if (metaTheme) {
    metaTheme.setAttribute('content', THEME_META_COLOR[theme])
  }
}

function notifyListeners(): void {
  for (const listener of listeners) {
    listener()
  }
}

export function setWinterThemeEnabled(next: boolean): void {
  winterEnabledState = next
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next ? '1' : '0')
    } catch {
      // Ignore storage access restrictions
    }
  }
  applyThemeToDom(getActiveTheme())
  notifyListeners()
}

export function toggleWinterTheme(): void {
  setWinterThemeEnabled(!winterEnabledState)
}

export function heroImageUrl(variant: HeroVariant, theme: SeasonalTheme = getActiveTheme()): string {
  return HERO_FILES[theme][variant]
}

export function brandLogoUrl(variant: BrandLogoVariant, theme: SeasonalTheme = getActiveTheme()): string {
  return BRAND_LOGOS[theme][variant]
}

export function initSeasonalTheme(): void {
  applyThemeToDom(getActiveTheme())
}

export function useSeasonalTheme() {
  const [activeTheme, setActiveTheme] = useState<SeasonalTheme>(getActiveTheme)

  useEffect(() => {
    const sync = () => setActiveTheme(getActiveTheme())
    listeners.add(sync)
    sync()
    return () => {
      listeners.delete(sync)
    }
  }, [])

  const isWinter = activeTheme === 'winter'

  return {
    theme: activeTheme,
    isSeasonalAvailable: SEASONAL_THEME === 'winter',
    isWinter,
    snowEnabled: isWinter && getSnowEnabled(),
    toggleWinter: toggleWinterTheme,
    heroImageUrl: (variant: HeroVariant) => HERO_FILES[activeTheme][variant],
    brandLogoUrl: (variant: BrandLogoVariant) => BRAND_LOGOS[activeTheme][variant],
  }
}
