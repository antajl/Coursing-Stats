export const CAP_PAD_TOP = 12
export const CAP_PAD_X = 2
export const CAP_PAD_BOTTOM = 4
export const EDGE_MARGIN = 2

export interface LedgeStateCache {
  heights: Float32Array
  frost: number
  variant: 0 | 1 | 2 | 3
  frostDelay: number
  frostRate: number
  edgeOffset: number
  frostPhase: number
  frostSpeed: number
  capCanvas?: HTMLCanvasElement
  capCtx?: CanvasRenderingContext2D | null
}

export interface SnowLedge {
  el: Element
  left: number
  width: number
  height: number
  radiusLeft: number
  radiusRight: number
  viewTop: number
  relLeft: number
  relTop: number
  capWidth: number
  capHeight: number
  capDpr: number
  dirty: boolean
  clipAncestor: Element | null
  lastClipPath: string
  capCanvas: HTMLCanvasElement
  capCtx: CanvasRenderingContext2D | null
  heights: Float32Array
  frostVariant: 0 | 1 | 2 | 3
  frostDelay: number
  frostRate: number
  edgeOffset: number
  frostPhase: number
  frostSpeed: number
  frost: number
}

export function createCapCanvas(): {
  capCanvas: HTMLCanvasElement
  capCtx: CanvasRenderingContext2D | null
} {
  const capCanvas = document.createElement('canvas')
  capCanvas.style.position = 'absolute'
  capCanvas.style.left = '0'
  capCanvas.style.top = '0'
  capCanvas.style.pointerEvents = 'none'
  capCanvas.style.willChange = 'transform'
  return { capCanvas, capCtx: capCanvas.getContext('2d') }
}

function cornerDrop(
  offsetFromEdge: number,
  width: number,
  radiusLeft: number,
  radiusRight: number,
): number {
  const distFromLeft = offsetFromEdge + EDGE_MARGIN
  const distFromRight = width + EDGE_MARGIN - offsetFromEdge
  const useLeft = distFromLeft <= distFromRight
  const radius = useLeft ? radiusLeft : radiusRight
  const d = useLeft ? distFromLeft : distFromRight
  if (radius <= 0 || d >= radius) return 0
  const dx = radius - d
  return radius - Math.sqrt(Math.max(0, radius * radius - dx * dx))
}

export function ensureCapBuffer(ledge: SnowLedge, dpr: number): void {
  const capWidth = Math.ceil(ledge.width) + CAP_PAD_X * 2
  const maxRadius = Math.max(ledge.radiusLeft, ledge.radiusRight)
  const capHeight = CAP_PAD_TOP + Math.ceil(maxRadius) + CAP_PAD_BOTTOM
  const pixelW = Math.max(1, Math.round(capWidth * dpr))
  const pixelH = Math.max(1, Math.round(capHeight * dpr))
  const canvas = ledge.capCanvas

  if (canvas.width !== pixelW || canvas.height !== pixelH) {
    canvas.width = pixelW
    canvas.height = pixelH
    canvas.style.width = `${capWidth}px`
    canvas.style.height = `${capHeight}px`
    ledge.dirty = true
  }
  ledge.capWidth = capWidth
  ledge.capHeight = capHeight
  ledge.capDpr = dpr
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

export function renderLedgeCap(ledge: SnowLedge): void {
  const ctx = ledge.capCtx
  if (!ctx) return
  const { width, radiusLeft, radiusRight, heights, capWidth, capHeight, capDpr } = ledge
  ledge.dirty = false
  if (heights.length < 3) return

  ctx.setTransform(capDpr, 0, 0, capDpr, 0, 0)
  ctx.clearRect(0, 0, capWidth, capHeight)

  const count = heights.length
  const step = width / (count - 1)
  const topPts: Array<{ x: number; y: number }> = []
  const botPts: Array<{ x: number; y: number }> = []
  for (let i = 0; i < count; i++) {
    const dx = i * step
    const baseY = CAP_PAD_TOP + cornerDrop(dx, width, radiusLeft, radiusRight)
    botPts.push({ x: CAP_PAD_X + dx, y: baseY + 0.5 })
    topPts.push({ x: CAP_PAD_X + dx, y: baseY - heights[i] })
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
