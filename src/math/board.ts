import type { PointMm, Ring, Segment } from '../shared/types/darts'

export const BOARD = {
  innerBullRadius: 6.35,
  outerBullRadius: 16,
  trebleInnerRadius: 99,
  trebleOuterRadius: 107,
  doubleInnerRadius: 162,
  doubleOuterRadius: 170,
  // common radii for labels / aim points
  singleInnerCenter: 57.5,
  singleOuterCenter: 134.5,
  trebleCenter: 103,
  doubleCenter: 166,
} as const

// Standard dartboard order, clockwise from top (20 at index 0).
export const SECTOR_ORDER: number[] = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]

export const SECTOR_ANGLE_DEG = 18
export const SECTOR_ANGLE_RAD = (Math.PI * 2) / 20

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function normalizeAnglePositive(rad: number): number {
  const tau = Math.PI * 2
  const m = rad % tau
  return m < 0 ? m + tau : m
}

/** Board mm: x right, y up, center (0,0). SVG: x right, y down. */
export function boardMmToSvg(point: PointMm): PointMm {
  return { x: point.x, y: -point.y }
}

export function svgToBoardMm(point: PointMm): PointMm {
  return { x: point.x, y: -point.y }
}

/**
 * Angle in radians where 0 is at top (positive Y axis) and increases clockwise.
 */
export function angleFromTopDeg(xMm: number, yMm: number): number {
  const angleRad = Math.atan2(xMm, yMm) // 0 at top, clockwise
  const deg = radToDeg(normalizeAnglePositive(angleRad))
  return deg
}

export function polarToBoardMm(radiusMm: number, angleFromTopDegrees: number): PointMm {
  const a = degToRad(angleFromTopDegrees)
  return {
    x: radiusMm * Math.sin(a),
    y: radiusMm * Math.cos(a),
  }
}

export function sectorIndexFromAngleDeg(angleDeg: number): number {
  const normalized = ((angleDeg % 360) + 360) % 360
  // Sector 0 (20) is centered at 0deg and spans [-9deg, 9deg)
  return Math.floor((normalized + SECTOR_ANGLE_DEG / 2) / SECTOR_ANGLE_DEG) % 20
}

export function bedFromPoint(xMm: number, yMm: number): number {
  return SECTOR_ORDER[sectorIndexFromAngleDeg(angleFromTopDeg(xMm, yMm))]
}

export function segmentLabel(bed: number, ring: Ring): string {
  switch (ring) {
    case 'inner-bull':
      return 'IB'
    case 'outer-bull':
      return 'OB'
    case 'triple':
      return `T${bed}`
    case 'double':
      return `D${bed}`
    case 'single-inner':
    case 'single-outer':
      return `S${bed}`
    case 'miss':
    default:
      return 'Miss'
  }
}

export function makeSegment(bed: number, ring: Ring): Segment {
  if (ring === 'miss') {
    return { bed: 0, ring, score: 0, isDouble: false, isBull: false, label: 'Miss' }
  }
  if (ring === 'inner-bull') {
    return { bed: 50, ring, score: 50, isDouble: true, isBull: true, label: 'IB' }
  }
  if (ring === 'outer-bull') {
    return { bed: 25, ring, score: 25, isDouble: false, isBull: true, label: 'OB' }
  }

  const multiplier = ring === 'triple' ? 3 : ring === 'double' ? 2 : 1
  return {
    bed,
    ring,
    score: bed * multiplier,
    isDouble: ring === 'double',
    isBull: false,
    label: segmentLabel(bed, ring),
  }
}

export function pointToSegment(xMm: number, yMm: number): Segment {
  const r = Math.hypot(xMm, yMm)

  if (r <= BOARD.innerBullRadius) return makeSegment(50, 'inner-bull')
  if (r <= BOARD.outerBullRadius) return makeSegment(25, 'outer-bull')
  if (r > BOARD.doubleOuterRadius) return makeSegment(0, 'miss')

  const bed = bedFromPoint(xMm, yMm)

  let ring: Ring
  if (r >= BOARD.doubleInnerRadius) {
    ring = 'double'
  } else if (r >= BOARD.trebleOuterRadius) {
    ring = 'single-outer'
  } else if (r >= BOARD.trebleInnerRadius) {
    ring = 'triple'
  } else {
    ring = 'single-inner'
  }

  return makeSegment(bed, ring)
}

export function formatMm(point: PointMm): string {
  return `${point.x.toFixed(1)}, ${point.y.toFixed(1)} mm`
}

export type Multiplier = 'single' | 'double' | 'triple'

/** Score-pad input (multiplier + bed, 25/50 for bulls, 0 for a miss) to a board segment. */
export function segmentFromInput(multiplier: Multiplier, bed: number): Segment {
  if (bed === 25) return makeSegment(25, 'outer-bull')
  if (bed === 50) return makeSegment(50, 'inner-bull')
  if (bed === 0) return makeSegment(0, 'miss')
  if (!Number.isInteger(bed) || bed < 1 || bed > 20) {
    throw new Error(`Invalid bed: ${bed}`)
  }
  if (multiplier === 'triple') return makeSegment(bed, 'triple')
  if (multiplier === 'double') return makeSegment(bed, 'double')
  return makeSegment(bed, 'single-outer')
}
