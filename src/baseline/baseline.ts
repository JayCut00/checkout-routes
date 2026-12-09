/** Baseline flow: which target to suggest next, and recording a baseline throw. */
import { getAimTarget } from '../math/targets'
import { estimatePointForSegment } from '../math/accuracy'
import type { AimTarget, Segment } from '../shared/types/darts'
import type { BaselineSample } from '../shared/types/profile'

export const BASELINE_TARGET_COUNT = 18

// Mixed pool biased toward common scoring/checkout targets.
export const BASELINE_TARGET_POOL = [
  'T20', 'T19', 'T18', 'D20', 'D16', 'D10', 'S20', 'S19', 'S18', 'S5', 'S1', 'T17', 'D8', 'OB', 'IB', 'T16', 'D12', 'S7',
] as const

export function suggestNextBaselineTarget(samples: BaselineSample[], targetCount = BASELINE_TARGET_COUNT): AimTarget {
  const usedCount = samples.length
  // Use pool in shuffled cycles to avoid immediate repeats and keep variety.
  const cycle = Math.floor(usedCount / BASELINE_TARGET_POOL.length)
  const indexInCycle = usedCount % BASELINE_TARGET_POOL.length
  const pool = shuffleDeterministic([...BASELINE_TARGET_POOL], cycle + 1)

  // Avoid immediate repeat across cycle boundary.
  const lastId = samples[samples.length - 1]?.suggestedTargetId
  let candidateId: string = pool[indexInCycle] ?? BASELINE_TARGET_POOL[0]
  if (candidateId === lastId) {
    candidateId = pool[(indexInCycle + 1) % pool.length] ?? candidateId
  }

  // If we've somehow exhausted (targetCount > pool logic), fall back to random-ish from pool.
  if (usedCount >= targetCount) {
    candidateId = pickDifferent(BASELINE_TARGET_POOL, lastId)
  }

  const target = getAimTarget(candidateId) ?? getAimTarget('T20')
  if (!target) throw new Error('Default target T20 missing')
  return target
}

function shuffleDeterministic<T>(arr: T[], seed: number): T[] {
  // Simple deterministic LCG for stable "random" ordering per cycle.
  let s = (seed * 1664525 + 1013904223) >>> 0
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0
    const j = s % (i + 1)
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function pickDifferent(pool: readonly string[], lastId: string | undefined): string {
  const choices = pool.filter((id) => id !== lastId)
  const list = choices.length > 0 ? choices : [...pool]
  const idx = Math.floor(Math.random() * list.length)
  return list[idx] ?? pool[0]
}

export function createBaselineSample(target: AimTarget, actualSegment: Segment, now = new Date()): BaselineSample {
  return {
    id: makeId(),
    suggestedTargetId: target.id,
    suggestedLabel: target.label,
    suggestedPointMm: { ...target.point },
    actualSegment,
    actualPointMm: estimatePointForSegment(actualSegment, target.point),
    timestamp: now.toISOString(),
  }
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `s_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`
}
