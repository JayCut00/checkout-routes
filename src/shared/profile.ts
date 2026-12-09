import { DEFAULT_PLAYER_MODEL } from '../math/accuracy'
import { BASELINE_TARGET_COUNT } from '../baseline/baseline'
import type { ProfileV1 } from './types/profile'

export function createDefaultProfile(now = new Date()): ProfileV1 {
  const iso = now.toISOString()
  return {
    version: 1,
    baselineComplete: false,
    baselineTargetCount: BASELINE_TARGET_COUNT,
    activeBaselineTargetId: null,
    model: { ...DEFAULT_PLAYER_MODEL, biasMm: { x: 0, y: 0 }, updatedAt: iso },
    baselineSamples: [],
    matchSamples: [],
    learnedMatchIds: [],
    createdAt: iso,
    updatedAt: iso,
  }
}
