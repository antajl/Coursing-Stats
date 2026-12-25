import { Link } from 'react-router-dom'
import { parseDogName } from '../../../lib/dogName'
import { showDogProfilePath } from '../../../lib/showDogProfilePath'
import HomeSeasonTopRow from '../../../components/HomeSeasonTopRow'
import { showHomeMetric } from '../utils/formatters'
import type { HomeBreedCarouselApi } from '../hooks/useHomeBreedCarousel'
import { HomeSubSectionTab } from './SeasonTopSection'
import { HomeBreedSlideTrack, type SlideSlot } from './HomeBreedSlideTrack'
import type { BreedSlide } from '../utils/breedSeasonSlides'
import type { ShowHomeTopDog } from '../../../lib/staticData'
import { breedToSlug } from '../../../lib/breedMapping'

const CURRENT_SEASON = new Date().getFullYear()

interface SeasonShowsCarouselProps {
  slides: BreedSlide<ShowHomeTopDog>[]
  carousel: HomeBreedCarouselApi
  syncDots?: { key: string; label: string }[]
  driveAutoplay?: boolean
  isNudging?: boolean
  mode?: 'general' | 'mono'
  onToggleSubTab?: () => void
}

export default function SeasonShowsCarousel({
  slides,
  carousel,
  isNudging = false,
  mode = 'general',
  onToggleSubTab,
}: SeasonShowsCarouselProps) {
  const { getAdjacent } = carousel
  const { current: slide } = getAdjacent(slides)
  const isMono = mode === 'mono'

  if (!slide) {
    return (
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="home-v2-col-head">{isMono ? 'НКП (Моно)' : 'Общий зачёт'}</div>
        <p className="donino-home-empty" role="status">
          Нет данных
        </p>
      </div>
    )
  }

  const renderHeaderItem = (s: BreedSlide<ShowHomeTopDog>) => {
    const scopeSuffix = isMono ? '&scope=mono' : ''
    const rankingHref = `/shows/ranking/${CURRENT_SEASON}/?breed=${encodeURIComponent(breedToSlug(s.breedKey))}${scopeSuffix}`
    return (
      <div
        className={`min-w-0 max-w-full flex items-center ${
          isMono ? 'justify-end' : 'justify-start'
        } md:justify-center gap-1.5 px-1`}
      >
        <Link
          to={rankingHref}
          className="inline-flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 -my-3 md:my-0 items-center truncate text-[12.5px] font-bold text-camel-800 hover:underline"
          aria-label={
            isMono
              ? `Монопородный рейтинг (НКП): ${s.breedLabel}`
              : `Общий рейтинг выставок: ${s.breedLabel}`
          }
          title={
            isMono
              ? `Монопородный рейтинг (НКП): ${s.breedLabel}`
              : `Общий рейтинг выставок: ${s.breedLabel}`
          }
        >
          {s.breedLabel}
        </Link>
        <span className="shrink-0 text-[11px] font-semibold text-charcoal-600">
          · {s.dogCount} соб.
        </span>
      </div>
    )
  }

  const renderSlideDogs = (s: BreedSlide<ShowHomeTopDog>, slot: SlideSlot) =>
    s.dogs.length > 0 ? (
      <div
        className="w-full min-w-0 donino-home-list"
        role="list"
        aria-label={`Топ ${s.breedLabel} (${isMono ? 'НКП' : 'Общий зачёт'}), сезон ${CURRENT_SEASON}`}
        aria-live={slot === 'current' ? 'polite' : undefined}
      >
        {s.dogs.map((dog, i) => {
          const { primary } = parseDogName(dog.name_lat, dog.name_ru)
          return (
            <div key={`${slot}-${mode}-${s.breedKey}-${dog.id}`} className="relative group" role="listitem">
              <HomeSeasonTopRow
                to={showDogProfilePath(dog)}
                name={primary}
                breed={dog.breed}
                sex={dog.sex}
                dogId={dog.competition_dog_id}
                metric={showHomeMetric(dog)}
                showTitles={showHomeMetric(dog)}
                rank={dog.rank ?? i + 1}
                totalStarts={dog.total_shows}
                bestAward={dog.best_award}
                hideBreed
              />
            </div>
          )
        })}
      </div>
    ) : (
      <div
        className="w-full min-w-0 donino-home-list flex items-center justify-center min-h-[168px] md:min-h-[210px] px-4 text-center"
        role="status"
      >
        <p className="text-xs text-charcoal-500">
          {isMono
            ? `В монопородном зачёте (НКП) ${CURRENT_SEASON} собак пока нет`
            : `В общем зачёте ${CURRENT_SEASON} собак пока нет`}
        </p>
      </div>
    )

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="home-v2-col-head home-v2-col-head--tabs !flex-nowrap gap-1.5 sm:gap-2 relative">
        <span className="hidden md:inline shrink-0">{isMono ? 'Моно (НКП)' : 'Общий зачёт'}</span>
        <div
          className={`flex min-w-0 flex-1 items-center overflow-hidden ${
            isMono ? 'justify-end pr-2.5 sm:pr-3 pl-20 sm:pl-24' : 'justify-start pl-2.5 sm:pl-3 pr-20 sm:pr-24'
          } md:px-0 md:justify-center`}
        >
          <HomeBreedSlideTrack
            slides={slides}
            carousel={carousel}
            renderSlide={(s) => renderHeaderItem(s)}
          />
        </div>
        <div className="shrink-0 flex items-center gap-1.5 ml-auto hidden md:flex">
          <span className="shrink-0 text-[11px] font-normal text-old-money-600">
            {isMono ? 'титулы НКП' : 'все ринги РКФ'}
          </span>
        </div>
        {onToggleSubTab && (
          <HomeSubSectionTab
            targetLabel={isMono ? 'Общий' : 'НКП'}
            direction={isMono ? 'left' : 'right'}
            isNudging={isNudging}
            onToggle={onToggleSubTab}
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
