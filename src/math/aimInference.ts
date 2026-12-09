import { getAimTarget } from './targets'
import { getProRoute } from './proRoutes'
import { simulateThrow } from './simulate'
import { estimatePointForSegment, confidenceForSampleCount, DEFAULT_PLAYER_MODEL } from './accuracy'
import type { Segment, ThrowModel } from '../shared/types/darts'
import type { HumanDartRecord } from '../shared/types/game'
import type { AimContext, BaselineSample, Confidence, MatchSample } from '../shared/types/profile'

/**
 * Aim inference: the player never says what they aimed at. We guess it from
 * the game situation (score left, darts left in the visit) and then weigh a
 * few plausible candidates by how well they explain the dart that landed.
 */

export interface AimCandidate {
  aimId: string
  prior: number
}

export interface AimGuess {
  context: AimContext
  aimId: string
  /** Posterior probability of the chosen aim among candidates (0..1). */
  confidence: number
  candidates: { aimId: string; posterior: number }[]
}

/** How much each situation counts toward learning. Finishes matter most. */
export const CONTEXT_WEIGHT: Record<AimContext, number> = {
  finish: 1,
  setup: 0.7,
  scoring: 0.4,
}

/** Minimum posterior before a guess is used for learning at all. */
export const MIN_GUESS_CONFIDENCE = 0.5

export function classifyContext(score: number, dartsLeft: number): AimContext {
  if (score > 170) return 'scoring'
  const full = getProRoute(score, 3)
  if (!full) return 'scoring'
  return full.length <= dartsLeft ? 'finish' : 'setup'
}

export function aimCandidates(score: number, dartsLeft: number): { context: AimContext; candidates: AimCandidate[] } {
  const context = classifyContext(score, dartsLeft)
  const raw: AimCandidate[] = []
  if (context === 'scoring') {
    raw.push({ aimId: 'T20', prior: 0.7 }, { aimId: 'T19', prior: 0.2 }, { aimId: 'T18', prior: 0.1 })
  } else {
    const primary = getProRoute(score, 3)![0]
    const primaryPrior = context === 'finish' ? 0.85 : 0.7
    raw.push({ aimId: primary, prior: primaryPrior })
    if (score > 60) {
      raw.push({ aimId: 'T20', prior: (1 - primaryPrior) * 0.65 }, { aimId: 'T19', prior: (1 - primaryPrior) * 0.35 })
    } else {
      // Low finishes: the main alternative is the matching double / bull directly.
      const direct = score === 50 ? 'IB' : score % 2 === 0 && score <= 40 ? `D${score / 2}` : 'S20'
      raw.push({ aimId: direct, prior: 1 - primaryPrior })
    }
  }
  // Merge duplicates.
  const merged = new Map<string, number>()
  for (const c of raw) merged.set(c.aimId, (merged.get(c.aimId) ?? 0) + c.prior)
  return { context, candidates: [...merged].map(([aimId, prior]) => ({ aimId, prior })) }
}

const likelihoodCache = new Map<string, Map<string, number>>()

/** P(landed segment | aim, model), estimated by simulation and cached per model. */
export function segmentLikelihood(aimId: string, landed: Segment, model: ThrowModel, samples = 1500): number {
  const key = `${aimId}|${model.sigmaMm.toFixed(1)}|${model.biasMm.x.toFixed(1)},${model.biasMm.y.toFixed(1)}`
  let table = likelihoodCache.get(key)
  if (!table) {
    if (likelihoodCache.size > 300) likelihoodCache.clear()
    table = new Map()
    const aim = getAimTarget(aimId)
    if (aim) {
      for (let i = 0; i < samples; i++) {
        const label = simulateThrow(aim.point, model).segment.label
        table.set(label, (table.get(label) ?? 0) + 1 / samples)
      }
    }
    likelihoodCache.set(key, table)
  }
  // Small floor so an unexpected result never zeroes everything out.
  return Math.max(table.get(landed.label) ?? 0, 0.002)
}

export function inferAim(score: number, dartsLeft: number, landed: Segment, model: ThrowModel): AimGuess {
  const { context, candidates } = aimCandidates(score, dartsLeft)
  const weighted = candidates.map((c) => ({ aimId: c.aimId, w: c.prior * segmentLikelihood(c.aimId, landed, model) }))
  const total = weighted.reduce((s, c) => s + c.w, 0) || 1
  const posts = weighted.map((c) => ({ aimId: c.aimId, posterior: c.w / total })).sort((a, b) => b.posterior - a.posterior)
  return { context, aimId: posts[0].aimId, confidence: posts[0].posterior, candidates: posts }
}

/** Turn a finished match's human darts into learning samples. Auto-misses (unthrown darts) are skipped. */
export function samplesFromDartLog(log: HumanDartRecord[], model: ThrowModel): MatchSample[] {
  const out: MatchSample[] = []
  for (const d of log) {
    if (d.isAutoMiss) continue
    const guess = inferAim(d.scoreBefore, d.dartsLeftInTurnBefore, d.segment, model)
    const aim = getAimTarget(guess.aimId)
    if (!aim) continue
    out.push({
      id: `${d.matchId}:${d.turnIndex}:${d.dartIndexInVisit}`,
      matchId: d.matchId,
      context: guess.context,
      scoreBefore: d.scoreBefore,
      dartsLeft: d.dartsLeftInTurnBefore,
      inferredAimId: guess.aimId,
      guessConfidence: guess.confidence,
      aimPointMm: { ...aim.point },
      actualSegment: d.segment,
      actualPointMm: estimatePointForSegment(d.segment, aim.point),
      hitIntended: d.segment.label === aim.id || (aim.id === 'IB' && d.segment.ring === 'inner-bull') || (aim.id === 'OB' && d.segment.ring === 'outer-bull'),
      timestamp: d.timestamp,
    })
  }
  return out
}

export function sampleWeight(s: MatchSample): number {
  if (s.guessConfidence < MIN_GUESS_CONFIDENCE) return 0
  return CONTEXT_WEIGHT[s.context] * s.guessConfidence
}

/** Weighted sigma/bias fit over baseline samples (weight 1) and match samples. */
export function fitCombinedModel(baseline: BaselineSample[], matches: MatchSample[]): ThrowModel & { sampleCount: number; confidence: Confidence } {
  let wSum = 0, sx = 0, sy = 0, sq = 0, count = 0
  const add = (dx: number, dy: number, w: number) => {
    if (w <= 0) return
    wSum += w; sx += w * dx; sy += w * dy; sq += w * (dx * dx + dy * dy); count += 1
  }
  for (const s of baseline) add(s.actualPointMm.x - s.suggestedPointMm.x, s.actualPointMm.y - s.suggestedPointMm.y, 1)
  for (const s of matches) add(s.actualPointMm.x - s.aimPointMm.x, s.actualPointMm.y - s.aimPointMm.y, sampleWeight(s))
  if (wSum <= 0) return { ...DEFAULT_PLAYER_MODEL, biasMm: { ...DEFAULT_PLAYER_MODEL.biasMm } }
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
  return {
    sigmaMm: clamp(Math.sqrt(sq / (2 * wSum)), 5, 90),
    biasMm: { x: clamp(sx / wSum, -60, 60), y: clamp(sy / wSum, -60, 60) },
    sampleCount: count,
    confidence: confidenceForSampleCount(count),
  }
}

export interface LearningStats {
  matchDarts: number
  finishDarts: number
  doubleAttempts: number
  doubleHits: number
  doublePct: number | null
  recent: MatchSample[]
}

export function learningStats(matches: MatchSample[]): LearningStats {
  const used = matches.filter((s) => sampleWeight(s) > 0)
  const doubles = used.filter((s) => s.context === 'finish' && (s.inferredAimId.startsWith('D') || s.inferredAimId === 'IB'))
  const hits = doubles.filter((s) => s.hitIntended).length
  return {
    matchDarts: used.length,
    finishDarts: used.filter((s) => s.context === 'finish').length,
    doubleAttempts: doubles.length,
    doubleHits: hits,
    doublePct: doubles.length > 0 ? (hits / doubles.length) * 100 : null,
    recent: matches.slice(-5).reverse(),
  }
}
