import { buildHitTables, modelKey } from './hitTables'
import { getProRoute } from './proRoutes'
import { getAimTarget } from './targets'
import { solveCheckout, type CheckoutRecommendation } from './solver'
import type { HitTableSet } from './hitTables'
import type { ThrowModel } from '../shared/types/darts'

/**
 * Personalized vs pro checkout comparison, both evaluated with the SAME player
 * model (the learned sigma/bias), so the percentages are directly comparable.
 */

export const TABLE_SAMPLES = 4000
/** Differences smaller than this (in probability) are treated as simulation noise. */
export const SAME_ROUTE_MARGIN = 0.01

/** "Close enough" tolerance: 1 point, but at most 10% of the best value (matters for low-% finishes). */
export function closeMargin(best: number): number {
  return Math.min(SAME_ROUTE_MARGIN, 0.1 * best)
}

// Small cache: the player's model plus the CPU level model(s) used for threat estimates.
const tableCache = new Map<string, HitTableSet>()

export function tablesForModel(model: ThrowModel): HitTableSet {
  const key = modelKey(model, TABLE_SAMPLES)
  let t = tableCache.get(key)
  if (!t) {
    if (tableCache.size >= 4) tableCache.delete(tableCache.keys().next().value as string)
    t = buildHitTables(model, TABLE_SAMPLES)
    tableCache.set(key, t)
  }
  return t
}

function isBust(before: number, score: number, isDouble: boolean): boolean {
  const r = before - score
  return r < 0 || r === 1 || (r === 0 && !isDouble)
}

/** P(finish) when the player always aims at the pro chart's next dart for the current state. */
export function proRouteFinishProb(score: number, dartsLeft: number, tables: HitTableSet, memo = new Map<string, number>()): number {
  if (dartsLeft <= 0 || score < 2 || score > 170) return 0
  const key = `${score}|${dartsLeft}`
  const hit = memo.get(key)
  if (hit !== undefined) return hit
  const aimId = getProRoute(score, dartsLeft)?.[0]
  const table = aimId ? tables.tables[aimId] : undefined
  let p = 0
  if (table) {
    for (const o of table.outcomes) {
      const seg = o.segment
      if (score - seg.score === 0 && seg.isDouble) { p += o.prob; continue }
      if (isBust(score, seg.score, seg.isDouble)) continue
      if (dartsLeft > 1) p += o.prob * proRouteFinishProb(score - seg.score, dartsLeft - 1, tables, memo)
    }
  }
  memo.set(key, p)
  return p
}

/** Darts the pro chart needs from this score (null if not a 3-dart finish). */
export function proRouteLength(score: number): number | null {
  return getProRoute(score, 3)?.length ?? null
}

export interface RouteView {
  aimIds: string[]
  labels: string[]
  finishProb: number
}

export interface RouteComparison {
  score: number
  dartsLeft: number
  /** False when this score cannot be finished with this many darts. */
  finishable: boolean
  personal: RouteView
  pro: RouteView | null
  /** Personal route is the pro route, or within noise of it. */
  sameAsPro: boolean
  /** Percentage-point gain of personal over pro (>= 0). */
  gainPct: number
  explanation: string
}

function view(ids: string[], finishProb: number): RouteView {
  return { aimIds: ids, labels: ids.map((id) => getAimTarget(id)?.label ?? id), finishProb }
}

/** P(finish) when aiming `aimId` now and playing optimally afterwards. */
function aimValue(score: number, dartsLeft: number, aimId: string, tables: HitTableSet, memo: Map<string, CheckoutRecommendation>): number {
  const table = tables.tables[aimId]
  if (!table) return 0
  let p = 0
  for (const o of table.outcomes) {
    const seg = o.segment
    if (score - seg.score === 0 && seg.isDouble) { p += o.prob; continue }
    if (isBust(score, seg.score, seg.isDouble)) continue
    if (dartsLeft > 1) p += o.prob * solveCheckout(score - seg.score, dartsLeft - 1, tables, memo).finishProb
  }
  return p
}

/**
 * Pick the aim for this state. Among aims within SAME_ROUTE_MARGIN of the best,
 * prefer a single bed (bigger, easier to hit; user decision), and among singles
 * prefer the pro chart's dart. Otherwise keep the optimal aim.
 */
export function chooseAim(score: number, dartsLeft: number, tables: HitTableSet, memo: Map<string, CheckoutRecommendation>): { aimId: string; finishProb: number } | null {
  const best = solveCheckout(score, dartsLeft, tables, memo)
  if (!best.canFinish || !best.bestAimId) return null
  const close = Object.keys(tables.tables)
    .map((aimId) => ({ aimId, p: aimValue(score, dartsLeft, aimId, tables, memo) }))
    .filter((c) => c.p >= best.finishProb - closeMargin(best.finishProb))
  const singles = close.filter((c) => getAimTarget(c.aimId)?.kind === 'single')
  if (singles.length === 0) return { aimId: best.bestAimId, finishProb: best.finishProb }
  const proFirst = getProRoute(score, dartsLeft)?.[0]
  const pick = singles.find((c) => c.aimId === proFirst) ?? singles.sort((a, b) => b.p - a.p)[0]
  return { aimId: pick.aimId, finishProb: pick.p }
}

function intendedScore(aimId: string): { score: number; isDouble: boolean } | null {
  const t = getAimTarget(aimId)
  if (!t) return null
  if (t.kind === 'bull') return { score: 50, isDouble: true }
  if (t.kind === 'outer-bull') return { score: 25, isDouble: false }
  const mult = t.kind === 'triple' ? 3 : t.kind === 'double' ? 2 : 1
  return { score: t.bed * mult, isDouble: t.kind === 'double' }
}

/** Full personal route: chooseAim at each step, assuming the intended bed is hit. */
export function personalRoute(score: number, dartsLeft: number, tables: HitTableSet, memo = new Map<string, CheckoutRecommendation>()): RouteView {
  const first = chooseAim(score, dartsLeft, tables, memo)
  if (!first) return view([], 0)
  const ids: string[] = []
  let s = score
  let d = dartsLeft
  let step: { aimId: string } | null = first
  while (step && d > 0) {
    ids.push(step.aimId)
    const hit = intendedScore(step.aimId)
    if (!hit || s - hit.score === 0 || isBust(s, hit.score, hit.isDouble)) break
    s -= hit.score
    d -= 1
    step = d > 0 ? chooseAim(s, d, tables, memo) : null
  }
  return view(ids, first.finishProb)
}

/** Caches shared across many comparisons for the same model (e.g. building a whole cheatsheet). */
export interface RouteMemos {
  checkout: Map<string, CheckoutRecommendation>
  pro: Map<string, number>
}

export function createRouteMemos(): RouteMemos {
  return { checkout: new Map(), pro: new Map() }
}

export function compareRoutes(score: number, dartsLeft: number, model: ThrowModel, memos: RouteMemos = createRouteMemos()): RouteComparison {
  const tables = tablesForModel(model)
  const personal = personalRoute(score, dartsLeft, tables, memos.checkout)
  const proLen = proRouteLength(score)
  const finishable = proLen !== null && proLen <= dartsLeft
  const proIds = finishable ? getProRoute(score, dartsLeft) ?? [] : []
  const pro = finishable ? view(proIds, proRouteFinishProb(score, dartsLeft, tables, memos.pro)) : null

  const identical = pro !== null && personal.aimIds.join(',') === pro.aimIds.join(',')
  const withinNoise = pro !== null && personal.finishProb - pro.finishProb < closeMargin(personal.finishProb)
  const sameAsPro = identical || withinNoise
  const gainPct = pro ? Math.max(0, (personal.finishProb - pro.finishProb) * 100) : 0

  return {
    score,
    dartsLeft,
    finishable,
    personal: sameAsPro && pro ? pro : personal,
    pro,
    sameAsPro,
    gainPct: sameAsPro ? 0 : gainPct,
    explanation: explain(score, dartsLeft, finishable, sameAsPro, personal, pro, model),
  }
}

const pct = (p: number) => (p > 0 && p < 0.001 ? '<0.1%' : `${(p * 100).toFixed(p < 0.1 ? 1 : 0)}%`)

function explain(score: number, dartsLeft: number, finishable: boolean, same: boolean, personal: RouteView, pro: RouteView | null, model: ThrowModel): string {
  const spread = `${Math.round(model.sigmaMm)}mm spread`
  if (!finishable || !pro) {
    return `${score} can't be finished with ${dartsLeft} dart${dartsLeft === 1 ? '' : 's'}.`
  }
  if (same) {
    return `Based on your actual throws (${spread}), the pro route is also your best option: about ${pct(pro.finishProb)} to finish from ${score}.`
  }
  const first = personal.labels[0]
  return `Based on your actual throws (${spread}), starting at ${first} finishes ${score} about ${pct(personal.finishProb)} of the time, versus ${pct(pro.finishProb)} on the pro route (${pro.labels.join(' → ')}).`
}

export function formatPct(p: number): string {
  return pct(p)
}
