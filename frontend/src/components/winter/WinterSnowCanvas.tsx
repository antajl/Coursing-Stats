import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useSeasonalTheme } from '../../lib/seasonalTheme'
import { clearFrostCss, installFrostCss } from './snowFrost'
import {
  clearSnowLedges,
  createFlakes,
  createFlakeSprites,
  pruneDisconnectedLedges,
  scanSnowLedges,
  stepAndRenderSnow,
  syncSnowLedgesLayout,
  type LedgeStateCache,
  type SnowSimulation,
} from './snowPhysics'

function getTargetFlakeCount(viewportWidth: number): number {
  if (viewportWidth < 768) return 40
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 8 : 8
  return cores <= 4 ? 52 : 85
}

function sizeCanvas(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  dpr: number,
): void {
  canvas.width = Math.floor(width * dpr)
  canvas.height = Math.floor(height * dpr)
  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
}

export function WinterSnowLedgeLayer() {
  const { isWinter, snowEnabled } = useSeasonalTheme()
  if (!isWinter || !snowEnabled) return null

  return (
    <div
      id="winter-snow-ledge-layer"
      data-snow-ledge-layer
      className="pointer-events-none absolute inset-0 z-40 overflow-x-clip print:hidden"
      aria-hidden="true"
    />
  )
}

export function WinterSnowCanvas() {
  const { isWinter, snowEnabled } = useSeasonalTheme()
  const { pathname, search, key } = useLocation()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const refreshLedgesRef = useRef<(() => void) | null>(null)
  const clearLedgesRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (!isWinter || !snowEnabled) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const ledgeLayer = document.getElementById('winter-snow-ledge-layer')
    installFrostCss()
    const ledgeCache = new WeakMap<Element, LedgeStateCache>()
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const sim: SnowSimulation = {
      width: window.innerWidth,
      height: window.innerHeight,
      flakes: [],
      ledges: [],
      puffs: [],
      sprites: createFlakeSprites(),
      idleSec: 2,
      frostLevel: 1,
      elapsedSec: 0,
      lastDriftSyncSec: -1,
    }

    const syncCanvasSize = () => {
      const width = window.innerWidth
      const height = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      sizeCanvas(canvas, ctx, width, height, dpr)
      sim.width = width
      sim.height = height

      const targetCount = getTargetFlakeCount(width)
      if (sim.flakes.length !== targetCount) {
        sim.flakes = createFlakes(targetCount, width, height)
      }
    }

    const refreshLedges = () => {
      sim.ledges = scanSnowLedges(ledgeCache, sim.height, ledgeLayer, dpr)
    }
    const clearLedges = () => {
      clearSnowLedges(sim.ledges, ledgeLayer)
      sim.puffs = []
      sim.idleSec = 2
      sim.frostLevel = 1
    }
    refreshLedgesRef.current = refreshLedges
    clearLedgesRef.current = clearLedges

    syncCanvasSize()
    refreshLedges()

    const initialTimer = window.setTimeout(refreshLedges, 400)
    let resizeTimer: number | null = null
    let mutationRafId = 0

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
          pruneDisconnectedLedges(sim.ledges)
          if (mutationRafId) return
          mutationRafId = window.requestAnimationFrame(() => {
            mutationRafId = 0
            refreshLedges()
          })
        })
      : null
    observer?.observe(mainEl!, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'hidden'],
    })

    const resizeObserver =
      mainEl && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            syncSnowLedgesLayout(sim.ledges, ledgeLayer, dpr)
          })
        : null
    resizeObserver?.observe(mainEl!)

    let rafId = 0
    let lastTs = performance.now()

    const tick = (now: number) => {
      if (document.hidden) {
        rafId = 0
        return
      }
      const dtSec = Math.min(0.05, Math.max(0.008, (now - lastTs) / 1000))
      lastTs = now
      stepAndRenderSnow(ctx, sim, dtSec, ledgeLayer, dpr)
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

    const activityEvents = ['keydown', 'pointerdown', 'input'] as const

    window.addEventListener('resize', handleResize, { passive: true })
    for (const evt of activityEvents) {
      window.addEventListener(evt, handleUserActivity, { passive: true })
    }
    document.addEventListener('visibilitychange', handleVisibility)

    if (!document.hidden) {
      rafId = window.requestAnimationFrame(tick)
    }

    return () => {
      clearFrostCss()
      clearLedges()
      refreshLedgesRef.current = null
      clearLedgesRef.current = null
      if (rafId) window.cancelAnimationFrame(rafId)
      if (mutationRafId) window.cancelAnimationFrame(mutationRafId)
      window.clearTimeout(initialTimer)
      if (resizeTimer) window.clearTimeout(resizeTimer)
      observer?.disconnect()
      resizeObserver?.disconnect()
      window.removeEventListener('resize', handleResize)
      for (const evt of activityEvents) {
        window.removeEventListener(evt, handleUserActivity)
      }
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [isWinter, snowEnabled])

  useLayoutEffect(() => {
    if (!isWinter || !snowEnabled) return
    clearLedgesRef.current?.()
    refreshLedgesRef.current?.()
    const raf = window.requestAnimationFrame(() => refreshLedgesRef.current?.())
    const t1 = window.setTimeout(() => refreshLedgesRef.current?.(), 150)
    const t2 = window.setTimeout(() => refreshLedgesRef.current?.(), 600)
    return () => {
      window.cancelAnimationFrame(raf)
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [pathname, search, key, isWinter, snowEnabled])

  if (!isWinter || !snowEnabled) return null

  const isHome = pathname === '/'

  return (
    <canvas
      ref={canvasRef}
      className={`fixed inset-0 z-40 pointer-events-none transition-opacity duration-300 print:hidden ${
        isHome ? 'opacity-90' : 'opacity-45'
      }`}
      aria-hidden="true"
    />
  )
}
