import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

export interface SubNavTabItem<T extends string = string> {
  id: T
  label: ReactNode
}

interface MobileSubNavTabsProps<T extends string = string> {
  tabs: readonly SubNavTabItem<T>[]
  activeTab: T
  onChange: (tabId: T) => void
  onHoverTab?: (tabId: T) => void
  isLoading?: boolean
  className?: string
  ariaLabel?: string
  layout?: 'auto' | 'fill' | 'scroll'
  breakpoint?: 'md' | 'lg' | 'none'
}

export function MobileSubNavTabs<T extends string = string>({
  tabs,
  activeTab,
  onChange,
  onHoverTab,
  isLoading = false,
  className = '',
  ariaLabel = 'Вкладки раздела',
  layout = 'auto',
  breakpoint = 'none',
}: MobileSubNavTabsProps<T>) {
  const tabRefs = useRef<Map<T, HTMLButtonElement | null>>(new Map())
  const scrollContainerRef = useRef<HTMLDivElement | null>(null)
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  })
  const [hasAnimated, setHasAnimated] = useState(false)
  const [scrollFade, setScrollFade] = useState<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  })

  const isFill = layout === 'fill' || (layout === 'auto' && tabs.length <= 4)
  const hideClass =
    breakpoint === 'none'
      ? ''
      : breakpoint === 'lg'
        ? 'lg:hidden'
        : 'md:hidden'

  const measureIndicator = useCallback(() => {
    const el = tabRefs.current.get(activeTab)
    const container = scrollContainerRef.current
    if (!el || !container) return
    const left = el.offsetLeft
    const width = el.offsetWidth
    if (width <= 0) return
    setIndicator((prev) => {
      if (prev.ready && Math.abs(prev.left - left) < 0.5 && Math.abs(prev.width - width) < 0.5) {
        return prev
      }
      return { left, width, ready: true }
    })
  }, [activeTab])

  const updateScrollFade = useCallback(() => {
    const container = scrollContainerRef.current
    if (!container || isFill) {
      setScrollFade({ left: false, right: false })
      return
    }
    const left = container.scrollLeft > 2
    const right = container.scrollLeft + container.clientWidth < container.scrollWidth - 2
    setScrollFade((prev) => (prev.left === left && prev.right === right ? prev : { left, right }))
  }, [isFill])

  useLayoutEffect(() => {
    measureIndicator()
    updateScrollFade()
  }, [measureIndicator, updateScrollFade, tabs.length])

  useEffect(() => {
    if (!indicator.ready || hasAnimated) return
    const raf = window.requestAnimationFrame(() => setHasAnimated(true))
    return () => window.cancelAnimationFrame(raf)
  }, [indicator.ready, hasAnimated])

  useEffect(() => {
    const container = scrollContainerRef.current
    if (!container || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      measureIndicator()
      updateScrollFade()
    })
    ro.observe(container)
    return () => ro.disconnect()
  }, [measureIndicator, updateScrollFade])

  useEffect(() => {
    const el = tabRefs.current.get(activeTab)
    const container = scrollContainerRef.current
    if (!isFill && container && el) {
      const cRect = container.getBoundingClientRect()
      const elRect = el.getBoundingClientRect()
      const relLeft = elRect.left - cRect.left + container.scrollLeft
      const target = relLeft - (container.clientWidth - elRect.width) / 2
      container.scrollTo({
        left: Math.max(0, target),
        behavior: 'smooth',
      })
    }
  }, [activeTab, isFill])

  const maskImage =
    !isFill && (scrollFade.left || scrollFade.right)
      ? `linear-gradient(to right, ${scrollFade.left ? 'transparent 0%, black 24px' : 'black 0%'}, ${
          scrollFade.right ? 'black calc(100% - 24px), transparent 100%' : 'black 100%'
        })`
      : undefined

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`relative mb-3.5 sm:mb-5 overflow-visible py-1 -my-1 select-none w-full ${hideClass} ${className}`.trim()}
    >
      <div
        ref={scrollContainerRef}
        onScroll={updateScrollFade}
        style={maskImage ? { maskImage, WebkitMaskImage: maskImage } : undefined}
        className={`cs-glass-track w-full flex items-center p-1 sm:p-1.5 rounded-full backdrop-blur-md gap-1 sm:gap-1.5 relative ${
          isFill ? 'overflow-visible' : 'overflow-x-auto no-scrollbar scroll-smooth'
        }`}
      >
        {indicator.ready && (
          <span
            aria-hidden="true"
            className={`cs-glass-pill-active pointer-events-none absolute top-1 bottom-1 sm:top-1.5 sm:bottom-1.5 left-0 rounded-full shadow-sm ${
              hasAnimated ? 'transition-[transform,width] duration-300 ease-[var(--ease-silk)]' : ''
            }`}
            style={{
              width: `${indicator.width}px`,
              transform: `translate3d(${indicator.left}px, 0, 0)`,
            }}
          />
        )}
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              ref={(node) => {
                tabRefs.current.set(tab.id, node)
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(tab.id)}
              onMouseEnter={() => onHoverTab?.(tab.id)}
              onTouchStart={() => onHoverTab?.(tab.id)}
              className={`relative z-10 before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] md:before:hidden h-9 px-3.5 sm:px-4 rounded-full text-xs sm:text-sm font-semibold transition-colors duration-200 ease-[var(--ease-silk)] flex items-center justify-center cursor-pointer whitespace-nowrap select-none active:scale-[0.97] touch-manipulation ${
                isFill ? 'flex-1' : 'shrink-0 sm:flex-1'
              } ${
                isActive
                  ? indicator.ready
                    ? '!font-semibold !text-camel-950'
                    : 'cs-glass-pill-active !font-semibold !text-camel-950 shadow-sm'
                  : 'text-charcoal-700 hover:text-charcoal-950 hover:bg-cream-200/50'
              }`}
            >
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      {isLoading && (
        <div className="cs-tab-loading-bar" aria-hidden="true">
          <div className="cs-tab-loading-bar-inner" />
        </div>
      )}
    </div>
  )
}
