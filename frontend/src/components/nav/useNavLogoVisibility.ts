import { useEffect, useState, type RefObject } from 'react'

export type NavLogoMode = 'full' | 'badge' | 'hidden'

/**
 * Nav brand logo visibility:
 * The brand logo in the navigation header is always visible on all pages (desktop and mobile).
 * On desktop, if the full horizontal logo collides with the centered nav links (e.g. 1280px–1520px),
 * fall back to the compact emblem badge instead of hiding the brand altogether.
 */
export function useNavLogoVisibility(
  logoRef?: RefObject<HTMLElement | null>,
  navCenterRef?: RefObject<HTMLElement | null>
) {
  const [logoMode, setLogoMode] = useState<NavLogoMode>('full')

  useEffect(() => {
    const logoEl = logoRef?.current
    const navEl = navCenterRef?.current
    if (!logoEl || !navEl) return

    const GAP_PX = 16
    const FULL_LOGO_MIN_WIDTH = 320
    const BADGE_LOGO_MIN_WIDTH = 54

    const checkOverlap = () => {
      const logoRect = logoEl.getBoundingClientRect()
      const navRect = navEl.getBoundingClientRect()
      const available = navRect.left - logoRect.left - GAP_PX

      if (window.innerWidth >= 1280 && available >= FULL_LOGO_MIN_WIDTH) {
        setLogoMode('full')
      } else if (available >= BADGE_LOGO_MIN_WIDTH) {
        setLogoMode('badge')
      } else {
        setLogoMode('hidden')
      }
    }

    const observer = new ResizeObserver(checkOverlap)
    observer.observe(logoEl)
    observer.observe(navEl)
    window.addEventListener('resize', checkOverlap)

    // Defer initial geometry read to next animation frame to prevent forced layout / reflow during hydration
    const rafId = window.requestAnimationFrame(checkOverlap)

    return () => {
      window.cancelAnimationFrame(rafId)
      observer.disconnect()
      window.removeEventListener('resize', checkOverlap)
    }
  }, [logoRef, navCenterRef])

  const logoVisible = logoMode !== 'hidden'
  const logoOpacity = logoVisible ? 1 : 0

  return { logoMode, logoVisible, logoOpacity }
}
