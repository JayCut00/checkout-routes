import { getAimTarget } from '../math/targets'
import { getProRoute } from '../math/proRoutes'
import { simulateThrow } from '../math/simulate'
import type { Segment, ThrowModel } from '../shared/types/darts'
import type { CpuLevel, CpuLevelId } from '../shared/types/game'
import { getCpuLevel, isBustDart } from './game501'

export interface CpuTurnPlan {
  darts: Segment[]
}

function modelFor(level: CpuLevel): ThrowModel {
  return { sigmaMm: level.sigmaMm, biasMm: { x: 0, y: 0 } }
}

function chooseAimIdForScore(score: number, dartsLeftInTurn: number): string {
  if (score < 2) return 'S20'

  // Finishing: follow common pro route first dart when available.
  if (score <= 170) {
    const route = getProRoute(score, dartsLeftInTurn)
    if (route && route[0]) return route[0]
  }

  // Leave-setting / scoring heuristics (simple but believable).
  if (score > 60) {
    // Prefer T20; switch to T19 when it leaves a common/better finish sometimes.
    const rest = score - 60
    if (rest === 1 || rest === 0) return 'T19'
    return 'T20'
  }

  if (score === 50) return 'IB'
  if (score === 40) return 'D20'
  if (score === 32) return 'D16'
  // Odd <= 60: try to leave a good double by throwing an odd single.
  if (score % 2 === 1) {
    // Aim S19 to leave 40 when possible, else S1/S3 depending.
    if (score > 40) return 'S19'
    if (score === 39) return 'S7'
    if (score === 37) return 'S5'
    if (score === 35) return 'S3'
    if (score === 33) return 'S1'
    if (score === 31) return 'S15'
    if (score === 29) return 'S13'
    if (score === 27) return 'S11'
    if (score === 25) return 'S9'
    if (score === 23) return 'S7'
    if (score === 21) return 'S5'
    if (score === 19) return 'S3'
    if (score === 17) return 'S1'
    if (score === 15) return 'S7'
    if (score === 13) return 'S5'
    if (score === 11) return 'S3'
    if (score === 9) return 'S1'
    if (score === 7) return 'S3'
    if (score === 5) return 'S1'
    if (score === 3) return 'S1'
  }

  // Even <= 60: aim at matching double when convenient, else S20/Sx to set up.
  if (score <= 40 && score % 2 === 0) {
    const d = score / 2
    if (d >= 1 && d <= 20) return `D${d}`
  }
  if (score === 60) return 'S20' // leaves D20
  if (score === 58) return 'S18' // leaves D20
  if (score === 56) return 'S16'
  if (score === 54) return 'S14'
  if (score === 52) return 'S12'
  if (score === 48) return 'S8'
  if (score === 46) return 'S6'
  if (score === 44) return 'S4'
  if (score === 42) return 'S10'
  return 'S20'
}

function isScoreBetterForCheckout(before: number, after: number): boolean {
  if (after < 2 || after > 170) return false
  // Prefer leaving an even double-friendly score, or a known checkout.
  const beforeRoute = getProRoute(before, 3)
  const afterRoute = getProRoute(after, 3)
  if (afterRoute && !beforeRoute) return true
  if (afterRoute && beforeRoute) return afterRoute.length <= beforeRoute.length
  return false
}

export function chooseCpuAimId(score: number, dartsLeftInTurn: number): string {
  const base = chooseAimIdForScore(score, dartsLeftInTurn)
  // Safety: avoid aiming a triple that would obviously bust on common small scores.
  const target = getAimTarget(base)
  if (target && target.kind === 'triple' && score - target.bed * 3 < 2 && score - target.bed * 3 !== 0) {
    return 'S20'
  }
  return base
}

export function planCpuTurn(scoreStart: number, levelId: CpuLevelId): CpuTurnPlan {
  const level = getCpuLevel(levelId)
  const model = modelFor(level)
  let score = scoreStart
  const darts: Segment[] = []

  for (let dartsLeft = 3; dartsLeft >= 1; dartsLeft--) {
    const aimId = chooseCpuAimId(score, dartsLeft)
    const aim = getAimTarget(aimId) ?? getAimTarget('S20')!
    let result = simulateThrow(aim.point, model).segment

    // Light realism guard: if CPU accidentally busts while not on a checkout, retry once with safer single.
    if (isBustDart(score, result) && score > 60) {
      const saferAim = getAimTarget(aim.kind === 'triple' ? `S${aim.bed}` : 'S20') ?? getAimTarget('S20')!
      const retry = simulateThrow(saferAim.point, model).segment
      if (!isBustDart(score, retry)) result = retry
    }

    // Small nudge: on awkward misses, don't produce impossible checkout lines.
    if (result.score === 0 && score <= 40 && Math.random() < 0.2) {
      const saferAim = getAimTarget(score <= 40 && score % 2 === 0 ? `D${score / 2}` : 'S1') ?? getAimTarget('S1')!
      const retry = simulateThrow(saferAim.point, model).segment
      if (!isBustDart(score, retry)) result = retry
    }

    darts.push(result)

    if (score - result.score === 0 && result.isDouble) {
      break
    }
    if (isBustDart(score, result)) {
      break
    }

    score -= result.score

    // If we somehow ended on 1 (should be bust by rules), stop defensively.
    if (score === 1) break

    // Tiny strategic preference: if not on finish, avoid silly overcomplication (no-op hook for future).
    void isScoreBetterForCheckout
  }

  return { darts }
}

export function getCpuLevelOrDefault(id: string): CpuLevel {
  if (id === 'beginner' || id === 'pub' || id === 'experienced' || id === 'pro') return getCpuLevel(id)
  return getCpuLevel('pub')
}
