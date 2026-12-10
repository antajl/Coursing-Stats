import { syncFrostAlphaCss } from './snowFrost'
import {
  addSnowAtLedge,
  clearSnowFrostMarks,
  clearSnowLedges,
  pruneDisconnectedLedges,
  scanSnowLedges,
  syncSnowLedgesLayout,
  type LedgeStateCache,
  type SnowLedge,
} from './snowLedges'

export {
  clearSnowFrostMarks,
  clearSnowLedges,
  pruneDisconnectedLedges,
  scanSnowLedges,
  syncSnowLedgesLayout,
  type LedgeStateCache,
  type SnowLedge,
}

export interface Flake {
  x: number
  y: number
  vy: number
  vx: number
  phase: number
  freq: number
  amp: number
  angle: number
  spin: number
  spriteIdx: 0 | 1 | 2
  opacity: number
}

export interface LandingPuff {
  x: number
  ledge: SnowLedge
  life: number
  maxLife: number
  radius: number
}

export interface SnowSimulation {
  width: number
  height: number
  flakes: Flake[]
  ledges: SnowLedge[]
  puffs: LandingPuff[]
  sprites: HTMLCanvasElement[]
  idleSec: number
  frostLevel: number
  elapsedSec: number
  lastDriftSyncSec: number
}

const SPRITE_ARMS = [2.6, 3.6, 4.6] as const
const SPRITE_SCALE = 2

function drawCrystal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  arm: number,
  withBranches: boolean,
  lineWidth: number,
  strokeStyle: string,
): void {
  ctx.strokeStyle = strokeStyle
  ctx.lineWidth = lineWidth
  ctx.lineCap = 'round'
  ctx.beginPath()
  for (let k = 0; k < 6; k++) {
    const theta = (k * Math.PI) / 3
    const cos = Math.cos(theta)
    const sin = Math.sin(theta)
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx + cos * arm, cy + sin * arm)

    if (withBranches) {
      const bx = cx + cos * arm * 0.58
      const by = cy + sin * arm * 0.58
      const branchLen = arm * 0.34
      const a1 = theta + 0.72
      const a2 = theta - 0.72
      ctx.moveTo(bx, by)
      ctx.lineTo(bx + Math.cos(a1) * branchLen, by + Math.sin(a1) * branchLen)
      ctx.moveTo(bx, by)
      ctx.lineTo(bx + Math.cos(a2) * branchLen, by + Math.sin(a2) * branchLen)
    }
  }
  ctx.stroke()
}

export function createFlakeSprites(): HTMLCanvasElement[] {
  return SPRITE_ARMS.map((arm, idx) => {
    const logicalSize = Math.ceil((arm + 2) * 2)
    const canvas = document.createElement('canvas')
    canvas.width = logicalSize * SPRITE_SCALE
    canvas.height = logicalSize * SPRITE_SCALE
    const ctx = canvas.getContext('2d')
    if (!ctx) return canvas

    ctx.scale(SPRITE_SCALE, SPRITE_SCALE)
    const cx = logicalSize * 0.5
    const withBranches = idx > 0

    // Soft icy outline + crisp snow-white crystal core
    drawCrystal(ctx, cx, cx, arm, withBranches, 1.5, 'rgba(96, 134, 176, 0.90)')
    drawCrystal(ctx, cx, cx, arm, withBranches, 0.9, 'rgba(255, 255, 255, 1)')
    return canvas
  })
}

export function createFlakes(count: number, width: number, height: number): Flake[] {
  const flakes: Flake[] = []
  for (let i = 0; i < count; i++) {
    const spriteIdx = (i % 3) as 0 | 1 | 2
    const depthScale = spriteIdx === 0 ? 0.78 : spriteIdx === 1 ? 1 : 1.2
    flakes.push({
      x: Math.random() * width,
      y: Math.random() * height,
      vy: (20 + Math.random() * 18) * depthScale,
      vx: -3 + Math.random() * 6,
      phase: Math.random() * Math.PI * 2,
      freq: 0.65 + Math.random() * 0.8,
      amp: 5 + Math.random() * 9,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 1.1,
      spriteIdx,
      opacity: spriteIdx === 0 ? 0.86 : spriteIdx === 1 ? 0.94 : 1,
    })
  }
  return flakes
}

export function stepAndRenderSnow(
  ctx: CanvasRenderingContext2D,
  sim: SnowSimulation,
  dtSec: number,
  ledgeLayer: HTMLElement | null,
  dpr: number,
): void {
  const { width, height, flakes, ledges, puffs, sprites } = sim
  ctx.clearRect(0, 0, width, height)

  syncSnowLedgesLayout(ledges, ledgeLayer, dpr)

  sim.idleSec += dtSec
  sim.elapsedSec += dtSec
  const isIdleFreezing = sim.idleSec >= 1.5
  if (isIdleFreezing) {
    sim.frostLevel = Math.min(1, sim.frostLevel + dtSec / 7)
  } else {
    sim.frostLevel = Math.max(0, sim.frostLevel - dtSec * 0.22)
  }
  syncFrostAlphaCss(sim.frostLevel)

  const shouldSyncDrift = sim.elapsedSec - sim.lastDriftSyncSec >= 0.4
  if (shouldSyncDrift) {
    sim.lastDriftSyncSec = sim.elapsedSec
  }

  const visibleLedges: Array<{ ledge: SnowLedge; viewTop: number }> = []

  for (const ledge of ledges) {
    if (!ledge.el.isConnected) continue
    if (!isIdleFreezing && ledge.frost > 0) {
      ledge.frost = Math.max(0, ledge.frost - dtSec * 0.22)
    }
    if (shouldSyncDrift && ledge.el instanceof HTMLElement) {
      const wave = 0.5 + 0.5 * Math.sin(sim.elapsedSec * ledge.frostSpeed + ledge.frostPhase)
      const cardAlpha = (0.58 + 0.42 * wave).toFixed(2)
      ledge.el.style.setProperty('--frost-card-alpha', cardAlpha)
    }
    if (ledge.lastClipPath === 'inset(0 100% 0 0)') continue
    const viewTop = ledge.viewTop
    if (viewTop >= 44 && viewTop <= height + 8) {
      visibleLedges.push({ ledge, viewTop })
    }
  }

  for (const flake of flakes) {
    const prevY = flake.y
    flake.phase += flake.freq * dtSec
    flake.angle += flake.spin * dtSec
    flake.x += (flake.vx + Math.sin(flake.phase) * flake.amp) * dtSec
    flake.y += flake.vy * dtSec

    if (flake.x < -12) flake.x = width + 10
    else if (flake.x > width + 12) flake.x = -10

    let landed = false
    for (const item of visibleLedges) {
      const { ledge, viewTop } = item
      if (
        prevY <= viewTop + 2 &&
        flake.y >= viewTop - 2 &&
        flake.y <= viewTop + 6 &&
        flake.x >= ledge.left &&
        flake.x <= ledge.left + ledge.width
      ) {
        addSnowAtLedge(ledge, flake.x)
        puffs.push({
          x: flake.x,
          ledge,
          life: 0,
          maxLife: 0.3,
          radius: 1.6 + flake.spriteIdx * 0.4,
        })
        landed = true
        break
      }
    }

    if (landed || flake.y > height + 12) {
      flake.x = Math.random() * width
      flake.y = -8 - Math.random() * 24
    }

    const sprite = sprites[flake.spriteIdx]
    if (sprite) {
      const drawSize = sprite.width / SPRITE_SCALE
      ctx.save()
      ctx.globalAlpha = flake.opacity
      ctx.translate(flake.x, flake.y)
      ctx.rotate(flake.angle)
      ctx.drawImage(sprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize)
      ctx.restore()
    }
  }

  for (let i = puffs.length - 1; i >= 0; i--) {
    const puff = puffs[i]
    puff.life += dtSec
    if (puff.life >= puff.maxLife || !puff.ledge.el.isConnected) {
      puffs.splice(i, 1)
      continue
    }
    const progress = puff.life / puff.maxLife
    ctx.globalAlpha = (1 - progress) * 0.32
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(puff.x, puff.ledge.viewTop - 1, puff.radius * (0.7 + progress * 0.8), 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.globalAlpha = 1
}
