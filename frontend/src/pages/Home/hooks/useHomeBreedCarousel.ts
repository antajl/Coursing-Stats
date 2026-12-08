import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type MouseEvent,
  type TouchEvent,
} from 'react'
import { prefersReducedMotion } from '../../../lib/motion'

/** How long each breed stays fully visible (ms), after slide-in. */
export const HOME_BREED_SLIDE_MS = 6000
/** Duration of continuous track slide animation (ms). */
export const HOME_BREED_TRANSITION_MS = 320
/** Compatibility alias. */
export const HOME_BREED_FADE_MS = HOME_BREED_TRANSITION_MS

export type AnimState = 'idle' | 'dragging' | 'snapping' | 'animating-next' | 'animating-prev'

export type HomeBreedCarouselApi = {
  index: number
  visualIndex: number
  step: number
  skipDotTransition: boolean
  contentIndex: number
  opaque: boolean
  paused: boolean
  autoplay: boolean
  progressReady: boolean
  go: (next: number, direction?: 1 | -1) => void
  prev: () => void
  next: () => void
  reset: () => void
  slideDirection: 1 | -1
  animState: AnimState
  isNudging: boolean
  triggerNudge: () => void
  trackStyle: CSSProperties
  fadeStyle: CSSProperties | undefined
  slideStyle: CSSProperties | undefined
  getAdjacent: <T>(slides: T[]) => { prev: T; current: T; next: T }
  pauseHandlers: {
    onMouseEnter: () => void
    onMouseLeave: () => void
    onFocusCapture: () => void
    onBlurCapture: (e: FocusEvent<HTMLElement>) => void
  }
  touchHandlers: {
    onTouchStart?: (e: TouchEvent<HTMLDivElement>) => void
    onTouchMove?: (e: TouchEvent<HTMLDivElement>) => void
    onTouchEnd?: (e: TouchEvent<HTMLDivElement>) => void
    onTouchCancel?: (e: TouchEvent<HTMLDivElement>) => void
    onClickCapture: (e: MouseEvent<HTMLDivElement>) => void
  }
}

/** Map shared carousel index onto a column that may have fewer slides. */
export function carouselSlideIndex(sharedIndex: number, slideCount: number): number {
  if (slideCount <= 0) return 0
  return ((sharedIndex % slideCount) + slideCount) % slideCount
}

/**
 * Continuous 3-slot native swipe slider track for home breed carousels.
 * Renders [prev, current, next] concurrently so that when dragging horizontally,
 * the adjacent breed smoothly slides into view in real time under the finger,
 * exactly like a native mobile app.
 */
export function useHomeBreedCarousel(slideCount: number): HomeBreedCarouselApi {
  const [index, setIndex] = useState(0)
  const [visualIndex, setVisualIndex] = useState(0)
  const [step, setStep] = useState(0)
  const [skipDotTransition, setSkipDotTransition] = useState(false)
  const [slideDirection, setSlideDirection] = useState<1 | -1>(1)
  const [animState, setAnimState] = useState<AnimState>('idle')
  const [dragOffset, setDragOffset] = useState(0)
  const [paused, setPaused] = useState(false)
  const [overrideSlot, setOverrideSlot] = useState<{ pos: 'prev' | 'next'; index: number } | null>(null)

  const touchStartX = useRef<number | null>(null)
  const touchStartY = useRef<number | null>(null)
  const touchStartTime = useRef<number>(0)
  const isSwiping = useRef<boolean | null>(null)
  const dragOffsetRef = useRef<number>(0)
  const wasDraggingRef = useRef<boolean>(false)

  const animTimerRef = useRef<number | null>(null)
  const clickBlockTimerRef = useRef<number | null>(null)
  const [isNudging, setIsNudging] = useState(false)
  const hasInteractedRef = useRef(false)
  const nudgeTimerRef = useRef<number | null>(null)
  const nudgeEndTimerRef = useRef<number | null>(null)

  const cancelNudge = useCallback(() => {
    if (nudgeTimerRef.current !== null) {
      clearTimeout(nudgeTimerRef.current)
      nudgeTimerRef.current = null
    }
    if (nudgeEndTimerRef.current !== null) {
      clearTimeout(nudgeEndTimerRef.current)
      nudgeEndTimerRef.current = null
    }
    setIsNudging(false)
  }, [])

  const triggerNudge = useCallback(() => {
    if (hasInteractedRef.current || animState !== 'idle' || dragOffset !== 0) return
    cancelNudge()
    setIsNudging(true)
    nudgeEndTimerRef.current = window.setTimeout(() => {
      setIsNudging(false)
      nudgeEndTimerRef.current = null
    }, 750)
  }, [animState, cancelNudge, dragOffset])

  useEffect(() => {
    return () => {
      cancelNudge()
    }
  }, [cancelNudge])

  const reduceMotion = prefersReducedMotion()
  const autoplay = slideCount > 1 && !reduceMotion
  const opaque = true
  const progressReady = autoplay && animState === 'idle' && !paused

  useEffect(() => {
    if (slideCount <= 0) return
    setIndex((i) => i % slideCount)
    setVisualIndex((i) => i % slideCount)
  }, [slideCount])

  const go = useCallback(
    (nextIdx: number, explicitDir?: 1 | -1) => {
      hasInteractedRef.current = true
      cancelNudge()
      if (slideCount <= 1 || animState !== 'idle') return
      const normalizedTarget = ((nextIdx % slideCount) + slideCount) % slideCount
      if (normalizedTarget === index) return

      let stepDelta = normalizedTarget - index
      if (explicitDir === 1 && (index + 1) % slideCount === normalizedTarget) {
        stepDelta = 1
      } else if (explicitDir === -1 && (index - 1 + slideCount) % slideCount === normalizedTarget) {
        stepDelta = -1
      } else if (slideCount > 5) {
        if (stepDelta > slideCount / 2) stepDelta -= slideCount
        else if (stepDelta < -slideCount / 2) stepDelta += slideCount
      }

      const dir: 1 | -1 = explicitDir !== undefined ? explicitDir : stepDelta >= 0 ? 1 : -1

      setSlideDirection(dir)
      setStep((s) => s + stepDelta)
      setVisualIndex(normalizedTarget)

      if (reduceMotion) {
        setIndex(normalizedTarget)
        return
      }

      if (dir === 1) {
        setOverrideSlot({ pos: 'next', index: normalizedTarget })
        setAnimState('animating-next')
      } else {
        setOverrideSlot({ pos: 'prev', index: normalizedTarget })
        setAnimState('animating-prev')
      }

      if (animTimerRef.current) window.clearTimeout(animTimerRef.current)
      animTimerRef.current = window.setTimeout(() => {
        setIndex(normalizedTarget)
        setOverrideSlot(null)
        setAnimState('idle')
      }, HOME_BREED_TRANSITION_MS)
    },
    [slideCount, index, animState, reduceMotion, cancelNudge],
  )

  const prev = useCallback(() => {
    go(index - 1, -1)
  }, [go, index])

  const next = useCallback(() => {
    go(index + 1, 1)
  }, [go, index])

  const reset = useCallback(() => {
    if (animTimerRef.current) {
      window.clearTimeout(animTimerRef.current)
      animTimerRef.current = null
    }
    setOverrideSlot(null)
    setAnimState('idle')
    setDragOffset(0)
    dragOffsetRef.current = 0
    setSkipDotTransition(true)
    setIndex(0)
    setVisualIndex(0)
    setStep(0)
    if (typeof window !== 'undefined' && 'requestAnimationFrame' in window) {
      window.requestAnimationFrame(() => setSkipDotTransition(false))
    } else {
      setSkipDotTransition(false)
    }
  }, [])

  const trackStyle: CSSProperties = useMemo(() => {
    if (reduceMotion) {
      return { transform: 'translate3d(-100%, 0, 0)' }
    }

    if (animState === 'dragging') {
      return {
        transform: `translate3d(calc(-100% + ${dragOffset}px), 0, 0)`,
        transition: 'none',
        willChange: 'transform',
      }
    }

    if (animState === 'animating-next') {
      return {
        transform: 'translate3d(-200%, 0, 0)',
        transition: `transform ${HOME_BREED_TRANSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
        willChange: 'transform',
      }
    }

    if (animState === 'animating-prev') {
      return {
        transform: 'translate3d(0%, 0, 0)',
        transition: `transform ${HOME_BREED_TRANSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
        willChange: 'transform',
      }
    }

    if (animState === 'snapping') {
      return {
        transform: 'translate3d(-100%, 0, 0)',
        transition: 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)',
        willChange: 'transform',
      }
    }

    return {
      transform: 'translate3d(-100%, 0, 0)',
      transition: 'none',
    }
  }, [animState, dragOffset, reduceMotion])

  const onTouchStart = useCallback(
    (e: TouchEvent<HTMLDivElement>) => {
      hasInteractedRef.current = true
      cancelNudge()
      if (slideCount <= 1 || e.touches.length !== 1 || animState !== 'idle') return
      const touch = e.touches[0]
      touchStartX.current = touch.clientX
      touchStartY.current = touch.clientY
      touchStartTime.current = Date.now()
      isSwiping.current = null
      dragOffsetRef.current = 0
      setPaused(true)
    },
    [slideCount, animState],
  )

  const onTouchMove = useCallback(
    (e: TouchEvent<HTMLDivElement>) => {
      if (touchStartX.current === null || touchStartY.current === null || slideCount <= 1) return
      const touch = e.touches[0]
      const dx = touch.clientX - touchStartX.current
      const dy = touch.clientY - touchStartY.current

      // Direction lock: check vertical scroll vs horizontal swipe after 7px
      if (isSwiping.current === null) {
        if (Math.abs(dy) >= 7 && Math.abs(dy) >= Math.abs(dx)) {
          isSwiping.current = false
          return
        }
        if (Math.abs(dx) >= 7 && Math.abs(dx) > Math.abs(dy)) {
          isSwiping.current = true
          wasDraggingRef.current = true
        }
      }

      if (isSwiping.current) {
        // Direct tactile 1:1 finger tracking
        dragOffsetRef.current = dx
        setDragOffset(dx)
        setAnimState('dragging')
      }
    },
    [slideCount],
  )

  const onTouchEnd = useCallback(() => {
    const currentDrag = dragOffsetRef.current
    const wasSwipingHorizontal = isSwiping.current
    const dt = Date.now() - touchStartTime.current

    touchStartX.current = null
    touchStartY.current = null
    isSwiping.current = null
    setPaused(false)

    if (wasSwipingHorizontal) {
      const isQuickFlick = dt < 280 && Math.abs(currentDrag) > 25
      const isThresholdPassed = Math.abs(currentDrag) >= 45

      if (isQuickFlick || isThresholdPassed) {
        if (currentDrag < 0) {
          const nextTarget = carouselSlideIndex(index + 1, slideCount)
          setSlideDirection(1)
          setOverrideSlot(null)
          setAnimState('animating-next')

          if (animTimerRef.current) window.clearTimeout(animTimerRef.current)
          animTimerRef.current = window.setTimeout(() => {
            setIndex(nextTarget)
            setAnimState('idle')
            setDragOffset(0)
            dragOffsetRef.current = 0
          }, HOME_BREED_TRANSITION_MS)
        } else {
          const prevTarget = carouselSlideIndex(index - 1, slideCount)
          setSlideDirection(-1)
          setOverrideSlot(null)
          setAnimState('animating-prev')

          if (animTimerRef.current) window.clearTimeout(animTimerRef.current)
          animTimerRef.current = window.setTimeout(() => {
            setIndex(prevTarget)
            setAnimState('idle')
            setDragOffset(0)
            dragOffsetRef.current = 0
          }, HOME_BREED_TRANSITION_MS)
        }
      } else {
        setAnimState('snapping')
        setDragOffset(0)
        dragOffsetRef.current = 0
        if (animTimerRef.current) window.clearTimeout(animTimerRef.current)
        animTimerRef.current = window.setTimeout(() => {
          setAnimState('idle')
        }, 240)
      }
    }

    if (clickBlockTimerRef.current) window.clearTimeout(clickBlockTimerRef.current)
    clickBlockTimerRef.current = window.setTimeout(() => {
      wasDraggingRef.current = false
    }, 150)
  }, [index, slideCount])

  const onTouchCancel = useCallback(() => {
    touchStartX.current = null
    touchStartY.current = null
    isSwiping.current = null
    dragOffsetRef.current = 0
    setDragOffset(0)
    setPaused(false)
    setAnimState('idle')
    if (clickBlockTimerRef.current) window.clearTimeout(clickBlockTimerRef.current)
    clickBlockTimerRef.current = window.setTimeout(() => {
      wasDraggingRef.current = false
    }, 150)
  }, [])

  const onClickCapture = useCallback((e: MouseEvent<HTMLDivElement>) => {
    if (wasDraggingRef.current) {
      e.preventDefault()
      e.stopPropagation()
    }
  }, [])

  const getAdjacent = useCallback(
    <T>(slides: T[]): { prev: T; current: T; next: T } => {
      const count = slides.length
      if (count === 0) {
        return {
          prev: undefined as unknown as T,
          current: undefined as unknown as T,
          next: undefined as unknown as T,
        }
      }
      if (count === 1) {
        return { prev: slides[0], current: slides[0], next: slides[0] }
      }

      const normCurrent = carouselSlideIndex(index, count)
      const normPrev = carouselSlideIndex(normCurrent - 1, count)
      const normNext = carouselSlideIndex(normCurrent + 1, count)

      const prevIdx =
        overrideSlot?.pos === 'prev' ? carouselSlideIndex(overrideSlot.index, count) : normPrev
      const nextIdx =
        overrideSlot?.pos === 'next' ? carouselSlideIndex(overrideSlot.index, count) : normNext

      return {
        prev: slides[prevIdx] ?? slides[normPrev],
        current: slides[normCurrent],
        next: slides[nextIdx] ?? slides[normNext],
      }
    },
    [index, overrideSlot],
  )

  const pauseHandlers = {
    onMouseEnter: () => setPaused(true),
    onMouseLeave: () => setPaused(false),
    onFocusCapture: () => setPaused(true),
    onBlurCapture: (e: FocusEvent<HTMLElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false)
    },
    onTouchStartCapture: () => setPaused(true),
    onTouchEndCapture: () => setPaused(false),
    onTouchCancelCapture: () => setPaused(false),
  }

  const touchHandlers = {
    onTouchStart: undefined,
    onTouchMove: undefined,
    onTouchEnd: undefined,
    onTouchCancel: undefined,
    onClickCapture,
  }
  void onTouchStart
  void onTouchMove
  void onTouchEnd
  void onTouchCancel

  return {
    index,
    visualIndex,
    step,
    skipDotTransition,
    contentIndex: index,
    opaque,
    paused,
    autoplay,
    progressReady,
    go,
    prev,
    next,
    reset,
    slideDirection,
    animState,
    isNudging,
    triggerNudge,
    trackStyle,
    fadeStyle: undefined,
    slideStyle: undefined,
    getAdjacent,
    pauseHandlers,
    touchHandlers,
  }
}
