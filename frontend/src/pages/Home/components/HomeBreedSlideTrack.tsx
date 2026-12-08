import type { ReactNode } from 'react'
import type { HomeBreedCarouselApi } from '../hooks/useHomeBreedCarousel'

export type SlideSlot = 'prev' | 'current' | 'next'

interface HomeBreedSlideTrackProps<T> {
  slides: T[]
  carousel: HomeBreedCarouselApi
  renderSlide: (slide: T, slot: SlideSlot) => ReactNode
  className?: string
}

/**
 * 3-slot GPU sliding track ([prev, current, next]) synced to `carousel.trackStyle`.
 * Wraps headers and dog lists so breed labels and cards glide in lockstep.
 */
export function HomeBreedSlideTrack<T>({
  slides,
  carousel,
  renderSlide,
  className = '',
}: HomeBreedSlideTrackProps<T>) {
  const { prev, current, next } = carousel.getAdjacent(slides)

  if (!current) return null

  if (slides.length <= 1) {
    return (
      <div className={`w-full min-w-0 ${className}`}>
        {renderSlide(current, 'current')}
      </div>
    )
  }

  return (
    <div className={`overflow-hidden w-full min-w-0 ${className}`}>
      <div className="flex flex-nowrap w-full" style={carousel.trackStyle}>
        <div className="w-full shrink-0 basis-full min-w-0" aria-hidden="true">
          {renderSlide(prev, 'prev')}
        </div>
        <div className="w-full shrink-0 basis-full min-w-0">
          {renderSlide(current, 'current')}
        </div>
        <div className="w-full shrink-0 basis-full min-w-0" aria-hidden="true">
          {renderSlide(next, 'next')}
        </div>
      </div>
    </div>
  )
}
