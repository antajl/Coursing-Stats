import { useCallback, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getLastSectionTab, setLastSectionTab } from '../../lib/navState'

export type BreedsTabId = 'catalog' | 'analytics'

export const BREEDS_TAB_IDS: readonly BreedsTabId[] = ['catalog', 'analytics']

export function parseBreedsTabParam(raw: string | null): BreedsTabId {
  return BREEDS_TAB_IDS.includes(raw as BreedsTabId) ? (raw as BreedsTabId) : 'catalog'
}

export interface BreedsTabState {
  activeTab: BreedsTabId
  redirectPath: string | null
  handleTabChange: (tab: BreedsTabId) => void
}

/**
 * URL-синхронизация подвкладок каталога пород по паттерну Guide:
 * `?tab=` — источник истины; при отсутствии параметра выполняется replace-редирект
 * на сохранённую подвкладку, что исключает циклические зависимости URL/query.
 */
export function useBreedsTab(): BreedsTabState {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTabParam = searchParams.get('tab')

  let redirectPath: string | null = null
  if (!rawTabParam) {
    const targetTab = parseBreedsTabParam(getLastSectionTab('breeds'))
    const next = new URLSearchParams(searchParams)
    next.set('tab', targetTab)
    redirectPath = `/breeds/?${next.toString()}`
  }

  const activeTab = parseBreedsTabParam(rawTabParam)

  useEffect(() => {
    if (!redirectPath) {
      setLastSectionTab('breeds', activeTab)
    }
  }, [activeTab, redirectPath])

  const handleTabChange = useCallback(
    (tab: BreedsTabId) => {
      setSearchParams({ tab })
    },
    [setSearchParams]
  )

  return { activeTab, redirectPath, handleTabChange }
}