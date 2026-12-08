import { memo } from 'react'
import SeasonShowsCarousel from '../SeasonShowsCarousel'
import { useSubTabSwipe } from './useSubTabSwipe'
import type { BreedSlide } from '../../utils/breedSeasonSlides'
import type { ShowHomeTopDog } from '../../../../lib/staticData'
import type { useHomeBreedCarousel } from '../../hooks/useHomeBreedCarousel'

export type ShowsSubTab = 'general' | 'mono'

interface ShowsTopTabProps {
  showSlides: BreedSlide<ShowHomeTopDog>[]
  showMonoSlides: BreedSlide<ShowHomeTopDog>[]
  carousel: ReturnType<typeof useHomeBreedCarousel>
  syncDots: { key: string; label: string }[]
}

export const ShowsTopTab = memo(function ShowsTopTab({
  showSlides,
  showMonoSlides,
  carousel,
  syncDots,
}: ShowsTopTabProps) {
  const { activeSubTab, trackRef, isNudging, handleToggle, touchHandlers, trackStyle } =
    useSubTabSwipe<ShowsSubTab>({
      subTabs: ['general', 'mono'],
    })

  return (
    <div
      className="w-full min-w-0 max-w-full overflow-hidden md:overflow-visible touch-pan-y"
      style={{ width: '100%', maxWidth: '100%' }}
      {...touchHandlers}
    >
      <div
        ref={trackRef}
        className={`flex flex-nowrap w-full min-w-0 items-start gap-0 md:grid md:grid-cols-2 md:gap-6 md:!transform-none ${
          isNudging
            ? activeSubTab === 'general'
              ? 'animate-silk-nudge-left'
              : 'animate-silk-nudge-right'
            : ''
        }`}
        style={trackStyle}
      >
        {/* Left Column: General RKF Ranking */}
        <div className="w-full max-w-full min-w-0 shrink-0 basis-full box-border border-r border-[rgba(195,168,128,0.45)] md:w-auto md:min-w-0 md:shrink md:basis-auto">
          <div className="home-v2-col w-full min-w-0 max-w-full">
            <SeasonShowsCarousel
              slides={showSlides}
              carousel={carousel}
              syncDots={syncDots}
              driveAutoplay
              mode="general"
              isNudging={isNudging && activeSubTab === 'general'}
              onToggleSubTab={() => handleToggle('mono')}
            />
          </div>
        </div>

        {/* Right Column: Mono NKP Ranking (same breed) */}
        <div className="w-full max-w-full min-w-0 shrink-0 basis-full md:w-auto md:min-w-0 md:shrink md:basis-auto">
          <div className="home-v2-col w-full min-w-0 max-w-full">
            <SeasonShowsCarousel
              slides={showMonoSlides}
              carousel={carousel}
              syncDots={syncDots}
              driveAutoplay={false}
              mode="mono"
              isNudging={isNudging && activeSubTab === 'mono'}
              onToggleSubTab={() => handleToggle('general')}
            />
          </div>
        </div>
      </div>
    </div>
  )
})
