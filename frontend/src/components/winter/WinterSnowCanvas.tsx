import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useSeasonalTheme } from '../../lib/seasonalTheme'
import {
  createFlakes,
  createFlakeSprites,
  createFrostSprites,
  scanSnowLedges,
  stepAndRenderSnow,
  type LedgeStateCache,
  type SnowSimulation,
} from './snowPhysics'

function getTargetFlakeCount(viewportWidth: number): number {
  if (viewportWidth < 768) return 40
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 8 : 8
  return cores <= 4 ? 52 : 85
}

export function WinterSnowCanvas() {
  const { isWinter, snowEnabled } = useSeasonalTheme()
  const { pathname } = useLocation()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const refreshLedgesRef = useRef<(() => void) | null>(null)
  const clearLedgesRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (!isWinter || !snowEnabled) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const ledgeCache = new WeakMap<Element, LedgeStateCache>()
    const sim: SnowSimulation = {
      width: window.innerWidth,
      height: window.innerHeight,
      flakes: [],
      ledges: [],
      puffs: [],
      sprites: createFlakeSprites(),
      frostSprites: createFrostSprites(),
      idleSec: 0,
      frostLevel: 0,
    }

    const syncCanvasSize = () => {
      const width = window.innerWidth
      const height = window.innerHeight
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      sim.width = width
      sim.height = height

      const targetCount = getTargetFlakeCount(width)
      if (sim.flakes.length !== targetCount) {
        sim.flakes = createFlakes(targetCount, width, height)
      }
    }

    const refreshLedges = () => {
      sim.ledges = scanSnowLedges(ledgeCache, sim.height)
    }
    const clearLedges = () => {
      sim.ledges = []
      sim.puffs = []
      sim.idleSec = 0
      sim.frostLevel = 0
    }
    refreshLedgesRef.current = refreshLedges
    clearLedgesRef.current = clearLedges

    syncCanvasSize()
    refreshLedges()

    const initialTimer = window.setTimeout(refreshLedges, 400)
    let resizeTimer: number | null = null
    let mutationTimer: number | null = null

    const handleResize = () => {
      if (resizeTimer) window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        syncCanvasSize()
        refreshLedges()
      }, 250)
    }

    const handleUserActivity = () => {
      sim.idleSec = 0
    }

    const mainEl = document.getElementById('main-content')
    const observer = mainEl
      ? new MutationObserver(() => {
          if (mutationTimer !== null) return
          mutationTimer = window.setTimeout(() => {
            mutationTimer = null
            refreshLedges()
          }, 250)
        })
      : null
    observer?.observe(mainEl!, { childList: true, subtree: true })

    let rafId = 0
    let lastTs = performance.now()

    const tick = (now: number) => {
      if (document.hidden) {
        rafId = 0
        return
      }
      const dtSec = Math.min(0.05, Math.max(0.008, (now - lastTs) / 1000))
      lastTs = now
      stepAndRenderSnow(ctx, sim, dtSec, window.scrollY || 0)
      rafId = window.requestAnimationFrame(tick)
    }

    const handleVisibility = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId)
          rafId = 0
        }
      } else if (!rafId) {
        lastTs = performance.now()
        rafId = window.requestAnimationFrame(tick)
      }
    }

    window.addEventListener('resize', handleResize, { passive: true })
    window.addEventListener('keydown', handleUserActivity, { passive: true })
    window.addEventListener('pointerdown', handleUserActivity, { passive: true })
    window.addEventListener('input', handleUserActivity, { passive: true })
    document.addEventListener('visibilitychange', handleVisibility)

    if (!document.hidden) {
      rafId = window.requestAnimationFrame(tick)
    }

    return () => {
      refreshLedgesRef.current = null
      clearLedgesRef.current = null
      if (rafId) window.cancelAnimationFrame(rafId)
      window.clearTimeout(initialTimer)
      if (resizeTimer) window.clearTimeout(resizeTimer)
      if (mutationTimer) window.clearTimeout(mutationTimer)
      observer?.disconnect()
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('keydown', handleUserActivity)
      window.removeEventListener('pointerdown', handleUserActivity)
      window.removeEventListener('input', handleUserActivity)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [isWinter, snowEnabled])

  useEffect(() => {
    if (!isWinter || !snowEnabled) return
    clearLedgesRef.current?.()
    const raf = window.requestAnimationFrame(() => refreshLedgesRef.current?.())
    const t1 = window.setTimeout(() => refreshLedgesRef.current?.(), 150)
    const t2 = window.setTimeout(() => refreshLedgesRef.current?.(), 600)
    return () => {
      window.cancelAnimationFrame(raf)
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [pathname, isWinter, snowEnabled])

  if (!isWinter || !snowEnabled) return null

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 z-40 pointer-events-none print:hidden"
      aria-hidden="true"
    />
  )
}
