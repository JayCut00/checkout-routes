import { AIM_TARGETS } from './targets'
import { simulateThrow } from './simulate'
import type { AimTarget, Segment, ThrowModel } from '../shared/types/darts'

export interface HitOutcome {
  key: string
  segment: Segment
  count: number
  prob: number
}

export interface HitTable {
  aimId: string
  samples: number
  sigmaMm: number
  outcomes: HitOutcome[]
  byKey: Record<string, HitOutcome>
}

export interface HitTableSet {
  key: string
  sigmaMm: number
  samples: number
  tables: Record<string, HitTable>
}

export function modelKey(model: ThrowModel, samples: number): string {
  const bx = (model.biasMm?.x ?? 0).toFixed(2)
  const by = (model.biasMm?.y ?? 0).toFixed(2)
  return `s=${model.sigmaMm.toFixed(2)}|b=${bx},${by}|n=${samples}`
}

export function buildHitTable(target: AimTarget, model: ThrowModel, samples: number): HitTable {
  const byKey: Record<string, HitOutcome> = {}

  for (let i = 0; i < samples; i++) {
    const { segment } = simulateThrow(target.point, model)
    const key = segment.label
    const existing = byKey[key]
    if (existing) {
      existing.count += 1
    } else {
      byKey[key] = { key, segment, count: 1, prob: 0 }
    }
  }

  const outcomes = Object.values(byKey)
    .map((o) => ({ ...o, prob: o.count / samples }))
    .sort((a, b) => b.prob - a.prob || b.segment.score - a.segment.score)

  const normalizedByKey: Record<string, HitOutcome> = {}
  for (const o of outcomes) normalizedByKey[o.key] = o

  return {
    aimId: target.id,
    samples,
    sigmaMm: model.sigmaMm,
    outcomes,
    byKey: normalizedByKey,
  }
}

export function buildHitTables(model: ThrowModel, samples = 2000): HitTableSet {
  const tables: Record<string, HitTable> = {}
  for (const target of AIM_TARGETS) {
    tables[target.id] = buildHitTable(target, model, samples)
  }
  return {
    key: modelKey(model, samples),
    sigmaMm: model.sigmaMm,
    samples,
    tables,
  }
}
