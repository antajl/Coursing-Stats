import { DEFAULT_ACTIVE_SEASON } from './season'

export type NavSection = 'competitions' | 'shows' | 'guide' | 'breeds'

const TAB_STORAGE_PREFIX = 'cs_last_tab:'

const VALID_TABS: Record<NavSection, readonly string[]> = {
  competitions: ['ranking', 'archive', 'judges', 'builder'],
  shows: ['ranking', 'archive', 'judges'],
  guide: ['titles', 'shows', 'donino', 'rating'],
  breeds: ['catalog', 'analytics'],
}

const DEFAULT_TABS: Record<NavSection, string> = {
  competitions: 'ranking',
  shows: 'ranking',
  guide: 'titles',
  breeds: 'catalog',
}

const DEFAULT_DONINO_PATH = `/speed-records/${DEFAULT_ACTIVE_SEASON}/`

const VALID_DONINO_PREFIXES = [
  '/speed-records',
  '/donino/championship',
  '/donino/analytics',
]

function safeGetItem(key: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return
    window.localStorage.setItem(key, value)
  } catch {
    // Ignore storage quota or security errors (e.g. private mode)
  }
}

/**
 * Returns the last active subtab for a given main section, fallback to default.
 */
export function getLastSectionTab(section: NavSection): string {
  const defaultTab = DEFAULT_TABS[section]
  const saved = safeGetItem(TAB_STORAGE_PREFIX + section)
  if (!saved) return defaultTab
  const valid = VALID_TABS[section]
  if (valid && valid.includes(saved)) {
    return saved
  }
  return defaultTab
}

/**
 * Persists the active subtab for a main section in localStorage.
 */
export function setLastSectionTab(section: NavSection, tab: string): void {
  const valid = VALID_TABS[section]
  if (valid && valid.includes(tab)) {
    safeSetItem(TAB_STORAGE_PREFIX + section, tab)
  }
}

/**
 * Generates the clean target link for a main section.
 * Clicking a primary section tab always navigates to its primary ranking view of the active season.
 */
export function getSectionLink(section: NavSection): string {
  if (section === 'guide') {
    const tab = getLastSectionTab('guide')
    return `/guide/?tab=${tab}`
  }
  if (section === 'breeds') {
    const tab = getLastSectionTab('breeds')
    return `/breeds/?tab=${tab}`
  }
  return `/${section}/ranking/${DEFAULT_ACTIVE_SEASON}/`
}

/**
 * Returns the primary Donino subsection URL with the active season.
 */
export function getLastDoninoPath(): string {
  return DEFAULT_DONINO_PATH
}

/**
 * Persists the active Donino subsection URL in localStorage.
 */
export function setLastDoninoPath(path: string): void {
  if (VALID_DONINO_PREFIXES.some((prefix) => path.startsWith(prefix))) {
    safeSetItem(TAB_STORAGE_PREFIX + 'donino', path)
  }
}
