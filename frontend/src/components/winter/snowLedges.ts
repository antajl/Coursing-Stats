export interface LedgeStateCache {
  heights: Float32Array
  frost: number
  variant: 0 | 1
}

export interface SnowLedge {
  el: Element
  left: number
  width: number
  height: number
  radius: number
  docTop: number
  heights: Float32Array
  frostVariant: 0 | 1
  frost: number
}

const LEDGE_SELECTOR =
  '[data-snow-ledge], .cs-glass-card, .home-v2-season-top--compact, .home-v2-season-top--mobile, .home-v2-monolith-shell, .rounded-2xl, .rounded-xl'
const SKIP_TAGS = new Set(['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA', 'FOOTER', 'NAV'])
const BUCKET_PX = 6
const MAX_DRIFT = 10
const MAX_LEDGES = 24
const EDGE_MARGIN = 2

function edgeTaper(index: number, count: number): number {
  if (count <= 1) return 0
  const t = index / (count - 1)
  return Math.sin(Math.PI * Math.min(1, Math.max(0, t)))
}

function cornerDrop(offsetFromEdge: number, width: number, radius: number): number {
  if (radius <= 0) return 0
  const distFromLeft = offsetFromEdge + EDGE_MARGIN
  const distFromRight = width + EDGE_MARGIN - offsetFromEdge
  const d = Math.min(distFromLeft, distFromRight)
  if (d >= radius) return 0
  const dx = radius - d
  return radius - Math.sqrt(Math.max(0, radius * radius - dx * dx))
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

export function scanSnowLedges(
  prevByEl: WeakMap<Element, LedgeStateCache>,
  viewportHeight: number,
): SnowLedge[] {
  const root = document.getElementById('main-content')
  if (!root) return []

  const candidates = Array.from(root.querySelectorAll(LEDGE_SELECTOR))
  const candidateSet = new Set(candidates)
  const scrollY = window.scrollY || 0
  const viewportMid = viewportHeight * 0.5

  const collected: Array<{ ledge: SnowLedge; dist: number }> = []

  for (let i = 0; i < candidates.length; i++) {
    const el = candidates[i]
    if (SKIP_TAGS.has(el.tagName)) continue

    let parent = el.parentElement
    let hasAncestorMatch = false
    while (parent && parent !== root) {
      if (candidateSet.has(parent)) {
        hasAncestorMatch = true
        break
      }
      parent = parent.parentElement
    }
    if (hasAncestorMatch) continue

    const rect = el.getBoundingClientRect()
    if (rect.width < 200 || rect.height < 56) continue

    const computedRadius = Number.parseFloat(window.getComputedStyle(el).borderTopLeftRadius)
    const radius = Number.isFinite(computedRadius)
      ? Math.min(20, Math.max(0, computedRadius))
      : 16

    const left = rect.left + EDGE_MARGIN
    const width = Math.max(40, rect.width - EDGE_MARGIN * 2)
    const buckets = Math.max(8, Math.floor(width / BUCKET_PX) + 1)

    let cached = prevByEl.get(el)
    if (!cached || cached.heights.length !== buckets) {
      cached = {
        heights: cached ? cached.heights : seedLedgeHeights(buckets),
        frost: cached ? cached.frost : 0,
        variant: cached ? cached.variant : ((i % 2) as 0 | 1),
      }
      if (cached.heights.length !== buckets) {
        cached.heights = seedLedgeHeights(buckets)
      }
      prevByEl.set(el, cached)
    }

    const state = cached
    const ledge: SnowLedge = {
      el,
      left,
      width,
      height: rect.height,
      radius,
      docTop: rect.top + scrollY,
      heights: state.heights,
      frostVariant: state.variant,
      get frost() {
        return state.frost
      },
      set frost(value: number) {
        state.frost = value
      },
    }

    collected.push({
      ledge,
      dist: Math.abs(rect.top - viewportMid),
    })
  }

  collected.sort((a, b) => a.dist - b.dist)
  return collected.slice(0, MAX_LEDGES).map((item) => item.ledge)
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
    const delta = weights[offset + 2]
    const next = heights[idx] + delta * edgeTaper(idx, count)
    heights[idx] = Math.min(MAX_DRIFT, next)
  }

  ledge.frost = Math.min(1, ledge.frost + 0.022)
}

function traceSmoothedRidge(
  ctx: CanvasRenderingContext2D,
  pts: Array<{ x: number; y: number }>,
  offsetY: number,
): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const midX = (pts[i].x + pts[i + 1].x) * 0.5
    const midY = (pts[i].y + pts[i + 1].y) * 0.5 + offsetY
    ctx.quadraticCurveTo(pts[i].x, pts[i].y + offsetY, midX, midY)
  }
  const last = pts[pts.length - 1]
  ctx.lineTo(last.x, last.y + offsetY)
}

function fillCurvedSnowLayer(
  ctx: CanvasRenderingContext2D,
  topPts: Array<{ x: number; y: number }>,
  botPts: Array<{ x: number; y: number }>,
  offsetY: number,
  fillStyle: string,
): void {
  ctx.beginPath()
  ctx.moveTo(botPts[0].x, botPts[0].y + offsetY)
  traceSmoothedRidge(ctx, topPts, offsetY)
  for (let i = botPts.length - 1; i >= 0; i--) {
    ctx.lineTo(botPts[i].x, botPts[i].y + offsetY)
  }
  ctx.closePath()
  ctx.fillStyle = fillStyle
  ctx.fill()
}

export function drawLedgeCap(
  ctx: CanvasRenderingContext2D,
  ledge: SnowLedge,
  viewTop: number,
): void {
  const { left, width, radius, heights } = ledge
  const count = heights.length
  if (count < 3) return

  const step = width / (count - 1)
  const topPts: Array<{ x: number; y: number }> = []
  const botPts: Array<{ x: number; y: number }> = []
  for (let i = 0; i < count; i++) {
    const dx = i * step
    const baseY = viewTop + cornerDrop(dx, width, radius)
    botPts.push({ x: left + dx, y: baseY + 0.5 })
    topPts.push({ x: left + dx, y: baseY - heights[i] })
  }

  fillCurvedSnowLayer(ctx, topPts, botPts, 2, 'rgba(96, 132, 172, 0.34)')
  fillCurvedSnowLayer(ctx, topPts, botPts, 0, 'rgba(255, 255, 255, 0.98)')

  ctx.beginPath()
  ctx.moveTo(botPts[0].x, botPts[0].y - 0.5)
  traceSmoothedRidge(ctx, topPts, 0)
  ctx.strokeStyle = 'rgba(164, 194, 224, 0.85)'
  ctx.lineWidth = 1.15
  ctx.stroke()
}
