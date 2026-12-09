export type Ring =
  | 'miss'
  | 'single-inner'
  | 'single-outer'
  | 'triple'
  | 'double'
  | 'outer-bull'
  | 'inner-bull'

export interface PointMm {
  x: number
  y: number
}

export interface Segment {
  bed: number // 1-20 for number beds, 25 outer bull, 50 inner bull, 0 miss
  ring: Ring
  score: number
  isDouble: boolean
  isBull: boolean
  label: string
}

export type AimKind = 'single' | 'triple' | 'double' | 'outer-bull' | 'bull'

export interface AimTarget {
  id: string
  label: string
  kind: AimKind
  bed: number
  point: PointMm
}

export interface ThrowModel {
  sigmaMm: number
  biasMm: PointMm
  sigmaByKind?: Partial<Record<AimKind, number>>
}
