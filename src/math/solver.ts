import { AIM_TARGETS, getAimTarget } from './targets'
import type { AimTarget } from '../shared/types/darts'
import type { HitTableSet } from './hitTables'

export interface RouteStep {
  dart: number
  aimId: string
  label: string
  finishProbBefore: number
}

export interface CheckoutRecommendation {
  score: number
  dartsLeft: number
  canFinish: boolean
  bestAimId: string | null
  bestAimLabel: string | null
  finishProb: number
  line: RouteStep[]
}

export interface SetupRecommendation {
  score: number
  dartsLeft: number
  aimId: string
  aimLabel: string
  expectedNextVisitFinishProb: number
  expectedLeaveScore: number
  suggestedLeaveLabel: string
}

type Memo = Map<string, CheckoutRecommendation>

function memoKey(score: number, dartsLeft: number): string {
  return `${score}|${dartsLeft}`
}

function isBust(scoreBefore: number, hitScore: number, isDouble: boolean): boolean {
  const remaining = scoreBefore - hitScore
  if (remaining < 0) return true
  if (remaining === 1) return true
  if (remaining === 0 && !isDouble) return true
  return false
}

function isCheckout(scoreBefore: number, hitScore: number, isDouble: boolean): boolean {
  return scoreBefore - hitScore === 0 && isDouble
}

function evaluateAim(score: number, dartsLeft: number, aim: AimTarget, tables: HitTableSet, memo: Memo): number {
  const table = tables.tables[aim.id]
  if (!table) return 0

  let prob = 0
  for (const outcome of table.outcomes) {
    const seg = outcome.segment
    const p = outcome.prob
    if (p <= 0) continue

    if (isCheckout(score, seg.score, seg.isDouble)) {
      prob += p
      continue
    }
    if (isBust(score, seg.score, seg.isDouble)) {
      continue
    }

    const remaining = score - seg.score
    if (dartsLeft <= 1) continue
    prob += p * solveCheckout(remaining, dartsLeft - 1, tables, memo).finishProb
  }
  return prob
}

export function solveCheckout(score: number, dartsLeft: number, tables: HitTableSet, memo: Memo = new Map()): CheckoutRecommendation {
  const key = memoKey(score, dartsLeft)
  const cached = memo.get(key)
  if (cached) return cached

  const impossible: CheckoutRecommendation = {
    score,
    dartsLeft,
    canFinish: false,
    bestAimId: null,
    bestAimLabel: null,
    finishProb: 0,
    line: [],
  }

  if (dartsLeft <= 0 || score < 2 || score > 170) {
    // >170 can't be finished in 3 darts; still store result for this state.
    memo.set(key, impossible)
    return impossible
  }

  // Store placeholder early to break accidental recursion cycles.
  memo.set(key, impossible)

  let bestAim: AimTarget | null = null
  let bestProb = 0

  for (const aim of AIM_TARGETS) {
    const p = evaluateAim(score, dartsLeft, aim, tables, memo)
    if (p > bestProb + 1e-9) {
      bestProb = p
      bestAim = aim
    }
  }

  const result: CheckoutRecommendation = {
    score,
    dartsLeft,
    canFinish: bestProb > 0.00001,
    bestAimId: bestAim?.id ?? null,
    bestAimLabel: bestAim?.label ?? null,
    finishProb: bestProb,
    line: [],
  }

  memo.set(key, result)

  // Nominal line: follow best aim, assume the intended hit for each recommended aim.
  if (result.canFinish && result.bestAimId) {
    result.line = buildNominalLine(score, dartsLeft, result.bestAimId, result.finishProb, tables, memo)
  }

  return result
}

function buildNominalLine(
  score: number,
  dartsLeft: number,
  firstAimId: string,
  firstAimFinishProb: number,
  tables: HitTableSet,
  memo: Memo,
): RouteStep[] {
  const line: RouteStep[] = []
  let currentScore = score
  let remainingDarts = dartsLeft
  let aimId: string | null = firstAimId
  let finishProbBefore = firstAimFinishProb

  while (remainingDarts > 0 && currentScore >= 2 && aimId) {
    const aim = getAimTarget(aimId)
    if (!aim) break

    line.push({
      dart: line.length + 1,
      aimId,
      label: aim.label,
      finishProbBefore,
    })

    const intended = intendedSegmentScore(aimId)
    if (!intended) break

    if (isCheckout(currentScore, intended.score, intended.isDouble)) {
      break
    }
    if (isBust(currentScore, intended.score, intended.isDouble)) {
      break
    }

    currentScore -= intended.score
    remainingDarts -= 1
    if (remainingDarts <= 0 || currentScore < 2) break

    const next = solveCheckout(currentScore, remainingDarts, tables, memo)
    if (!next.canFinish || !next.bestAimId) break
    aimId = next.bestAimId
    finishProbBefore = next.finishProb

    if (line.length >= 3) break
  }

  return line
}

function intendedSegmentScore(aimId: string): { score: number; isDouble: boolean } | null {
  if (aimId === 'IB') return { score: 50, isDouble: true }
  if (aimId === 'OB') return { score: 25, isDouble: false }
  const m = aimId.match(/^([STD])(\d{1,2})$/)
  if (!m) return null
  const kind = m[1]
  const bed = Number(m[2])
  if (!Number.isFinite(bed) || bed < 1 || bed > 20) return null
  if (kind === 'T') return { score: bed * 3, isDouble: false }
  if (kind === 'D') return { score: bed * 2, isDouble: true }
  return { score: bed, isDouble: false }
}

export function recommendSetup(score: number, dartsLeft: number, tables: HitTableSet, checkoutMemo: Memo = new Map()): SetupRecommendation | null {
  // For setup, evaluate each aim by expected next-visit checkout probability Q(leave) where Q(s)=P(s,3).
  // If bust during this visit, leave becomes the original score (visit resets).
  let best: SetupRecommendation | null = null

  for (const aim of AIM_TARGETS) {
    const table = tables.tables[aim.id]
    if (!table) continue

    let expected = 0
    let expectedLeave = 0

    for (const outcome of table.outcomes) {
      const seg = outcome.segment
      const p = outcome.prob
      let leave = score
      if (isBust(score, seg.score, seg.isDouble)) {
        leave = score
      } else {
        const remaining = score - seg.score
        // If they accidentally checkout from a "setup" state, treat as perfect.
        if (remaining === 0 && seg.isDouble) {
          expected += p * 1
          expectedLeave += p * 0
          continue
        }
        leave = remaining
      }

      const nextVisitProb = leave >= 2 && leave <= 170
        ? solveCheckout(leave, 3, tables, checkoutMemo).finishProb
        : 0
      expected += p * nextVisitProb
      expectedLeave += p * leave
    }

    if (!best || expected > best.expectedNextVisitFinishProb + 1e-9) {
      best = {
        score,
        dartsLeft,
        aimId: aim.id,
        aimLabel: aim.label,
        expectedNextVisitFinishProb: expected,
        expectedLeaveScore: Math.round(expectedLeave),
        suggestedLeaveLabel: String(Math.round(expectedLeave)),
      }
    }
  }

  return best
}

export function recommendForScore(score: number, dartsLeft: number, tables: HitTableSet): { checkout: CheckoutRecommendation; setup: SetupRecommendation | null } {
  const memo: Memo = new Map()
  const checkout = solveCheckout(score, dartsLeft, tables, memo)
  const setup = checkout.canFinish ? null : recommendSetup(score, dartsLeft, tables, memo)
  return { checkout, setup }
}
