/** Accuracy model: where a dart landed in mm, and fitting spread/bias from throws. */
import { BOARD, polarToBoardMm } from './board'
import { getAimTarget } from './targets'
import type { PointMm, Segment, ThrowModel } from '../shared/types/darts'
import type { BaselineSample, Confidence } from '../shared/types/profile'

export const DEFAULT_PLAYER_MODEL = {
  sigmaMm: 28,
  biasMm: { x: 0, y: 0 },
  sampleCount: 0,
  confidence: 'low' as Confidence,
  updatedAt: new Date(0).toISOString(),
}

export function estimatePointForSegment(segment: Segment, aimPoint: PointMm): PointMm {
  if (segment.ring === 'inner-bull' || segment.ring === 'outer-bull') {
    return { x: 0, y: 0 }
  }

  const angle = angleDegFromAimOrBed(segment, aimPoint)
  if (segment.ring === 'miss') {
    // Misses count as far misses on the intended ray.
    return polarToBoardMm(190, angle)
  }

  const radius = radiusForRing(segment.ring)
  return polarToBoardMm(radius, angle)
}

function radiusForRing(ring: Segment['ring']): number {
  switch (ring) {
    case 'double':
      return BOARD.doubleCenter
    case 'triple':
      return BOARD.trebleCenter
    case 'single-inner':
      return BOARD.singleInnerCenter
    case 'single-outer':
      return BOARD.singleOuterCenter
    case 'outer-bull':
    case 'inner-bull':
    case 'miss':
    default:
      return 0
  }
}

function angleDegFromAimOrBed(segment: Segment, aimPoint: PointMm): number {
  // For misses, use aim direction. For hits, use the hit bed center.
  const bed = segment.ring === 'miss' ? null : segment.bed
  if (bed && bed >= 1 && bed <= 20) {
    const target = getAimTarget(`S${bed}`) ?? getAimTarget(`T${bed}`) ?? getAimTarget(`D${bed}`)
    if (target) return angleDegFromPoint(target.point)
  }
  // fallback to aim direction
  if (aimPoint.x !== 0 || aimPoint.y !== 0) return angleDegFromPoint(aimPoint)
  return 0
}

function angleDegFromPoint(point: PointMm): number {
  // board coords: x right, y up, 0deg at top.
  const rad = Math.atan2(point.x, point.y)
  const deg = (rad * 180) / Math.PI
  return (deg + 360) % 360
}

export function fitThrowModelFromBaseline(samples: BaselineSample[]): ThrowModel & { sampleCount: number; confidence: Confidence } {
  if (samples.length === 0) {
    return { ...DEFAULT_PLAYER_MODEL, biasMm: { ...DEFAULT_PLAYER_MODEL.biasMm } }
  }

  let sumDx = 0
  let sumDy = 0
  let sumSq = 0

  for (const s of samples) {
    const dx = s.actualPointMm.x - s.suggestedPointMm.x
    const dy = s.actualPointMm.y - s.suggestedPointMm.y
    sumDx += dx
    sumDy += dy
    sumSq += dx * dx + dy * dy
  }

  const n = samples.length
  const biasMm = { x: clamp(sumDx / n, -60, 60), y: clamp(sumDy / n, -60, 60) }
  const sigmaMm = clamp(Math.sqrt(sumSq / (2 * n)), 5, 90)

  return {
    sigmaMm,
    biasMm,
    sampleCount: n,
    confidence: confidenceForSampleCount(n),
  }
}

export function confidenceForSampleCount(n: number): Confidence {
  if (n >= 30) return 'high'
  if (n >= 12) return 'medium'
  return 'low'
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
