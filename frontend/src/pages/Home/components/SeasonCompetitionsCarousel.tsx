import { Link } from 'react-router-dom'
import DogCard from '../../../components/DogCard'
import CoursingRatingHint from '../../TopDogs/CoursingRatingHint'
import type { HomeBreedCarouselApi } from '../hooks/useHomeBreedCarousel'
import { HomeSubSectionTab } from './SeasonTopSection'
import { HomeBreedSlideTrack, type SlideSlot } from './HomeBreedSlideTrack'
import type { BreedSlide } from '../utils/breedSeasonSlides'
import type { CombinedRankingDog } from '../../TopDogs/mergeCombinedRanking'
import { breedToSlug } from '../../../lib/breedMapping'

const CURRENT_SEASON = new Date().getFullYear()

interface SeasonCompetitionsCarouselProps {
  slides: BreedSlide<CombinedRankingDog>[]
  carousel: HomeBreedCarouselApi
  syncDots?: { key: string; label: string }[]
  driveAutoplay?: boolean
  isNudging?: boolean
  onToggleDiscipline?: () => void
}

export default function SeasonCompetitionsCarousel({
  slides,
  carousel,
  isNudging = false,
  onToggleDiscipline,
}: SeasonCompetitionsCarouselProps) {
  const { getAdjacent } = carousel
  const { current: slide } = getAdjacent(slides)

  if (!slide) {
    return <p className="donino-home-empty" role="status">Нет данных</p>
  }

  const renderHeaderItem = (s: BreedSlide<CombinedRankingDog>) => {
    const rankingHref = `/competitions/ranking/${CURRENT_SEASON}/?breed=${encodeURIComponent(breedToSlug(s.breedKey))}`
    return (
      <div className="min-w-0 max-w-full flex items-center justify-start md:justify-center gap-1.5 px-1">
        <Link
          to={rankingHref}
          className="inline-flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 -my-3 md:my-0 items-center truncate text-[12.5px] font-bold text-camel-800 hover:underline"
          aria-label={`Рейтинг курсинга: ${s.breedLabel}`}
          title={`Рейтинг курсинга: ${s.breedLabel}`}
        >
          {s.breedLabel}
        </Link>
        <span className="shrink-0 text-[11px] font-semibold text-charcoal-600">
          · {s.dogCount} соб.
        </span>
      </div>
    )
  }

  const renderSlideDogs = (s: BreedSlide<CombinedRankingDog>, slot: SlideSlot) =>
    s.dogs.length > 0 ? (
      <div
        className="w-full min-w-0 donino-home-list"
        role="list"
        aria-label={`Топ ${s.breedLabel} в соревнованиях, сезон ${CURRENT_SEASON}`}
        aria-live={slot === 'current' ? 'polite' : undefined}
      >
        {s.dogs.map((dog) => (
          <div key={`${slot}-${s.breedKey}-${dog.dog_id}`} className="relative group" role="listitem">
            <DogCard
              dog={dog}
              type="combined"
              filterYear={String(CURRENT_SEASON)}
              rank={dog.rank}
              variant="embedded"
              hideBreed
            />
          </div>
        ))}
      </div>
    ) : (
      <div
        className="w-full min-w-0 donino-home-list flex items-center justify-center min-h-[168px] md:min-h-[210px] px-4 text-center"
        role="status"
      >
        <p className="text-xs text-charcoal-500">
          В курсинге {CURRENT_SEASON} стартов пока нет
        </p>
      </div>
    )

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="home-v2-col-head home-v2-col-head--tabs !flex-nowrap gap-1.5 sm:gap-2 relative">
        <span className="hidden md:inline shrink-0">Курсинг</span>
        <div className="flex min-w-0 flex-1 items-center justify-start pl-2.5 sm:pl-3 pr-20 sm:pr-24 md:px-0 md:justify-center overflow-hidden">
          <HomeBreedSlideTrack
            slides={slides}
            carousel={carousel}
            renderSlide={(s) => renderHeaderItem(s)}
          />
        </div>
        <div className="shrink-0 flex items-center gap-1.5 ml-auto hidden md:flex">
          <span className="inline-flex items-center gap-1 text-[11px] font-normal text-old-money-600">
            <span className="hidden sm:inline">Зачёт сезона</span>
            <CoursingRatingHint embedded />
          </span>
        </div>
        {onToggleDiscipline && (
          <HomeSubSectionTab
            targetLabel="Рейсинг"
            direction="right"
            isNudging={isNudging}
            onToggle={onToggleDiscipline}
          />
        )}
      </div>

      <div className="overflow-hidden flex-1 flex flex-col min-w-0 w-full">
        <div className="w-full flex-1">
          <HomeBreedSlideTrack
            slides={slides}
            carousel={carousel}
            renderSlide={(s, slot) => renderSlideDogs(s, slot)}
          />
        </div>
      </div>
    </div>
  )
}
