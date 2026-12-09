import type { PointMm, Segment, ThrowModel } from './darts'

export type Confidence = 'low' | 'medium' | 'high'

export interface BaselineSample {
  id: string
  suggestedTargetId: string
  suggestedLabel: string
  suggestedPointMm: PointMm
  actualSegment: Segment
  actualPointMm: PointMm
  timestamp: string
}

export type AimContext = 'finish' | 'setup' | 'scoring'

/** One match dart compared against the app's inferred aim. */
export interface MatchSample {
  id: string
  matchId: string
  context: AimContext
  scoreBefore: number
  dartsLeft: number
  inferredAimId: string
  guessConfidence: number
  aimPointMm: PointMm
  actualSegment: Segment
  actualPointMm: PointMm
  hitIntended: boolean
  timestamp: string
}

export interface PlayerModel extends ThrowModel {
  sampleCount: number
  confidence: Confidence
  updatedAt: string
}

export interface ProfileV1 {
  version: 1
  baselineComplete: boolean
  baselineTargetCount: number
  activeBaselineTargetId: string | null
  model: PlayerModel
  baselineSamples: BaselineSample[]
  /** Learning samples from completed 501 matches (capped). */
  matchSamples: MatchSample[]
  /** Match ids already learned from (idempotency). */
  learnedMatchIds: string[]
  createdAt: string
  updatedAt: string
}

export interface AppSettingsV1 {
  version: 1
  hasSeenWelcome: boolean
  matchesPlayed: number
}
