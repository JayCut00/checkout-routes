import { describe, expect, it } from 'vitest'
import { buildHitTables } from '../hitTables'
import { recommendForScore, recommendSetup, solveCheckout } from '../solver'

// Small sample count keeps the test quick; the logic under test doesn't depend on precision.
const tables = buildHitTables({ sigmaMm: 20, biasMm: { x: 0, y: 0 } }, 300)

describe('solveCheckout', () => {
  it('cannot finish impossible states', () => {
    for (const [score, darts] of [[171, 3], [1, 3], [40, 0]] as const) {
      const r = solveCheckout(score, darts, tables)
      expect(r.canFinish).toBe(false)
      expect(r.line).toEqual([])
    }
  })

  it('finishes 40 on double 20 with a one-step line', () => {
    const r = solveCheckout(40, 1, tables)
    expect(r.canFinish).toBe(true)
    expect(r.bestAimId).toBe('D20')
    expect(r.line.map((s) => s.aimId)).toEqual(['D20'])
  })

  it('builds a multi-dart line for a big finish', () => {
    const r = solveCheckout(170, 3, tables)
    expect(r.canFinish).toBe(true)
    expect(r.line).toHaveLength(3)
    expect(r.line.slice(0, 2).map((s) => s.aimId)).toEqual(['T20', 'T20'])
    // Last dart goes at the bull. IB and OB share the same aim point, so either id can win (see report).
    expect(['IB', 'OB']).toContain(r.line[2].aimId)
  })
})

describe('recommendSetup / recommendForScore', () => {
  it('gives no setup when the score is finishable', () => {
    const r = recommendForScore(40, 3, tables)
    expect(r.checkout.canFinish).toBe(true)
    expect(r.setup).toBeNull()
  })

  it('suggests a setup aim when the score cannot be finished this visit', () => {
    const r = recommendForScore(171, 1, tables)
    expect(r.checkout.canFinish).toBe(false)
    expect(r.setup).not.toBeNull()
    expect(r.setup!.expectedNextVisitFinishProb).toBeGreaterThan(0)
    expect(r.setup!.expectedLeaveScore).toBeLessThan(171)
  })

  it('counts an accidental checkout as a perfect setup outcome', () => {
    const s = recommendSetup(2, 1, tables)!
    expect(s.expectedNextVisitFinishProb).toBeGreaterThan(0)
    expect(s.expectedNextVisitFinishProb).toBeLessThanOrEqual(1)
  })
})
