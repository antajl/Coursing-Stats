interface CachedFrostUrls {
  voronoi: string
  tl: string
  tr: string
  bl: string
  br: string
  edgeTop: string
  edgeBottom: string
  edgeLeft: string
  edgeRight: string
}

let cachedUrls: CachedFrostUrls | null = null
let lastAppliedAlphaKey = ''

function mulberry32(seed: number): () => number {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function drawIrregularTwig(
  ctx: CanvasRenderingContext2D,
  rand: () => number,
  startX: number,
  startY: number,
  angle: number,
  length: number,
  alpha: number,
  depth = 0,
): void {
  const segLen = depth === 0 ? 4.2 : 3.2
  const steps = Math.max(2, Math.floor(length / segLen))
  let x = startX
  let y = startY
  let curAngle = angle

  ctx.lineCap = 'round'
  for (let i = 0; i < steps; i++) {
    curAngle += (rand() - 0.5) * 0.34
    const step = segLen * (0.72 + rand() * 0.5)
    const nx = x + Math.cos(curAngle) * step
    const ny = y + Math.sin(curAngle) * step
    const fade = 1 - (i / steps) * 0.86

    ctx.strokeStyle = `rgba(136, 174, 212, ${(alpha * 0.42 * fade).toFixed(3)})`
    ctx.lineWidth = depth === 0 ? 1.05 : 0.72
    ctx.beginPath()
    ctx.moveTo(x + 0.4, y + 0.4)
    ctx.lineTo(nx + 0.4, ny + 0.4)
    ctx.stroke()

    ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.90 * fade).toFixed(3)})`
    ctx.lineWidth = depth === 0 ? 0.65 : 0.45
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(nx, ny)
    ctx.stroke()

    if (depth < 1 && i > 0 && i < steps - 1 && rand() < 0.42) {
      const sign = rand() < 0.5 ? -1 : 1
      const branchAngle = curAngle + sign * (0.45 + rand() * 0.55)
      drawIrregularTwig(ctx, rand, nx, ny, branchAngle, length * (0.35 + rand() * 0.25), alpha * 0.8, depth + 1)
    }

    x = nx
    y = ny
  }
}

function buildCornerFrostUrl(seed: number, alignRight: boolean, alignBottom: boolean): string {
  const w = 112
  const h = 76
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  const rand = mulberry32(seed)
  const ox = alignRight ? w : 0
  const oy = alignBottom ? h : 0
  const dirX = alignRight ? -1 : 1
  const dirY = alignBottom ? -1 : 1

  const g = ctx.createRadialGradient(ox, oy, 2, ox, oy, 82)
  g.addColorStop(0, 'rgba(182, 210, 238, 0.26)')
  g.addColorStop(0.55, 'rgba(208, 228, 248, 0.12)')
  g.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)

  for (let i = 0; i < 240; i++) {
    const d = Math.pow(rand(), 1.65) * 86
    const theta = rand() * Math.PI * 0.5
    const px = ox + dirX * Math.cos(theta) * d
    const py = oy + dirY * Math.sin(theta) * d
    if (px < 0 || px >= w || py < 0 || py >= h) continue
    const fade = 1 - d / 90
    ctx.fillStyle = i % 3 === 0
      ? `rgba(255, 255, 255, ${(0.72 * fade).toFixed(3)})`
      : `rgba(146, 182, 218, ${(0.34 * fade).toFixed(3)})`
    ctx.beginPath()
    ctx.arc(px, py, 0.4 + rand() * 0.75, 0, Math.PI * 2)
    ctx.fill()
  }

  for (let i = 0; i < 6; i++) {
    const sx = ox + dirX * (3 + rand() * 68)
    const baseAngle = Math.atan2(dirY * (0.45 + rand() * 0.75), dirX * (0.35 + rand() * 0.85))
    drawIrregularTwig(ctx, rand, sx, oy, baseAngle, 14 + rand() * 20, 0.72)
  }
  for (let i = 0; i < 4; i++) {
    const sy = oy + dirY * (4 + rand() * 44)
    const baseAngle = Math.atan2(dirY * (0.25 + rand() * 0.75), dirX * (0.55 + rand() * 0.7))
    drawIrregularTwig(ctx, rand, ox, sy, baseAngle, 12 + rand() * 18, 0.68)
  }

  return canvas.toDataURL('image/png')
}

function buildEdgeFrostUrl(seed: number, side: 'top' | 'bottom' | 'left' | 'right'): string {
  const isHorizontal = side === 'top' || side === 'bottom'
  const w = isHorizontal ? 340 : 28
  const h = isHorizontal ? 28 : 340
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  const rand = mulberry32(seed)
  const depthSpan = 28

  const rim = side === 'top'
    ? ctx.createLinearGradient(0, 0, 0, h)
    : side === 'bottom'
      ? ctx.createLinearGradient(0, h, 0, 0)
      : side === 'left'
        ? ctx.createLinearGradient(0, 0, w, 0)
        : ctx.createLinearGradient(w, 0, 0, 0)
  rim.addColorStop(0, 'rgba(184, 212, 238, 0.18)')
  rim.addColorStop(0.55, 'rgba(214, 232, 248, 0.06)')
  rim.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = rim
  ctx.fillRect(0, 0, w, h)

  for (let i = 0; i < 240; i++) {
    const along = rand() * 340
    const d = Math.pow(rand(), 2.1) * (depthSpan - 2)
    const fade = 1 - d / depthSpan
    const px = isHorizontal ? along : (side === 'left' ? d : w - d)
    const py = isHorizontal ? (side === 'top' ? d : h - d) : along
    ctx.fillStyle = i % 3 === 0
      ? `rgba(255, 255, 255, ${(0.65 * fade).toFixed(3)})`
      : `rgba(148, 184, 220, ${(0.28 * fade).toFixed(3)})`
    ctx.beginPath()
    ctx.arc(px, py, 0.35 + rand() * 0.6, 0, Math.PI * 2)
    ctx.fill()
  }

  for (let i = 0; i < 10; i++) {
    const along = (i + 0.15 + rand() * 0.7) * (340 / 10)
    const sx = isHorizontal ? along : (side === 'left' ? 0 : w)
    const sy = isHorizontal ? (side === 'top' ? 0 : h) : along
    const inwardBase = side === 'top'
      ? Math.PI * 0.5
      : side === 'bottom'
        ? -Math.PI * 0.5
        : side === 'left'
          ? 0
          : Math.PI
    const angle = inwardBase + (rand() - 0.5) * 0.9
    drawIrregularTwig(ctx, rand, sx, sy, angle, 9 + rand() * 14, 0.62)
  }

  return canvas.toDataURL('image/png')
}

function buildVoronoiFrostDataUrl(): string {
  const tile = 160
  const canvas = document.createElement('canvas')
  canvas.width = tile
  canvas.height = tile
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  const rand = mulberry32(202901)
  const points = Array.from({ length: 24 }, () => ({
    x: rand() * tile,
    y: rand() * tile,
    shade: rand(),
  }))

  const img = ctx.createImageData(tile, tile)
  const data = img.data
  const half = tile * 0.5

  for (let y = 0; y < tile; y++) {
    for (let x = 0; x < tile; x++) {
      let d1 = Infinity
      let d2 = Infinity
      let bestIdx = 0
      let dirScore = 0

      for (let i = 0; i < points.length; i++) {
        const p = points[i]
        let dx = x - p.x
        let dy = y - p.y
        if (dx > half) dx -= tile
        else if (dx < -half) dx += tile
        if (dy > half) dy -= tile
        else if (dy < -half) dy += tile

        const dist = Math.hypot(dx, dy)
        if (dist < d1) {
          d2 = d1
          d1 = dist
          bestIdx = i
          dirScore = dx + dy
        } else if (dist < d2) {
          d2 = dist
        }
      }

      const edgeDist = d2 - d1
      const idx = (y * tile + x) * 4

      if (edgeDist < 1.25) {
        if (dirScore < 0) {
          data[idx] = 255
          data[idx + 1] = 255
          data[idx + 2] = 255
          data[idx + 3] = Math.round((1 - edgeDist / 1.25) * 205)
        } else {
          data[idx] = 160
          data[idx + 1] = 192
          data[idx + 2] = 224
          data[idx + 3] = Math.round((1 - edgeDist / 1.25) * 78)
        }
      } else if (edgeDist < 2.8) {
        const ridge = 1 - (edgeDist - 1.25) / 1.55
        data[idx] = 255
        data[idx + 1] = 255
        data[idx + 2] = 255
        data[idx + 3] = Math.round(ridge * 85)
      } else {
        const shade = points[bestIdx].shade
        data[idx] = 216
        data[idx + 1] = 232
        data[idx + 2] = 248
        data[idx + 3] = Math.round(8 + shade * 24)
      }
    }
  }

  ctx.putImageData(img, 0, 0)
  return canvas.toDataURL('image/png')
}

export function installFrostCss(): void {
  if (!cachedUrls) {
    cachedUrls = {
      voronoi: buildVoronoiFrostDataUrl(),
      tl: buildCornerFrostUrl(30101, false, false),
      tr: buildCornerFrostUrl(30109, true, false),
      bl: buildCornerFrostUrl(30117, false, true),
      br: buildCornerFrostUrl(30129, true, true),
      edgeTop: buildEdgeFrostUrl(30143, 'top'),
      edgeBottom: buildEdgeFrostUrl(30157, 'bottom'),
      edgeLeft: buildEdgeFrostUrl(30169, 'left'),
      edgeRight: buildEdgeFrostUrl(30181, 'right'),
    }
  }
  const root = document.documentElement.style
  root.setProperty('--winter-frost-url', `url("${cachedUrls.voronoi}")`)
  root.setProperty('--winter-frost-tl', `url("${cachedUrls.tl}")`)
  root.setProperty('--winter-frost-tr', `url("${cachedUrls.tr}")`)
  root.setProperty('--winter-frost-bl', `url("${cachedUrls.bl}")`)
  root.setProperty('--winter-frost-br', `url("${cachedUrls.br}")`)
  root.setProperty('--winter-frost-edge-top', `url("${cachedUrls.edgeTop}")`)
  root.setProperty('--winter-frost-edge-bottom', `url("${cachedUrls.edgeBottom}")`)
  root.setProperty('--winter-frost-edge-left', `url("${cachedUrls.edgeLeft}")`)
  root.setProperty('--winter-frost-edge-right', `url("${cachedUrls.edgeRight}")`)
  syncFrostAlphaCss(1)
}

export function syncFrostAlphaCss(level: number): void {
  const clamped = Math.max(0, Math.min(1, level))
  const key = clamped.toFixed(2)
  if (key === lastAppliedAlphaKey) return
  lastAppliedAlphaKey = key
  document.documentElement.style.setProperty('--winter-frost-alpha', key)
}

export function clearFrostCss(): void {
  lastAppliedAlphaKey = ''
  const root = document.documentElement.style
  root.removeProperty('--winter-frost-url')
  root.removeProperty('--winter-frost-tl')
  root.removeProperty('--winter-frost-tr')
  root.removeProperty('--winter-frost-bl')
  root.removeProperty('--winter-frost-br')
  root.removeProperty('--winter-frost-edge-top')
  root.removeProperty('--winter-frost-edge-bottom')
  root.removeProperty('--winter-frost-edge-left')
  root.removeProperty('--winter-frost-edge-right')
  root.removeProperty('--winter-frost-alpha')
}
