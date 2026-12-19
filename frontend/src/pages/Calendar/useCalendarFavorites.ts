import { useCallback, useEffect, useState } from 'react'
import { loadFavorites, saveFavorites, toggleFavorite } from './calendarUtils'

/** Избранные события календаря — localStorage (`cs-calendar-favorites`). */
export function useCalendarFavorites() {
  const [favorites, setFavorites] = useState<Set<number>>(() => loadFavorites())

  useEffect(() => {
    setFavorites(loadFavorites())
  }, [])

  const toggle = useCallback((id: number) => {
    setFavorites((prev) => {
      const next = toggleFavorite(prev, id)
      saveFavorites(next)
      return next
    })
  }, [])

  return { favorites, toggle }
}
