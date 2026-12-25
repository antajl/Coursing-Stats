import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  HOME_BREED_SLIDE_MS,
  HOME_BREED_TRANSITION_MS,
  type HomeBreedCarouselApi,
} from '../hooks/useHomeBreedCarousel'

type SlideDot = { key: string; label: string }

interface HomeBreedCarouselPagerProps {
  carousel: HomeBreedCarouselApi
  /** Dots — one per breed slide in the active tab. */
  dots: SlideDot[]
  /** Active dot index within `dots`. */
  activeDot: number
  ariaLabel: string
  /** Only one pager should advance the shared carousel on progress end. */
  driveAutoplay?: boolean
}

const DOT_SLOT_WIDTH_PX = 24
const DOT_RAIL_SLOTS = [-3, -2, -1, 0, 1, 2, 3]

/** Progress bar + GPU-animated sliding 5-dot rail + prev/next arrows + counter. */
export function HomeBreedCarouselPager({
  carousel,
  dots,
  activeDot,
  ariaLabel,
  driveAutoplay = false,
}: HomeBreedCarouselPagerProps) {
  const { index, step, skipDotTransition, paused, autoplay, animState, go, prev, next } = carousel
  const total = dots.length

  if (total <= 1) return null

  const normalizedVisual = ((activeDot % total) + total) % total
  const progressBarKey = `${dots[0]?.key ?? 'empty'}-${index}`
  const isTransitioning = animState !== 'idle'

  return (
    <div className="relative mt-auto border-t border-old-money-200/70 home-breed-pager-wrapper w-full max-w-full overflow-hidden">
      {/* Autoplay progress bar: stays mounted on hover (freezes via animationPlayState) and fades out during slide transition */}
      {autoplay && (
        <div
          className={`absolute top-0 inset-x-0 h-[2px] bg-old-money-200/40 overflow-hidden pointer-events-none z-10 transition-opacity duration-200 ${
            isTransitioning ? 'opacity-0' : 'opacity-100'
          }`}
          aria-hidden
        >
          <div
            key={progressBarKey}
            className="h-full bg-camel-500/70 origin-left"
            style={{
              animation: `home-breed-progress ${HOME_BREED_SLIDE_MS}ms linear forwards`,
              animationPlayState: paused || isTransitioning ? 'paused' : 'running',
            }}
            onAnimationEnd={() => {
              if (driveAutoplay && !paused && animState === 'idle') {
                go(index + 1, 1)
              }
            }}
          />
        </div>
      )}

      <nav
        className="relative flex items-center justify-center gap-1.5 sm:gap-2 px-2 py-0.5 w-full max-w-full overflow-hidden home-breed-pager-nav"
        aria-label={ariaLabel}
      >
        <button
          type="button"
          onClick={prev}
          aria-label="Предыдущая порода"
          title="Предыдущая порода"
          className="inline-flex h-7 w-7 min-h-[32px] min-w-[32px] items-center justify-center rounded-full text-charcoal-600 hover:text-charcoal-950 hover:bg-camel-100/70 transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" aria-hidden />
        </button>

        {total <= 5 ? (
          <div className="flex items-center justify-center gap-1">
            {dots.map((dot, i) => {
              const active = i === normalizedVisual
              return (
                <button
                  key={dot.key}
                  type="button"
                  aria-label={dot.label}
                  aria-current={active ? 'true' : undefined}
                  title={dot.label}
                  className="inline-flex h-8 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-camel-500/70 home-breed-pager-dot-btn cursor-pointer"
                  style={{ width: DOT_SLOT_WIDTH_PX }}
                  onClick={() => go(i)}
                >
                  <span
                    className={`rounded-full transition-[width,background-color,opacity] duration-300 ease-out ${
                      active ? 'bg-camel-500' : 'bg-old-money-300 hover:bg-old-money-400'
                    }`}
                    style={{
                      width: active ? 16 : 6,
                      height: 5,
                      opacity: active ? 1 : 0.85,
                    }}
                    aria-hidden="true"
                  />
                </button>
              )
            })}
          </div>
        ) : (
          <div
            className="relative h-8 overflow-hidden select-none"
            style={{ width: 5 * DOT_SLOT_WIDTH_PX }}
          >
            <div
              className="relative h-full w-full"
              style={{
                transform: `translate3d(${-step * DOT_SLOT_WIDTH_PX}px, 0, 0)`,
                transition: skipDotTransition
                  ? 'none'
                  : `transform ${HOME_BREED_TRANSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
                willChange: 'transform',
              }}
            >
              {DOT_RAIL_SLOTS.map((offset) => {
                const slot = step + offset
                const dist = Math.abs(offset)
                const targetIndex = ((slot % total) + total) % total
                const dot = dots[targetIndex]
                const active = dist === 0
                const dotWidth = dist === 0 ? 16 : dist === 1 ? 6 : 4
                const dotHeight = dist <= 1 ? 5 : 4
                const dotOpacity = dist === 0 ? 1 : dist === 1 ? 0.85 : dist === 2 ? 0.4 : 0
                const dotScale = dist <= 1 ? 1 : dist === 2 ? 0.85 : 0.5

                return (
                  <button
                    key={slot}
                    type="button"
                    aria-label={dot?.label ?? `Слайд ${targetIndex + 1}`}
                    aria-current={active ? 'true' : undefined}
                    aria-hidden={dist >= 3 ? true : undefined}
                    tabIndex={dist >= 3 ? -1 : 0}
                    title={dot?.label}
                    className="absolute top-0 h-8 flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-camel-500/70 home-breed-pager-dot-btn cursor-pointer"
                    style={{
                      width: DOT_SLOT_WIDTH_PX,
                      left: `calc(50% + ${slot * DOT_SLOT_WIDTH_PX}px - ${DOT_SLOT_WIDTH_PX / 2}px)`,
                    }}
                    onClick={() => {
                      if (offset !== 0) {
                        go(targetIndex, offset > 0 ? 1 : -1)
                      }
                    }}
                  >
                    <span
                      className={`rounded-full transition-[width,height,background-color,opacity,transform] duration-300 ease-out ${
                        active ? 'bg-camel-500' : 'bg-old-money-300 hover:bg-old-money-400'
                      }`}
                      style={{
                        width: dotWidth,
                        height: dotHeight,
                        opacity: dotOpacity,
                        transform: `scale(${dotScale})`,
                      }}
                      aria-hidden="true"
                    />
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={next}
          aria-label="Следующая порода"
          title="Следующая порода"
          className="inline-flex h-7 w-7 min-h-[32px] min-w-[32px] items-center justify-center rounded-full text-charcoal-600 hover:text-charcoal-950 hover:bg-camel-100/70 transition-colors cursor-pointer"
        >
          <ChevronRight className="w-3.5 h-3.5" aria-hidden />
        </button>
      </nav>
    </div>
  )
}
