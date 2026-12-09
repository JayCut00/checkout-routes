import { pointToSegment } from './board'
import type { PointMm, Segment, ThrowModel } from '../shared/types/darts'

export interface SimulatedThrow {
  point: PointMm
  segment: Segment
}

function randomNormal(): number {
  // Box-Muller transform
  let u1 = 0
  let u2 = 0
  while (u1 === 0) u1 = Math.random()
  while (u2 === 0) u2 = Math.random()
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
}

export function sampleThrowPoint(aim: PointMm, model: ThrowModel): PointMm {
  const sigma = Math.max(0.1, model.sigmaMm)
  return {
    x: aim.x + (model.biasMm?.x ?? 0) + randomNormal() * sigma,
    y: aim.y + (model.biasMm?.y ?? 0) + randomNormal() * sigma,
  }
}

export function simulateThrow(aim: PointMm, model: ThrowModel): SimulatedThrow {
  const point = sampleThrowPoint(aim, model)
  return { point, segment: pointToSegment(point.x, point.y) }
}

export function simulateThrows(aim: PointMm, model: ThrowModel, count: number): SimulatedThrow[] {
  const out: SimulatedThrow[] = []
  for (let i = 0; i < count; i++) out.push(simulateThrow(aim, model))
  return out
}
