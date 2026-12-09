import { AIM_TARGETS, getAimTarget } from './targets'
import { getProRoute } from './proRoutes'
import { solveCheckout } from './solver'
import { closeMargin, proRouteFinishProb, tablesForModel } from './recommend'
import type { HitTableSet } from './hitTables'
import type { ThrowModel } from '../shared/types/darts'

/**
 * Powerscoring / set-up advice.
 *
 * Instead of only asking "can I finish this visit?", each aim is scored by the
 * chance of finishing within TWO visits (this one and the next), where the next
 * visit only counts if the opponent hasn't won in between:
 *
 *   value = P(finish now) + P(not now) * (1 - threat) * P(finish next visit)
 *
 * threat = opponent's chance to finish on their next visit. When the opponent
 * sits on an unfinishable number, threat = 0 and setting up is free.
 *
 * Approximation: after a bust, the next visit is evaluated from the current
 * score rather than the visit-start score.
 */

export type PowerMode = 'finish' | 'setup' | 'score'

export interface PowerAdvice {
  score: number
  dartsLeft: number
  threat: number
  mode: PowerMode
  aimId: string
  aimLabel: string
  /** Score left if the aimed bed is hit (null if that would finish/bust). */
  intendedLeave: number | null
  /** Chance to finish within this + next visit with the recommended aim. */
  twoVisitProb: number
  /** Same measure if the player goes straight for the finish (null if not finishable now). */
  goForItProb: number | null
  goForItLabel: string | null
  explanation: string
}

const HORIZON = 2

function isBust(before: number, score: number, isDouble: boolean): boolean {
  const r = before - score
  return r < 0 || r === 1 || (r === 0 && !isDouble)
}

function intended(aimId: string): { score: number; isDouble: boolean } | null {
  const t = getAimTarget(aimId)
  if (!t) return null
  if (t.kind === 'bull') return { score: 50, isDouble: true }
  if (t.kind === 'outer-bull') return { score: 25, isDouble: false }
  const mult = t.kind === 'triple' ? 3 : t.kind === 'double' ? 2 : 1
  return { score: t.bed * mult, isDouble: t.kind === 'double' }
}

class Planner {
  private memo = new Map<string, number>()
  private tables: HitTableSet
  private threat: number
  constructor(tables: HitTableSet, threat: number) {
    this.tables = tables
    this.threat = threat
  }

  /** Best value with h visits remaining (including the current one), d darts in hand. */
  value(h: number, s: number, d: number): number {
    if (h <= 0 || s < 2) return 0
    if (d <= 0) return (1 - this.threat) * this.value(h - 1, s, 3)
    // Out of reach within the horizon: nothing to gain.
    if (s > 60 * d + 180 * (h - 1)) return 0
    const key = `${h}|${s}|${d}`
    const hit = this.memo.get(key)
    if (hit !== undefined) return hit
    let best = 0
    for (const aim of AIM_TARGETS) {
      const v = this.aimValue(h, s, d, aim.id)
      if (v > best) best = v
    }
    this.memo.set(key, best)
    return best
  }

  aimValue(h: number, s: number, d: number, aimId: string): number {
    const table = this.tables.tables[aimId]
    if (!table) return 0
    let v = 0
    for (const o of table.outcomes) {
      const seg = o.segment
      if (s - seg.score === 0 && seg.isDouble) { v += o.prob; continue }
      if (isBust(s, seg.score, seg.isDouble)) { v += o.prob * (1 - this.threat) * this.value(h - 1, s, 3); continue }
      v += o.prob * this.value(h, s - seg.score, d - 1)
    }
    return v
  }
}

function expectedPoints(tables: HitTableSet, aimId: string): number {
  const t = tables.tables[aimId]
  return t ? t.outcomes.reduce((sum, o) => sum + o.prob * o.segment.score, 0) : 0
}

/** Opponent's chance to finish on their next visit (0 when on an unfinishable number). */
export function opponentThreat(opponentScore: number, opponentModel: ThrowModel): number {
  if (!getProRoute(opponentScore, 3)) return 0 // >170 or bogey number
  return proRouteFinishProb(opponentScore, 3, tablesForModel(opponentModel))
}

/** Threat used when the opponent's level is unknown but they are on a finish. */
export const DEFAULT_THREAT = 0.35

export function powerAdvice(score: number, dartsLeft: number, model: ThrowModel, threat: number): PowerAdvice {
  const tables = tablesForModel(model)
  const t = Math.min(1, Math.max(0, threat))
  const planner = new Planner(tables, t)

  const values = AIM_TARGETS.map((a) => ({ aimId: a.id, v: planner.aimValue(HORIZON, score, dartsLeft, a.id) }))
  const bestV = Math.max(...values.map((x) => x.v))

  // Far from home (not on a finish and <1% to finish within two visits): just score as heavily as possible.
  if (bestV < 0.001 || (score > 170 && bestV < 0.01)) {
    const top = AIM_TARGETS.map((a) => ({ aimId: a.id, pts: expectedPoints(tables, a.id) })).sort((a, b) => b.pts - a.pts)[0]
    return build(score, dartsLeft, t, 'score', top.aimId, bestV, null, null)
  }

  const margin = closeMargin(bestV)
  const close = values.filter((x) => x.v >= bestV - margin)

  // "Go for it" = the aim that maximises finishing THIS visit (only when on a finish with these darts).
  const proLen = getProRoute(score, 3)?.length ?? null
  const finishNow = proLen !== null && proLen <= dartsLeft ? solveCheckout(score, dartsLeft, tables) : null
  const goForIt = finishNow?.canFinish && finishNow.bestAimId
    ? { id: finishNow.bestAimId, v: planner.aimValue(HORIZON, score, dartsLeft, finishNow.bestAimId) }
    : null

  // Going for the finish is as good as setting up: play the finish (the checkout route handles the aims).
  if (goForIt && goForIt.v >= bestV - margin) {
    return build(score, dartsLeft, t, 'finish', goForIt.id, goForIt.v, goForIt.id, goForIt.v)
  }

  // Set up: prefer a single bed when it is close to the best (user decision), then the pro dart.
  const singles = close.filter((x) => getAimTarget(x.aimId)?.kind === 'single')
  const proFirst = getProRoute(score, dartsLeft)?.[0]
  const pool = singles.length > 0 ? singles : close
  const pick = pool.find((x) => x.aimId === proFirst) ?? [...pool].sort((a, b) => b.v - a.v)[0]

  // If the chosen dart still leads to a finish this visit (e.g. 41: S9 then D16), it is a finish line.
  const hit = intended(pick.aimId)
  const leave = hit && !isBust(score, hit.score, hit.isDouble) ? score - hit.score : null
  const continuesFinish = leave === 0 || (leave !== null && dartsLeft > 1 && (getProRoute(leave, 3)?.length ?? 9) <= dartsLeft - 1)
  const mode: PowerMode = goForIt && continuesFinish ? 'finish' : 'setup'

  return build(score, dartsLeft, t, mode, pick.aimId, pick.v, goForIt?.id ?? null, goForIt?.v ?? null)
}

function pct(p: number): string {
  if (p > 0 && p < 0.001) return '<0.1%'
  return `${(p * 100).toFixed(p < 0.1 ? 1 : 0)}%`
}

function build(score: number, dartsLeft: number, threat: number, mode: PowerMode, aimId: string, v: number, goId: string | null, goV: number | null): PowerAdvice {
  const label = getAimTarget(aimId)?.label ?? aimId
  const hit = intended(aimId)
  const leave = hit && !isBust(score, hit.score, hit.isDouble) && score - hit.score > 0 ? score - hit.score : null
  const goLabel = goId ? getAimTarget(goId)?.label ?? goId : null

  let explanation: string
  const safe = threat === 0
  if (mode === 'score') {
    explanation = `Too far to finish in two visits: score as heavily as you can (${label} scores best for you).`
  } else if (mode === 'setup') {
    const why = safe ? 'Opponent can\'t finish next turn, so set up instead of gambling.' : 'Setting up beats a low-percentage finish attempt.'
    const leaveTxt = leave !== null ? ` to leave ${leave}` : ''
    const vs = goV !== null && goLabel ? ` (${pct(v)} over two visits vs ${pct(goV)} going for it)` : ` (${pct(v)} to finish within two visits)`
    explanation = `${why} Aim ${label}${leaveTxt}${vs}.`
  } else {
    explanation = safe
      ? `Go for it: even with time to set up, this is your best line (${pct(v)} within two visits).`
      : `Go for the finish now (${pct(v)} within two visits).`
  }

  return {
    score, dartsLeft, threat, mode, aimId, aimLabel: label,
    intendedLeave: leave, twoVisitProb: v,
    goForItProb: goV, goForItLabel: goLabel,
    explanation,
  }
}
