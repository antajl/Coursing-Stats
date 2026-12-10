import {
  CAP_PAD_TOP,
  CAP_PAD_X,
  EDGE_MARGIN,
  createCapCanvas,
  ensureCapBuffer,
  renderLedgeCap,
  type LedgeStateCache,
  type SnowLedge,
} from './snowLedgeCap'

export type { LedgeStateCache, SnowLedge }

const LEDGE_SELECTOR =
  '[data-snow-ledge], .cs-glass-card, .home-v2-season-top--compact, .home-v2-season-top--mobile, .home-v2-monolith-shell, .rounded-2xl, .rounded-xl'
const SKIP_TAGS = new Set(['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA', 'FOOTER', 'NAV'])
const BUCKET_PX = 6
const MAX_DRIFT = 10
const MAX_LEDGES = 24

function edgeTaper(index: number, count: number): number {
  if (count <= 1) return 0
  const t = index / (count - 1)
  return Math.sin(Math.PI * Math.min(1, Math.max(0, t)))
}

function seedLedgeHeights(count: number): Float32Array {
  const heights = new Float32Array(count)
  const phase = Math.random() * Math.PI * 2
  for (let i = 0; i < count; i++) {
    const base = 1.2 + 0.5 * Math.sin(i * 0.28 + phase)
    heights[i] = base * edgeTaper(i, count)
  }
  return heights
}

function parseRadius(raw: string): number {
  const parsed = Number.parseFloat(raw)
  return Number.isFinite(parsed) ? Math.min(20, Math.max(0, parsed)) : 16
}

function clearElementFrost(el: Element): void {
  el.removeAttribute('data-snow-frost')
  if (el instanceof HTMLElement) {
    el.style.removeProperty('--frost-ox')
    el.style.removeProperty('--frost-oy')
    el.style.removeProperty('--frost-card-alpha')
  }
}

function computeClipPath(
  rect: DOMRect,
  clipRect: DOMRect | null,
  capWidth: number,
): string {
  if (!clipRect) return ''
  const capLeft = rect.left + EDGE_MARGIN - CAP_PAD_X
  const capRight = capLeft + capWidth
  const clipLeft = Math.max(0, clipRect.left - capLeft)
  const clipRight = Math.max(0, capRight - clipRect.right)
  if (clipLeft + clipRight >= capWidth) return 'inset(0 100% 0 0)'
  if (clipLeft > 0.5 || clipRight > 0.5) {
    return `inset(0 ${clipRight.toFixed(1)}px 0 ${clipLeft.toFixed(1)}px)`
  }
  return ''
}

export function scanSnowLedges(
  prevByEl: WeakMap<Element, LedgeStateCache>,
  viewportHeight: number,
  ledgeLayer: HTMLElement | null,
  dpr = 1,
): SnowLedge[] {
  const root = document.getElementById('main-content')
  if (!root || !ledgeLayer) return []

  const layerRect = ledgeLayer.getBoundingClientRect()
  const candidates = Array.from(root.querySelectorAll(LEDGE_SELECTOR))
  const candidateSet = new Set(candidates)
  const viewportMid = viewportHeight * 0.5
  const clipCache = new Map<Element, boolean>()

  const isClipBox = (node: Element): boolean => {
    const cached = clipCache.get(node)
    if (cached !== undefined) return cached
    const ox = window.getComputedStyle(node).overflowX
    const result = ox === 'hidden' || ox === 'clip'
    clipCache.set(node, result)
    return result
  }

  const collected: Array<{ ledge: SnowLedge; dist: number }> = []

  for (let i = 0; i < candidates.length; i++) {
    const el = candidates[i]
    if (SKIP_TAGS.has(el.tagName)) continue

    let parent = el.parentElement
    let hasAncestorMatch = false
    let clipAncestor: Element | null = null
    while (parent && parent !== root) {
      if (candidateSet.has(parent)) {
        hasAncestorMatch = true
        break
      }
      if (!clipAncestor && isClipBox(parent)) clipAncestor = parent
      parent = parent.parentElement
    }
    if (hasAncestorMatch) continue

    const rect = el.getBoundingClientRect()
    if (rect.width < 200 || rect.height < 56) continue

    const style = window.getComputedStyle(el)
    if (style.position === 'fixed' || style.position === 'sticky' || style.visibility === 'hidden') {
      continue
    }

    const radiusLeft = parseRadius(style.borderTopLeftRadius)
    const radiusRight = parseRadius(style.borderTopRightRadius)
    const left = rect.left + EDGE_MARGIN
    const width = Math.max(40, rect.width - EDGE_MARGIN * 2)
    const buckets = Math.max(8, Math.floor(width / BUCKET_PX) + 1)

    let cached = prevByEl.get(el)
    if (!cached) {
      cached = {
        heights: seedLedgeHeights(buckets),
        frost: 0,
        variant: (Math.floor(Math.random() * 4) as 0 | 1 | 2 | 3),
        frostDelay: Math.random() * 0.25,
        frostRate: 0.72 + Math.random() * 0.56,
        edgeOffset: Math.floor(Math.random() * 340),
        frostPhase: Math.random() * Math.PI * 2,
        frostSpeed: 0.04 + Math.random() * 0.05,
      }
      prevByEl.set(el, cached)
    } else if (cached.heights.length !== buckets) {
      cached.heights = seedLedgeHeights(buckets)
    }

    if (!cached.capCanvas) {
      const created = createCapCanvas()
      cached.capCanvas = created.capCanvas
      cached.capCtx = created.capCtx
    }

    const state = cached
    const relLeft = rect.left - layerRect.left + EDGE_MARGIN - CAP_PAD_X
    const relTop = rect.top - layerRect.top - CAP_PAD_TOP
    const ledge: SnowLedge = {
      el,
      left,
      width,
      height: rect.height,
      radiusLeft,
      radiusRight,
      viewTop: rect.top,
      relLeft,
      relTop,
      capWidth: 0,
      capHeight: 0,
      capDpr: dpr,
      dirty: true,
      clipAncestor,
      lastClipPath: '',
      capCanvas: state.capCanvas!,
      capCtx: state.capCtx ?? null,
      heights: state.heights,
      frostVariant: state.variant,
      frostDelay: state.frostDelay,
      frostRate: state.frostRate,
      edgeOffset: state.edgeOffset,
      frostPhase: state.frostPhase,
      frostSpeed: state.frostSpeed,
      get frost() {
        return state.frost
      },
      set frost(value: number) {
        state.frost = value
      },
    }

    ensureCapBuffer(ledge, dpr)
    ledge.capCanvas.style.transform = `translate3d(${relLeft.toFixed(1)}px, ${relTop.toFixed(1)}px, 0)`
    collected.push({ ledge, dist: Math.abs(rect.top - viewportMid) })
  }

  collected.sort((a, b) => a.dist - b.dist)
  const selected = collected.slice(0, MAX_LEDGES).map((item) => item.ledge)
  const selectedEls = new Set(selected.map((l) => l.el))
  const selectedCanvases = new Set(selected.map((l) => l.capCanvas))

  for (const child of Array.from(ledgeLayer.children)) {
    if (!selectedCanvases.has(child as HTMLCanvasElement)) child.remove()
  }

  for (const el of document.querySelectorAll('[data-snow-frost="1"]')) {
    if (!selectedEls.has(el)) clearElementFrost(el)
  }

  for (const l of selected) {
    if (l.capCanvas.parentElement !== ledgeLayer) ledgeLayer.appendChild(l.capCanvas)
    renderLedgeCap(l)
    l.el.setAttribute('data-snow-frost', '1')
    if (l.el instanceof HTMLElement) {
      l.el.style.setProperty('--frost-ox', `-${l.edgeOffset}px`)
      l.el.style.setProperty('--frost-oy', `-${(l.edgeOffset * 3) % 340}px`)
    }
  }

  return selected
}

export function syncSnowLedgesLayout(
  ledges: SnowLedge[],
  ledgeLayer: HTMLElement | null,
  dpr: number,
): void {
  if (!ledgeLayer || ledges.length === 0) return

  // Batched DOM reads before any writes to avoid layout thrashing
  const layerRect = ledgeLayer.getBoundingClientRect()
  const clipRects = new Map<Element, DOMRect>()
  const snapshots = ledges.map((ledge) => {
    if (!ledge.el.isConnected) return { ledge, rect: null, clipRect: null }
    const rect = ledge.el.getBoundingClientRect()
    let clipRect: DOMRect | null = null
    if (ledge.clipAncestor && ledge.clipAncestor.isConnected) {
      clipRect = clipRects.get(ledge.clipAncestor) ?? ledge.clipAncestor.getBoundingClientRect()
      clipRects.set(ledge.clipAncestor, clipRect)
    }
    return { ledge, rect, clipRect }
  })

  for (let i = snapshots.length - 1; i >= 0; i--) {
    const { ledge, rect, clipRect } = snapshots[i]
    if (!rect || rect.width < 200 || rect.height < 56) {
      ledge.capCanvas.remove()
      if (ledge.el.isConnected) clearElementFrost(ledge.el)
      ledges.splice(i, 1)
      continue
    }

    const newWidth = Math.max(40, rect.width - EDGE_MARGIN * 2)
    ledge.viewTop = rect.top
    ledge.left = rect.left + EDGE_MARGIN

    if (Math.abs(newWidth - ledge.width) > 0.5 || ledge.capDpr !== dpr) {
      ledge.width = newWidth
      const buckets = Math.max(8, Math.floor(newWidth / BUCKET_PX) + 1)
      if (ledge.heights.length !== buckets) ledge.heights = seedLedgeHeights(buckets)
      ensureCapBuffer(ledge, dpr)
      ledge.dirty = true
    }

    const relLeft = rect.left - layerRect.left + EDGE_MARGIN - CAP_PAD_X
    const relTop = rect.top - layerRect.top - CAP_PAD_TOP
    if (Math.abs(relLeft - ledge.relLeft) > 0.25 || Math.abs(relTop - ledge.relTop) > 0.25) {
      ledge.relLeft = relLeft
      ledge.relTop = relTop
      ledge.capCanvas.style.transform = `translate3d(${relLeft.toFixed(1)}px, ${relTop.toFixed(1)}px, 0)`
    }

    const nextClip = computeClipPath(rect, clipRect, ledge.capWidth)
    if (nextClip !== ledge.lastClipPath) {
      ledge.lastClipPath = nextClip
      ledge.capCanvas.style.clipPath = nextClip
    }

    if (ledge.dirty) renderLedgeCap(ledge)
  }
}

export function pruneDisconnectedLedges(ledges: SnowLedge[]): void {
  for (let i = ledges.length - 1; i >= 0; i--) {
    if (!ledges[i].el.isConnected) {
      ledges[i].capCanvas.remove()
      ledges.splice(i, 1)
    }
  }
}

export function clearSnowFrostMarks(): void {
  for (const el of document.querySelectorAll('[data-snow-frost="1"]')) {
    clearElementFrost(el)
  }
}

export function clearSnowLedges(ledges: SnowLedge[], ledgeLayer: HTMLElement | null): void {
  ledgeLayer?.replaceChildren()
  ledges.length = 0
  clearSnowFrostMarks()
}

export function addSnowAtLedge(ledge: SnowLedge, flakeX: number): void {
  const { heights, left, width } = ledge
  const count = heights.length
  if (count < 3) return

  const norm = Math.min(1, Math.max(0, (flakeX - left) / width))
  const center = Math.round(norm * (count - 1))
  const weights = [0.28, 0.68, 1.18, 0.68, 0.28]

  for (let offset = -2; offset <= 2; offset++) {
    const idx = center + offset
    if (idx < 0 || idx >= count) continue
    const next = heights[idx] + weights[offset + 2] * edgeTaper(idx, count)
    heights[idx] = Math.min(MAX_DRIFT, next)
  }

  ledge.frost = Math.min(1, ledge.frost + 0.022)
  ledge.dirty = true
}
