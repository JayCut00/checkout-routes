import type { AimKind, AimTarget } from '../shared/types/darts'
import { BOARD, SECTOR_ORDER, polarToBoardMm, sectorIndexFromAngleDeg } from './board'

function makeNumberTarget(kind: AimKind, bed: number): AimTarget {
  const sectorIndex = SECTOR_ORDER.indexOf(bed)
  if (sectorIndex < 0) {
    throw new Error(`Invalid bed ${bed}`)
  }
  const angle = sectorIndex * 18
  const radius =
    kind === 'double'
      ? BOARD.doubleCenter
      : kind === 'triple'
        ? BOARD.trebleCenter
        : BOARD.singleOuterCenter

  const prefix = kind === 'double' ? 'D' : kind === 'triple' ? 'T' : 'S'
  return {
    id: `${prefix}${bed}`,
    label: `${prefix}${bed}`,
    kind,
    bed,
    point: polarToBoardMm(radius, angle),
  }
}

export const AIM_TARGETS: AimTarget[] = [
  ...SECTOR_ORDER.map((bed) => makeNumberTarget('single', bed)),
  ...SECTOR_ORDER.map((bed) => makeNumberTarget('triple', bed)),
  ...SECTOR_ORDER.map((bed) => makeNumberTarget('double', bed)),
  { id: 'OB', label: 'Outer Bull', kind: 'outer-bull', bed: 25, point: { x: 0, y: 0 } },
  { id: 'IB', label: 'Bull', kind: 'bull', bed: 50, point: { x: 0, y: 0 } },
]

export function getAimTarget(id: string): AimTarget | undefined {
  return AIM_TARGETS.find((t) => t.id === id)
}

export function getAimTargetsByKind(kind: AimKind): AimTarget[] {
  return AIM_TARGETS.filter((t) => t.kind === kind)
}

// Keep angle helper exported for potential debug/UI uses.
export function targetAngleDegForBed(bed: number): number {
  const idx = SECTOR_ORDER.indexOf(bed)
  return sectorIndexFromAngleDeg(idx * 18) * 18
}
