export interface FrostLedgeTarget {
  left: number
  width: number
  height: number
  radius: number
  frost: number
  frostVariant: 0 | 1
}

const FROST_W = 200
const FROST_H = 140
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

function drawJaggedFracture(
  ctx: CanvasRenderingContext2D,
  rand: () => number,
  startX: number,
  startY: number,
  angle: number,
  length: number,
  depth: number,
): void {
  const segLen = depth === 0 ? 7.5 : 5.5
  const steps = Math.max(2, Math.floor(length / segLen))
  const pts: Array<{ x: number; y: number }> = [{ x: startX, y: startY }]
  let x = startX
  let y = startY
  let curAngle = angle

  for (let i = 0; i < steps; i++) {
    curAngle += (rand() - 0.5) * 0.46
    const step = segLen * (0.72 + rand() * 0.52)
    x += Math.cos(curAngle) * step
    y += Math.sin(curAngle) * step
    pts.push({ x, y })

    if (depth < 2 && i > 0 && i < steps - 1 && rand() < (depth === 0 ? 0.48 : 0.30)) {
      const sign = rand() < 0.5 ? -1 : 1
      const branchAngle = curAngle + sign * (0.45 + rand() * 0.55)
      drawJaggedFracture(ctx, rand, x, y, branchAngle, length * (0.36 + rand() * 0.24), depth + 1)
    }
  }

  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  for (let i = 0; i < pts.length - 1; i++) {
    const fade = 1 - i / pts.length
    const alpha = (depth === 0 ? 0.72 : depth === 1 ? 0.54 : 0.38) * (0.38 + 0.62 * fade)
    const width = (depth === 0 ? 1.35 : depth === 1 ? 0.92 : 0.65) * (0.65 + 0.35 * fade)

    // White frost rim beside the crack for depth over icy mist
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.88 * fade).toFixed(3)})`
    ctx.lineWidth = width + 0.55
    ctx.beginPath()
    ctx.moveTo(pts[i].x + 0.7, pts[i].y + 0.7)
    ctx.lineTo(pts[i + 1].x + 0.7, pts[i + 1].y + 0.7)
    ctx.stroke()

    // Crisp arctic slate-blue fracture line visible on white & icy cards
    ctx.strokeStyle = `rgba(44, 92, 142, ${alpha.toFixed(3)})`
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(pts[i].x, pts[i].y)
    ctx.lineTo(pts[i + 1].x, pts[i + 1].y)
    ctx.stroke()
  }
}

function buildFrostCornerSprite(seed: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = FROST_W * SPRITE_SCALE
  canvas.height = FROST_H * SPRITE_SCALE
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  ctx.scale(SPRITE_SCALE, SPRITE_SCALE)
  const rand = mulberry32(seed)

  // Layer 1: Corner Frost Mist (frosted glass patch at top-right corner)
  const mist = ctx.createRadialGradient(FROST_W, 0, 2, FROST_W, 0, 170)
  mist.addColorStop(0, 'rgba(128, 174, 218, 0.45)')
  mist.addColorStop(0.40, 'rgba(166, 204, 238, 0.24)')
  mist.addColorStop(0.76, 'rgba(206, 228, 248, 0.08)')
  mist.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = mist
  ctx.fillRect(0, 0, FROST_W, FROST_H)

  const glint = ctx.createRadialGradient(FROST_W, 0, 0, FROST_W, 0, 62)
  glint.addColorStop(0, 'rgba(255, 255, 255, 0.65)')
  glint.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = glint
  ctx.fillRect(FROST_W - 66, 0, 66, 66)

  // Layer 2: Crisp Jagged Ice Cracks radiating from top & right edges
  for (let i = 0; i < 12; i++) {
    const t = i / 11
    const sx = FROST_W - 4 - t * 112
    const sy = 0
    const baseAngle = Math.PI - 0.14 - t * 0.28 + (rand() - 0.5) * 0.22
    const len = 36 + (1 - t) * 82 + rand() * 24
    drawJaggedFracture(ctx, rand, sx, sy, baseAngle, len, 0)
  }

  for (let i = 0; i < 10; i++) {
    const t = i / 9
    const sx = FROST_W
    const sy = 4 + t * 92
    const baseAngle = Math.PI * 0.5 + 0.14 + t * 0.30 + (rand() - 0.5) * 0.22
    const len = 34 + (1 - t) * 76 + rand() * 22
    drawJaggedFracture(ctx, rand, sx, sy, baseAngle, len, 0)
  }

  // Layer 3: Hoarfrost Crystal Dust dense near the corner
  for (let i = 0; i < 320; i++) {
    const d = Math.pow(rand(), 1.85) * 154
    const theta = Math.PI * 0.5 + rand() * (Math.PI * 0.5)
    const px = FROST_W + Math.cos(theta) * d
    const py = Math.sin(theta) * d
    if (px < 0 || py > FROST_H) continue
    const r = 0.55 + rand() * 0.85
    const fade = 1 - d / 160
    ctx.fillStyle =
      i % 2 === 0
        ? `rgba(255, 255, 255, ${(0.92 * fade).toFixed(3)})`
        : `rgba(52, 98, 146, ${(0.48 * fade).toFixed(3)})`
    ctx.beginPath()
    ctx.arc(px, py, r, 0, Math.PI * 2)
    ctx.fill()
  }

  return canvas
}

export function createFrostSprites(): HTMLCanvasElement[] {
  return [buildFrostCornerSprite(202601), buildFrostCornerSprite(202609)]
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

export function drawLedgeFrost(
  ctx: CanvasRenderingContext2D,
  ledge: FrostLedgeTarget,
  viewTop: number,
  viewportWidth: number,
  viewportHeight: number,
  sprites: HTMLCanvasElement[],
  globalFrost: number,
): void {
  const effectiveFrost = Math.min(1, Math.max(ledge.frost, globalFrost * 0.9 + ledge.frost * 0.35))
  if (effectiveFrost <= 0.02) return

  const sprite = sprites[ledge.frostVariant] ?? sprites[0]
  if (!sprite) return

  const rectLeft = ledge.left - 2
  const rectWidth = ledge.width + 4
  const viewBottom = viewTop + ledge.height
  const mobileScale = viewportWidth < 640 ? 0.68 : 1
  const drawW = FROST_W * mobileScale
  const drawH = FROST_H * mobileScale
  const revealR = (28 + 185 * (1 - Math.pow(1 - effectiveFrost, 1.8))) * mobileScale
  const alpha = Math.min(1, 0.25 + effectiveFrost * 0.75)

  ctx.save()
  traceRoundedRect(ctx, rectLeft, viewTop, rectWidth, ledge.height, ledge.radius)
  ctx.clip()
  ctx.globalAlpha = alpha

  if (viewTop >= 44 && viewTop <= viewportHeight + 16) {
    const cornerX = rectLeft + rectWidth
    const cornerY = viewTop
    ctx.save()
    ctx.beginPath()
    ctx.arc(cornerX, cornerY, revealR, 0, Math.PI * 2)
    ctx.clip()
    ctx.drawImage(sprite, cornerX - drawW, cornerY, drawW, drawH)
    ctx.restore()
  }

  if (ledge.height >= 88 && viewBottom >= 56 && viewBottom <= viewportHeight + 24) {
    const cornerX = rectLeft
    const cornerY = viewBottom
    ctx.save()
    ctx.beginPath()
    ctx.arc(cornerX, cornerY, revealR, 0, Math.PI * 2)
    ctx.clip()
    ctx.translate(cornerX, cornerY)
    ctx.rotate(Math.PI)
    ctx.drawImage(sprite, -drawW, 0, drawW, drawH)
    ctx.restore()
  }

  ctx.restore()
}
