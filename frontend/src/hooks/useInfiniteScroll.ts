import { useState, useEffect, useRef, useCallback } from 'react'

const ITEMS_PER_PAGE = 30

export function useInfiniteScroll(
  itemCount: number,
  resetDeps: unknown[] = [],
  pageSize: number = ITEMS_PER_PAGE,
  autoLoad: boolean = true
) {
  const [visibleCount, setVisibleCount] = useState(pageSize)
  const loadMoreRef = useRef<HTMLDivElement>(null)
  const observerRef = useRef<IntersectionObserver | null>(null)

  useEffect(() => {
    setVisibleCount(pageSize)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when explicit filter deps or pageSize change, not when async full data appends items
  }, [pageSize, ...resetDeps])

  const loadMore = useCallback(() => {
    setVisibleCount((prev) => Math.min(prev + pageSize, itemCount))
  }, [itemCount, pageSize])

  const hasMore = visibleCount < itemCount

  useEffect(() => {
    if (!hasMore || !autoLoad) return
    const el = loadMoreRef.current
    if (!el) return

    observerRef.current = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) loadMore()
      },
      { threshold: 0.1, rootMargin: '300px' }
    )

    observerRef.current.observe(el)

    return () => observerRef.current?.disconnect()
  }, [loadMore, hasMore, visibleCount, autoLoad])

  return { visibleCount, loadMoreRef, hasMore, loadMore }
}
