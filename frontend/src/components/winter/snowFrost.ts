export interface FrostLedgeTarget {
  left: number
  width: number
  height: number
  radius: number
  frost: number
  frostVariant: 0 | 1
}

interface FrostSegment {
  x1: number
  y1: number
  x2: number
  y2: number
  t0: number
  t1: number
  width: number
  alpha: number
  whiteAlpha: number
}

interface FrostSpeck {
  x: number
  y: number
  r: number
  t0: number
  alpha: number
  isWhite: boolean
}

export interface FrostVariantData {
  mistCanvas: HTMLCanvasElement
  segments: FrostSegment[]
  specks: FrostSpeck[]
}

const FROST_W = 108
const FROST_H = 74
const SPRITE_SCALE = 2

function mulberry32(seed: number): () => number {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function collectBranchSegments(
  segments: FrostSegment[],
  rand: () => number,
  startX: number,
  startY: number,
  angle: number,
  length: number,
  depth: number,
  tStart: number,
  tSpan: number,
): void {
  const segLen = depth === 0 ? 5.5 : 4.2
  const steps = Math.max(2, Math.floor(length / segLen))
  let x = startX
  let y = startY
  let curAngle = angle

  for (let i = 0; i < steps; i++) {
    curAngle += (rand() - 0.5) * 0.44
    const step = segLen * (0.72 + rand() * 0.50)
    const nx = x + Math.cos(curAngle) * step
    const ny = y + Math.sin(curAngle) * step
    const f0 = i / steps
    const f1 = (i + 1) / steps
    const fade = 1 - f0 * 0.72

    segments.push({
      x1: x,
      y1: y,
      x2: nx,
      y2: ny,
      t0: tStart + f0 * tSpan,
      t1: tStart + f1 * tSpan,
      width: (depth === 0 ? 0.90 : depth === 1 ? 0.65 : 0.48) * (0.65 + 0.35 * fade),
      alpha: (depth === 0 ? 0.30 : depth === 1 ? 0.22 : 0.15) * fade,
      whiteAlpha: 0.58 * fade,
    })

    if (depth < 2 && i > 0 && i < steps - 1 && rand() < (depth === 0 ? 0.44 : 0.26)) {
      const sign = rand() < 0.5 ? -1 : 1
      const branchAngle = curAngle + sign * (0.45 + rand() * 0.52)
      const branchT0 = tStart + f0 * tSpan
      const branchSpan = Math.max(0.12, (1 - branchT0) * (0.55 + rand() * 0.30))
      collectBranchSegments(
        segments,
        rand,
        nx,
        ny,
        branchAngle,
        length * (0.36 + rand() * 0.22),
        depth + 1,
        branchT0,
        branchSpan,
      )
    }

    x = nx
    y = ny
  }
}

function buildMistCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = FROST_W * SPRITE_SCALE
  canvas.height = FROST_H * SPRITE_SCALE
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  ctx.scale(SPRITE_SCALE, SPRITE_SCALE)
  const mist = ctx.createRadialGradient(FROST_W, 0, 1, FROST_W, 0, 96)
  mist.addColorStop(0, 'rgba(148, 188, 224, 0.17)')
  mist.addColorStop(0.45, 'rgba(184, 214, 240, 0.07)')
  mist.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = mist
  ctx.fillRect(0, 0, FROST_W, FROST_H)
  return canvas
}

function buildFrostVariant(seed: number, mistCanvas: HTMLCanvasElement): FrostVariantData {
  const rand = mulberry32(seed)
  const segments: FrostSegment[] = []
  const specks: FrostSpeck[] = []

  // Radiate delicate veins from top & right corner edges (no circle boundary)
  for (let i = 0; i < 9; i++) {
    const t = i / 8
    const sx = FROST_W - 2 - t * 64
    const baseAngle = Math.PI - 0.14 - t * 0.28 + (rand() - 0.5) * 0.22
    const len = 18 + (1 - t) * 44 + rand() * 14
    const tStart = t * 0.28
    collectBranchSegments(segments, rand, sx, 0, baseAngle, len, 0, tStart, 0.65)
  }

  for (let i = 0; i < 8; i++) {
    const t = i / 7
    const sy = 2 + t * 50
    const baseAngle = Math.PI * 0.5 + 0.14 + t * 0.30 + (rand() - 0.5) * 0.22
    const len = 16 + (1 - t) * 40 + rand() * 12
    const tStart = t * 0.30
    collectBranchSegments(segments, rand, FROST_W, sy, baseAngle, len, 0, tStart, 0.65)
  }

  for (let i = 0; i < 110; i++) {
    const dNorm = Math.pow(rand(), 1.9)
    const d = dNorm * 82
    const theta = Math.PI * 0.5 + rand() * (Math.PI * 0.5)
    const px = FROST_W + Math.cos(theta) * d
    const py = Math.sin(theta) * d
    if (px < 0 || py > FROST_H) continue
    const fade = 1 - dNorm
    specks.push({
      x: px,
      y: py,
      r: 0.45 + rand() * 0.65,
      t0: dNorm * 0.72,
      alpha: (i % 2 === 0 ? 0.55 : 0.24) * fade,
      isWhite: i % 2 === 0,
    })
  }

  return { mistCanvas, segments, specks }
}

export function createFrostSprites(): FrostVariantData[] {
  const mistCanvas = buildMistCanvas()
  return [buildFrostVariant(202601, mistCanvas), buildFrostVariant(202609, mistCanvas)]
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5)
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.lineTo(x + w - rad, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad)
  ctx.lineTo(x + w, y + h - rad)
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h)
  ctx.lineTo(x + rad, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad)
  ctx.lineTo(x, y + rad)
  ctx.quadraticCurveTo(x, y, x + rad, y)
  ctx.closePath()
}

function renderCornerFrost(
  ctx: CanvasRenderingContext2D,
  variant: FrostVariantData,
  progress: number,
  scale: number,
): void {
  ctx.save()
  ctx.translate(-FROST_W * scale, 0)
  ctx.scale(scale, scale)

  ctx.globalAlpha = Math.min(1, progress * 1.15)
  ctx.drawImage(variant.mistCanvas, 0, 0, FROST_W, FROST_H)

  ctx.lineCap = 'round'
  for (const seg of variant.segments) {
    if (progress <= seg.t0) continue
    const frac = progress >= seg.t1 ? 1 : (progress - seg.t0) / Math.max(0.001, seg.t1 - seg.t0)
    const ex = seg.x1 + (seg.x2 - seg.x1) * frac
    const ey = seg.y1 + (seg.y2 - seg.y1) * frac

    ctx.globalAlpha = seg.whiteAlpha
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = seg.width + 0.35
    ctx.beginPath()
    ctx.moveTo(seg.x1 + 0.45, seg.y1 + 0.45)
    ctx.lineTo(ex + 0.45, ey + 0.45)
    ctx.stroke()

    ctx.globalAlpha = seg.alpha
    ctx.strokeStyle = '#3e6c9a'
    ctx.lineWidth = seg.width
    ctx.beginPath()
    ctx.moveTo(seg.x1, seg.y1)
    ctx.lineTo(ex, ey)
    ctx.stroke()
  }

  for (const sp of variant.specks) {
    if (progress <= sp.t0) continue
    const localFade = Math.min(1, (progress - sp.t0) * 4)
    ctx.globalAlpha = sp.alpha * localFade
    ctx.fillStyle = sp.isWhite ? '#ffffff' : '#42709e'
    ctx.beginPath()
    ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.restore()
}

export function drawLedgeFrost(
  ctx: CanvasRenderingContext2D,
  ledge: FrostLedgeTarget,
  viewTop: number,
  viewportWidth: number,
  viewportHeight: number,
  variants: FrostVariantData[],
  globalFrost: number,
): void {
  const effectiveFrost = Math.min(1, Math.max(ledge.frost, globalFrost * 0.9 + ledge.frost * 0.35))
  if (effectiveFrost <= 0.02) return

  const variant = variants[ledge.frostVariant] ?? variants[0]
  if (!variant) return

  const rectLeft = ledge.left - 2
  const rectWidth = ledge.width + 4
  const viewBottom = viewTop + ledge.height
  const scale = viewportWidth < 640 ? 0.68 : 1

  ctx.save()
  traceRoundedRect(ctx, rectLeft, viewTop, rectWidth, ledge.height, ledge.radius)
  ctx.clip()

  if (viewTop >= 44 && viewTop <= viewportHeight + 16) {
    ctx.save()
    ctx.translate(rectLeft + rectWidth, viewTop)
    renderCornerFrost(ctx, variant, effectiveFrost, scale)
    ctx.restore()
  }

  if (ledge.height >= 88 && viewBottom >= 56 && viewBottom <= viewportHeight + 24) {
    ctx.save()
    ctx.translate(rectLeft, viewBottom)
    ctx.rotate(Math.PI)
    renderCornerFrost(ctx, variant, effectiveFrost, scale)
    ctx.restore()
  }

  ctx.restore()
}
